/**
 * What each knockout game of a finished division was, worked out from the results (DESIGN §74): the championship's
 * bracket, and the place every other knockout game was played for. TourneyMachine names no round ("Bracket · B43"), so
 * a page that only repeats its numbers cannot say why the champion is the champion.
 *
 * Nothing here is a result: every game, score and side is the source's. What is worked out, and how:
 *
 *   - **The final** is the last knockout game of the champion the source states; with none stated, the game a source
 *     calls the final; else the one game that was both teams' last knockout game and that neither reached after a loss,
 *     in a bracket holding every pool's winner. Where two would do, there is no bracket.
 *   - **The bracket** is read back from the final: a side's earlier knockout game, if it did not lose it, fed the
 *     game it played next.
 *   - **A place**: the teams a round beats play on among themselves for the places under that round's winners (a
 *     quarterfinal's losers for 5th to 8th), winners for the upper half, losers for the lower. A bracket of the teams
 *     the championship left out follows it, in the order of their pool places. A name that contradicts a place the
 *     source states is not given.
 *   - **A level game's winner** is the one the source names, else the side that played on in the winners' place, else
 *     the side a stated final place puts higher, else nobody: a shoot-out the source does not post. Three teams that play
 *     each other for their places play a round robin, where a level game is a tie.
 *
 * tests/domain/tournaments/knockout.test.ts holds the rules on fixtures and every archived division to its stated places.
 */
import type { PastDivision, PastGame } from './past-results-schema';

/** The part of a division this reads. */
export type KnockoutDivision = Pick<PastDivision, 'games' | 'placements' | 'pools' | 'teams'>;

/** One game of the championship's bracket: its index in the division's games, and the side that won it. */
export interface KnockoutSlot {
  game: number;
  winner: 0 | 1 | null;
}

/** The championship's rounds, first to last: slot i of a round feeds side i % 2 of the next round's slot i / 2. */
export interface KnockoutTree {
  /** Null: that side of the next round's game came to it without an earlier knockout game (a bye). */
  rounds: ReadonlyArray<ReadonlyArray<KnockoutSlot | null>>;
}

/** The places a game's two teams could still finish in after it: [1, 2] is the final, [5, 8] a game for 5th to 8th. */
export type PlaceSpan = readonly [first: number, last: number];

export interface KnockoutGame {
  /** Null where neither the results nor the source say what the game was for. */
  span: PlaceSpan | null;
  /** In the championship's bracket, how many rounds before the final: 0 the final, 1 a semifinal. */
  round: number | null;
  winner: 0 | 1 | null;
  /** One of a group's games for its places, each team against each other: a level one is a tie. */
  roundRobin: boolean;
}

export interface DivisionKnockout {
  /** Null when no final can be told, or when only the final was a knockout game. */
  tree: KnockoutTree | null;
  /** Every knockout game, by its index in the division's games. */
  games: ReadonlyMap<number, KnockoutGame>;
}

const KNOCKOUT_STAGES: ReadonlySet<PastGame['stage']> = new Set(['bracket', 'final', 'placement']);

/**
 * A game between two pools is a knockout game only where the source calls it a crossover: TourneyMachine's ("Pool H v
 * Pool P") are pool play that counts in neither table.
 */
const isKnockout = (g: PastGame) =>
  (KNOCKOUT_STAGES.has(g.stage) || (g.stage === 'crossover' && /^crossover/i.test(g.label ?? ''))) &&
  g.sides.every((s) => s.team !== null) &&
  g.sides[0].team !== g.sides[1].team &&
  (g.score !== null || g.winner !== null);

/** The side the source's own page gives the game to: a level game's only where it names a shoot-out's winner. */
function statedWinner(g: PastGame): 0 | 1 | null {
  if (g.score && g.score[0] !== g.score[1]) return g.score[0] > g.score[1] ? 0 : 1;
  return g.winner;
}

class Reader {
  /** Each team's knockout games, in the order it played them. */
  readonly played = new Map<string, number[]>();
  readonly winners = new Map<number, 0 | 1 | null>();
  readonly spans = new Map<number, PlaceSpan>();
  readonly place: ReadonlyMap<string, number>;

  constructor(readonly d: KnockoutDivision) {
    this.place = new Map(d.placements.map((p) => [p.team, p.place]));
    const order = d.games
      .map((g, i) => ({ g, i }))
      .filter(({ g }) => isKnockout(g))
      .sort((a, b) => (a.g.date ?? '').localeCompare(b.g.date ?? '') || (a.g.time ?? '').localeCompare(b.g.time ?? '') || a.i - b.i);
    for (const { g, i } of order) {
      for (const s of g.sides) this.played.set(s.team!, [...(this.played.get(s.team!) ?? []), i]);
    }
    for (const { g, i } of order) this.winners.set(i, statedWinner(g) ?? (this.inRoundRobin(i) ? null : this.placedWinner(g)));
  }

