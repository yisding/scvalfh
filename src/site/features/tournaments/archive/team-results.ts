/**
 * How an archived team did, as its edition's source states it or its games add up to (DESIGN §44): its record over
 * every game with a score, a level one a tie whoever won its shoot-out (§74.5, as a live team's); and its finish.
 *
 * A finish is the best thing known, in this order: a place the source states ("Champion"); a place its last game was
 * for and settled ("18th place", which a source's list can leave out); the round it went out in; the places it played
 * for; its place in its pool, with the crossover it went on to ("1st in Pool A, won the 1st v 1st crossover"). All but the first
 * and the last are worked out from the results (src/domain/tournaments/knockout.ts).
 */
import { ordinal } from '../../../../core/words';
import { readKnockout, teamGames, type DivisionKnockout, type KnockoutTree } from '../../../../domain/tournaments/knockout';
import { playsForTitle } from '../../../../domain/tournaments/archive-editions';
import type { PastDivision, PastEdition, PastGame, PastPoolRow } from '../../../../domain/tournaments/past-results-schema';

export const isForfeit = (g: Pick<PastGame, 'label'>) => /forfeit$/i.test(g.label ?? '');

const read = new WeakMap<object, DivisionKnockout>();

type Division = Pick<PastDivision, 'games' | 'placements' | 'pools' | 'teams'>;
type Edition = Pick<PastEdition, 'series'>;

/**
 * The division's knockout games, worked out once per division. An event with no title game (playsForTitle) has games
 * after the pools and no round, place or bracket.
 */
export function knockoutOf(e: Edition, d: Division): DivisionKnockout {
  let k = read.get(d);
  if (!k) {
    k = readKnockout(d);
    if (!playsForTitle(e)) k = { tree: null, games: new Map([...k.games].map(([i, x]) => [i, { span: null, round: null, winner: isLevel(d.games[i]!) ? d.games[i]!.winner : x.winner, roundRobin: x.roundRobin }])) };
    read.set(d, k);
  }
  return k;
}

/** How many teams a division had: one listed a second time, for the other day it entered (the 2026 Limelight's), is one team. */
export const teamCount = (d: Pick<PastDivision, 'teams'>): number => new Set(d.teams.map((t) => t.name)).size;

/** A game that ended level: a tie in a pool; in a knockout, one that something else decided. */
export const isLevel = (g: Pick<PastGame, 'score'>) => g.score !== null && g.score[0] === g.score[1];

export interface Record3 {
  w: number;
  l: number;
  t: number;
}

/** '3-1-1' (wins, losses, ties). */
export function recordWords(r: Record3): string {
  return `${r.w}-${r.l}-${r.t}`;
}

/** A team's record over every game of the division with a score. */
export function teamRecord(d: Pick<PastDivision, 'games'>, key: string): Record3 & { games: number } {
  const r = { w: 0, l: 0, t: 0, games: 0 };
  for (const g of d.games) {
    const side = g.sides.findIndex((s) => s.team === key);
    if (side < 0 || g.score === null) continue;
    r.games += 1;
    if (g.score[0] === g.score[1]) r.t += 1;
    else if (g.score[side] > g.score[1 - side]) r.w += 1;
    else r.l += 1;
  }
  return r;
}

function sameFigures(a: PastPoolRow, b: PastPoolRow): boolean {
  return a.w === b.w && a.l === b.l && a.t === b.t && a.pts === b.pts && a.gd === b.gd && a.gf === b.gf && a.ga === b.ga;
}

export interface PoolPlace {
  pool: string;
  rank: number;
  tied: boolean;
  /** Its row in the source's order, which a shared rank hides: the order it went on from the pool in. */
  order: number;
  /** How many teams are in the pool, where it is the division's only one. */
  only: number | null;
}

/**
 * Whether a table's order ranks its teams. One with no points column, in an order its own records contradict, does not:
 * the Winter Escape's Open pools, whose organizer "does not recognize pool winners", list a 5-0-0 team under a 1-4-0 one.
 */
export function isRanking(rows: readonly PastPoolRow[]): boolean {
  return rows.some((r) => r.pts !== null) || !rows.some((r, i) => i > 0 && (r.w ?? 0) > (rows[i - 1]!.w ?? 0) && (r.l ?? 0) < (rows[i - 1]!.l ?? 0));
}

/** Each row's rank in a ranked pool, as the source orders it; rows level on every printed figure share the first one's. */
export function poolRanks(rows: readonly PastPoolRow[]): Array<{ rank: number; tied: boolean }> {
  const out: Array<{ rank: number; tied: boolean }> = [];
  rows.forEach((row, i) => {
    const prev = i > 0 ? rows[i - 1] : null;
    const next = i + 1 < rows.length ? rows[i + 1] : null;
    const rank = prev && sameFigures(prev, row) ? out[i - 1].rank : i + 1;
    out.push({ rank, tied: (prev !== null && sameFigures(prev, row)) || (next !== null && sameFigures(next, row)) });
  });
  return out;
}