  /** Whether both sides of a game for a place also met one third team in games for places. */
  inRoundRobin(game: number): boolean {
    const met = (team: string) =>
      new Set(this.played.get(team)!.flatMap((i) => (this.d.games[i]!.stage === 'placement' ? this.teams(i).filter((t) => t !== team) : [])));
    const [a, b] = this.teams(game).map(met);
    return this.d.games[game]!.stage === 'placement' && [...a!].some((t) => b!.has(t));
  }

  private placedWinner(g: PastGame): 0 | 1 | null {
    const [a, b] = g.sides.map((s) => this.place.get(s.team!));
    return a === undefined || b === undefined || a === b ? null : a < b ? 0 : 1;
  }

  team(game: number, side: 0 | 1): string {
    return this.d.games[game]!.sides[side].team!;
  }

  teams(game: number): [string, string] {
    return [this.team(game, 0), this.team(game, 1)];
  }

  sideOf(game: number, team: string): 0 | 1 {
    return this.team(game, 0) === team ? 0 : 1;
  }

  before(team: string, game: number): number | null {
    const list = this.played.get(team)!;
    return list[list.indexOf(game) - 1] ?? null;
  }

  after(team: string, game: number): number | null {
    const list = this.played.get(team)!;
    return list[list.indexOf(game) + 1] ?? null;
  }

  isLast(team: string, game: number): boolean {
    return this.after(team, game) === null;
  }

  lost(team: string, game: number): boolean {
    const w = this.winners.get(game) ?? null;
    return w !== null && this.team(game, w) !== team;
  }

  /** A team's place in its pool, as the source orders the table; null for a team in none. */
  poolRank(team: string): number | null {
    for (const p of this.d.pools) {
      const i = p.rows.findIndex((r) => r.team === team);
      if (i >= 0) return i + 1;
    }
    return null;
  }
}

/** The game a side of `game` came through, or null where it had none or had lost it. */
function feeder(r: Reader, game: number, side: 0 | 1): number | null {
  const team = r.team(game, side);
  const prev = r.before(team, game);
  return prev === null || r.lost(team, prev) ? null : prev;
}

/** The bracket read back from a final, rounds first to last. Its winners are whoever played on. */
function treeOf(r: Reader, final: number): number[][] {
  let round: Array<number | null> = [final];
  const rounds: Array<Array<number | null>> = [];
  while (round.some((g) => g !== null)) {
    rounds.unshift(round);
    round = round.flatMap((g) => (g === null ? [null, null] : [feeder(r, g, 0), feeder(r, g, 1)]));
  }
  return rounds as number[][];
}

const flat = (rounds: ReadonlyArray<ReadonlyArray<number | null>>) => rounds.flat().filter((g): g is number => g !== null);

/** A tree in which two games claim one team, or one game twice, is no knockout. */
function isSound(r: Reader, rounds: ReadonlyArray<ReadonlyArray<number | null>>): boolean {
  const games = flat(rounds);
  if (new Set(games).size !== games.length) return false;
  return rounds.every((round) => {
    const teams = flat([round]).flatMap((g) => r.teams(g));
    return new Set(teams).size === teams.length;
  });
}

function findFinal(r: Reader): number | null {
  const games = [...r.winners.keys()];
  const bothLast = (g: number) => r.teams(g).every((t) => r.isLast(t, g));
  const champion = r.d.placements.find((p) => p.place === 1)?.team;
  if (champion !== undefined) {
    const last = r.played.get(champion)?.at(-1);
    if (last === undefined || r.lost(champion, last) || !bothLast(last)) return null;
    // A stated second place that is not the other side: the champion's last game was no final.
    const second = r.d.placements.find((p) => p.place === 2)?.team;
    return second === undefined || r.teams(last).includes(second) ? last : null;
  }
  const named = games.filter((g) => r.d.games[g]!.stage === 'final');
  if (named.length > 0) return named.length === 1 ? named[0]! : null;
  const firsts = r.d.pools.map((p) => p.rows[0]!.team);
  const roots = games.filter((g) => {
    if (r.d.games[g]!.stage !== 'bracket' || !bothLast(g)) return false;
    const rounds = treeOf(r, g);
    if (rounds.length < 2 || rounds.at(-2)!.some((x) => x === null) || !isSound(r, rounds)) return false;
    const inside = new Set(flat(rounds).flatMap((x) => r.teams(x)));
    return firsts.length > 0 && firsts.every((t) => inside.has(t));
  });
  return roots.length === 1 ? roots[0]! : null;
}