/** A team's place in its pool; null in none, or in one whose table is no ranking. */
export function poolPlace(d: Pick<PastDivision, 'pools'>, key: string): PoolPlace | null {
  for (const p of d.pools) {
    if (!isRanking(p.rows)) continue;
    const i = p.rows.findIndex((r) => r.team === key);
    if (i >= 0) return { pool: p.name, ...poolRanks(p.rows)[i], order: i + 1, only: d.pools.length === 1 ? p.rows.length : null };
  }
  return null;
}

/** A pool's name as a page prints it: 'Pool A' of a source that prints 'A'; any other as the source has it ('Bravery'). */
export const poolTitle = (name: string): string => (/^[A-Z]{1,2}$/.test(name) ? `Pool ${name}` : name);

/** '2nd in Pool C', 'tied 2nd in Pool C', '1st in Stars Tier 4', '4th in the Berlin pool'; '3rd of 5' in an only pool that is not called one. */
function poolWords({ tied, rank, pool, only }: PoolPlace): string {
  const title = poolTitle(pool);
  const where = /^pool\b|\btier\b/i.test(title) ? `in ${title}` : only !== null ? `of ${only}` : `in the ${title} pool`;
  return `${tied ? 'tied ' : ''}${ordinal(rank)} ${where}`;
}

/** '1st v 1st', '2nd v 3rd': the pool places the two sides came from; null where either played in no pool. */
export function placesMet(d: Pick<PastDivision, 'pools'>, g: Pick<PastGame, 'sides'>): string | null {
  const ranks = g.sides.map((s) => (s.team ? (poolPlace(d, s.team)?.order ?? null) : null));
  if (ranks[0] === null || ranks[1] === null) return null;
  const [a, b] = (ranks as number[]).sort((x, y) => x - y);
  return `${ordinal(a!)} v ${ordinal(b!)}`;
}

export interface Finish {
  /** Its final place, where one is known. */
  place: number | null;
  /** Whether the source prints that place. */
  stated: boolean;
  /** 'Champion', '2nd place', 'Won the final', 'Lost in the semifinals', '1st in Pool A, won the 1st v 1st crossover'; null when nothing says. */
  words: string | null;
  /** Its place in a list of the division's teams: a team out in the quarterfinals comes after the 4th. */
  order: number;
}

const ROUND_NAMES = ['Final', 'Semifinal', 'Quarterfinal'] as const;

/**
 * 'Final', 'Semifinal', 'Quarterfinal', 'Round of 16', by how many rounds before the final; 'First round' for one
 * before the quarterfinals that some teams came past without a game.
 */
export function roundName(round: number, tree: KnockoutTree | null): string {
  const slots = tree?.rounds[tree.rounds.length - 1 - round];
  return ROUND_NAMES[round] ?? (slots?.some((s) => s === null) ? 'First round' : `Round of ${2 ** (round + 1)}`);
}

const LOST_IN = ['Lost the final', 'Lost in the semifinals', 'Lost in the quarterfinals'] as const;

/** "Champion" is a source's word: a final it names no champion of was won. */
const workedOutWords = (place: number) => (place === 1 ? 'Won the final' : place === 2 ? 'Lost the final' : `${ordinal(place)} place`);

export function teamFinish(e: Edition, d: Division, key: string): Finish {
  const placed = d.placements.find((p) => p.team === key);
  if (placed) return { place: placed.place, stated: true, order: placed.place, words: placed.place === 1 ? 'Champion' : `${ordinal(placed.place)} place` };
  const ko = knockoutOf(e, d);
  const knockout = teamGames(d, key).filter((i) => ko.games.has(i));
  const last = knockout.at(-1);
  const pool = poolPlace(d, key);
  if (last !== undefined) {
    const { span, round, winner } = ko.games.get(last)!;
    const won = winner === null ? null : d.games[last]!.sides[winner].team === key;
    if (span && span[1] === span[0] + 1 && won !== null) {
      const place = won ? span[0] : span[1];
      return { place, stated: false, words: workedOutWords(place), order: place };
    }
    if (round !== null && round > 0) return { place: null, stated: false, words: LOST_IN[round] ?? `Lost in the ${roundName(round, ko.tree).toLowerCase()}`, order: 2 ** round + 0.5 };
    if (span && span[1] === 2) return { place: null, stated: false, words: 'Played in the final', order: 1.5 };
    if (span) return { place: null, stated: false, words: `${ordinal(span[0])} to ${ordinal(span[1])} place`, order: span[0] + 0.5 };
    // A team with two games after its pool has no one result to add to its place.
    const met = knockout.length === 1 && d.games[last]!.label === null ? placesMet(d, d.games[last]!) : null;
    if (met && pool) return { place: null, stated: false, words: `${poolWords(pool)}, ${won === null ? 'level in' : won ? 'won' : 'lost'} the ${met} crossover`, order: Infinity };
  }
  return { place: null, stated: false, words: pool ? poolWords(pool) : null, order: Infinity };
}

/** A team's finish in words (teamFinish), or null. */
export function finishWords(e: Edition, d: Division, key: string): string | null {
  return teamFinish(e, d, key).words;
}