/**
 * The games of teams who play on among themselves for the places `first` and under: each team's next game must be
 * against another of them, then the winners go on for the upper half and the losers for the lower. Stops where the
 * results stop saying who is which.
 */
function playOff(r: Reader, teams: readonly string[], from: ReadonlyMap<string, number | null>, first: number): void {
  const set = new Set(teams);
  const next = new Map(
    teams.map((t) => {
      const last = from.get(t) ?? null;
      return [t, last === null ? r.played.get(t)?.[0] ?? null : r.after(t, last)];
    }),
  );
  const games = [...new Set(next.values())];
  if (teams.length < 2 || games.some((g) => g === null) || games.length * 2 !== teams.length) return;
  const round = games as number[];
  if (round.some((g) => r.teams(g).some((t) => !set.has(t)))) return;
  for (const g of round) r.spans.set(g, [first, first + teams.length - 1]);
  if (teams.length === 2) return;
  settleLevel(r, round);
  if (round.some((g) => r.winners.get(g) === null)) return;
  const won = round.map((g) => r.team(g, r.winners.get(g)!));
  const lost = round.map((g) => r.team(g, (1 - r.winners.get(g)!) as 0 | 1));
  const at = new Map(teams.map((t) => [t, next.get(t)!]));
  playOff(r, won, at, first);
  playOff(r, lost, at, first + won.length);
}

/** A round's level games, settled by who each side played next: a side that met a winner of the round won too. */
function settleLevel(r: Reader, round: readonly number[]): void {
  const outcome = new Map<string, boolean>();
  const settle = (g: number) => {
    const w = r.winners.get(g);
    if (w === null || w === undefined) return;
    outcome.set(r.team(g, w), true);
    outcome.set(r.team(g, (1 - w) as 0 | 1), false);
  };
  round.forEach(settle);
  for (let changed = true; changed; ) {
    changed = false;
    for (const g of round) {
      if (r.winners.get(g) !== null) continue;
      const says = ([0, 1] as const).flatMap((side) => {
        const met = r.after(r.team(g, side), g);
        if (met === null) return [];
        const other = r.team(met, (1 - r.sideOf(met, r.team(g, side))) as 0 | 1);
        const o = outcome.get(other);
        return o === undefined ? [] : [o ? side : ((1 - side) as 0 | 1)];
      });
      if (says.length > 0 && says.every((s) => s === says[0])) {
        r.winners.set(g, says[0]!);
        settle(g);
        changed = true;
      }
    }
  }
}

/** The groups of teams who met one another in the knockout games no bracket holds yet, best pool places first. */
function leftOver(r: Reader, seen: ReadonlySet<string>): string[][] | null {
  const groups: string[][] = [];
  const done = new Set(seen);
  for (const start of r.played.keys()) {
    if (done.has(start)) continue;
    const group = [start];
    done.add(start);
    for (let i = 0; i < group.length; i += 1) {
      for (const g of r.played.get(group[i]!)!) {
        for (const t of r.teams(g)) {
          if (done.has(t)) continue;
          group.push(t);
          done.add(t);
        }
      }
    }
    groups.push(group);
  }
  const ranked = groups.map((teams) => {
    const ranks = teams.map((t) => r.poolRank(t));
    return { teams, low: Math.min(...ranks.map((x) => x ?? NaN)), high: Math.max(...ranks.map((x) => x ?? NaN)) };
  });
  if (ranked.some((g) => Number.isNaN(g.low))) return null;
  ranked.sort((a, b) => a.low - b.low);
  return ranked.every((g, i) => i === 0 || ranked[i - 1]!.high < g.low) ? ranked.map((g) => g.teams) : null;
}

/** Drops every span a stated place contradicts: a team that finished outside the places its game was for. */
function keepTrue(r: Reader): void {
  const wrong = [...r.spans].filter(([g, [first, last]]) =>
    r.teams(g).some((t) => {
      const p = r.place.get(t);
      return p !== undefined && (p < first || p > last);
    }),
  );
  for (const [g] of wrong) r.spans.delete(g);
}

/** A division's knockout games: the championship's bracket, and what each other game was played for. */
export function readKnockout(d: KnockoutDivision): DivisionKnockout {
  const r = new Reader(d);
  const rounds = new Map<number, number>();
  let tree: KnockoutTree | null = null;
  const final = findFinal(r);
  const found = final === null ? null : treeOf(r, final);
  if (found && isSound(r, found)) {
    // Whoever played on in the bracket won: the only word on a level game whose shoot-out is not posted.
    for (let i = 1; i < found.length; i += 1) {
      found[i]!.forEach((g, slot) => {
        if (g === null) return;
        ([0, 1] as const).forEach((side) => {
          const fed = found[i - 1]![slot * 2 + side] ?? null;
          if (fed !== null) r.winners.set(fed, r.sideOf(fed, r.team(g, side)));
        });
      });
    }
    const champion = d.placements.find((p) => p.place === 1)?.team;
    if (champion !== undefined && r.winners.get(final!) === null) r.winners.set(final!, r.sideOf(final!, champion));

    found.forEach((round, i) =>
      flat([round]).forEach((g) => {
        rounds.set(g, found.length - 1 - i);
        r.spans.set(g, [1, 2 ** (found.length - i)]);
      }),
    );
    if (found.length > 1) tree = { rounds: found.map((round) => round.map((g) => (g === null ? null : { game: g, winner: r.winners.get(g) ?? null }))) };

    // The losers of each full round play for the places under its winners.
    for (let i = found.length - 2; i >= 0; i -= 1) {
      const round = found[i]!;
      if (round.some((g) => g === null)) break;
      const losers = round.map((g) => r.team(g, (1 - r.winners.get(g)!) as 0 | 1));
      playOff(r, losers, new Map(losers.map((t, k) => [t, round[k]!])), losers.length + 1);
    }
    // Then the teams the championship left out, when their pool places say in which order.
    const seen = new Set(flat(found).flatMap((g) => r.teams(g)));
    const full = found[0]!.every((g) => g !== null);
    let first = seen.size + 1;
    if (full) {
      for (const teams of leftOver(r, seen) ?? []) {
        playOff(r, teams, new Map(), first);
        first += teams.length;
      }
    }
    keepTrue(r);
  }
  const games = new Map<number, KnockoutGame>();
  for (const [g, winner] of r.winners) games.set(g, { span: r.spans.get(g) ?? null, round: rounds.get(g) ?? null, winner, roundRobin: r.inRoundRobin(g) });
  return { tree, games };
}

/**
 * What a team that won its knockout won of its division. TourneyMachine prints one "Champion" for a division played as
 * several knockouts, which may be the winner of any of them:
 *
 * - `lower`: the knockouts are split by pool place, and no pool's winner was in this one while others were.
 * - `part`: some pool's winner was not in it, as where a division is played in halves; but not where that winner has a
 *   bracket seed below every one in it, so that one seeding of the whole division put it in a lower knockout.
 * - `whole`: every pool's winner was in it, or was seeded below it.
 */
export function wonOf(d: Pick<PastDivision, 'games' | 'pools'>, team: string): 'whole' | 'lower' | 'part' {
  const games = d.games.filter(isKnockout).map((g) => g.sides.map((s) => s.team!));
  const flight = new Set([team]);
  for (let size = 0; size < flight.size; ) {
    size = flight.size;
    for (const sides of games) if (sides.some((t) => flight.has(t))) for (const t of sides) flight.add(t);
  }
  const winners = new Set(d.pools.flatMap((p) => (p.rows[0] ? [p.rows[0].team] : [])));
  const met = games.flat().filter((t) => winners.has(t));
  if (met.length > 0 && !met.some((t) => flight.has(t))) return 'lower';
  const seeds = new Map(d.games.flatMap((g) => g.sides.flatMap((s) => (s.team !== null && s.seed !== null ? [[s.team, s.seed] as const] : []))));
  const last = Math.max(...[...flight].map((t) => seeds.get(t) ?? 0));
  return [...winners].every((t) => flight.has(t) || (last > 0 && (seeds.get(t) ?? 0) > last)) ? 'whole' : 'part';
}

/** A team's games in the order it played them, as indexes into the division's games: pools first by date and time. */
export function teamGames(d: Pick<PastDivision, 'games'>, team: string): number[] {
  return d.games
    .map((g, i) => ({ g, i }))
    .filter(({ g }) => g.sides.some((s) => s.team === team))
    .sort((a, b) => (a.g.date ?? '').localeCompare(b.g.date ?? '') || (a.g.time ?? '').localeCompare(b.g.time ?? '') || a.i - b.i)
    .map(({ i }) => i);
}
