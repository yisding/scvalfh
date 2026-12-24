/**
 * An archived division (DESIGN §44, §74.2): how it was won, the bracket, every team's finish with its games, the games
 * for the lower places, and each pool's table with its own games. A game is printed once, under what it decided, and
 * again only inside its teams' folded runs; a division with no pool and no bracket lists its games by day.
 *
 * Pure: it takes the edition it reads and the lookup of a team's club page, so tests feed files built in memory.
 */
import { shortDate } from '../../../../core/dates';
import { compareNames } from '../../../../core/name-order';
import { EN_DASH, listWords, numberWord, ordinal, ordinalWord } from '../../../../core/words';
import { teamGames, type DivisionKnockout } from '../../../../domain/tournaments/knockout';
import { teamClubSlugs, type PastDivision, type PastEdition, type PastGame, type PastPoolRow, type PastTeam } from '../../../../domain/tournaments/past-results-schema';
import { archivedTeamClubPage, type ClubPageLink } from '../../../../store/tournaments/club-pages';
import type { BracketRoundModel, TieModel } from '../../../shared/brackets/Bracket';
import type { ChipKind } from '../../../shared/games/describe-game';
import { editionWhen, rosterAnchor, teamAnchor } from './archive-links';
import { gameName, roundHeading, spanName } from './game-names';
import { resultLine, settledWords, sharedVenue, tieBreakOf, whenWords, type ResultLineModel, type TeamNameModel } from './result-line';
import { isForfeit, isLevel, isRanking, knockoutOf, placesMet, poolRanks, recordWords, teamFinish, teamRecord } from './team-results';

export interface PoolRowView {
  key: string;
  /** The row's id, where no list of teams on the page has the team's. */
  anchor: string | undefined;
  team: TeamNameModel;
  /** Null in a table that ranks nobody (isRanking). */
  rank: number | null;
  tied: boolean;
  row: PastPoolRow;
}

export interface RunGameModel {
  key: string;
  /** 'Bravery', 'Quarterfinal', '1st v 1st'. */
  label: string;
  chip: ChipKind;
  /** '7–0', the team's own goals first. */
  score: string | null;
  opponent: string;
  /** 'won the shoot-out', 'no winner posted'. */
  note: string | null;
  when: string | null;
}

export interface TeamRowView {
  key: string;
  anchor: string;
  team: TeamNameModel;
  record: string | null;
  /** '1', '2'; null for a team no final place is known of. */
  place: number | null;
  /** The place, or the finish, is worked out from the results. */
  workedOut: boolean;
  /** 'Lost in the quarterfinals', '2nd in Pool C'; null beside a place. */
  finish: string | null;
  run: RunGameModel[];
  /** The team's roster on the page, where one was published. */
  roster: string | null;
}

export interface OutcomeView {
  /** The champion the source states, with its games; null where it states none. */
  champion: { key: string; team: TeamNameModel; anchor: string; record: string | null; run: RunGameModel[] } | null;
  /** The final, the winner first; null where no game was one. */
  final: ResultLineModel | null;
  /** The game for 3rd place. */
  third: ResultLineModel | null;
  /** The team the champion met in a final whose result the source does not post. */
  unscoredFinal: TeamNameModel | null;
  /** The source calls some game of the division a final. */
  namesFinal: boolean;
}

export interface GameGroupView {
  key: string;
  /** '1st v 1st'; null for games each with a label of its own. */
  heading: string | null;
  games: ResultLineModel[];
}

export interface DivisionView {
  edition: PastEdition;
  division: PastDivision;
  when: string;
  /** Who won it and how; null when no source names a champion and no game was a final. */
  outcome: OutcomeView | null;
  /** How the division was played, one sentence each: read off its results. */
  format: string[];
  california: Array<{ key: string; name: string; href: string; finish: string | null }>;
  bracket: BracketRoundModel[] | null;
  /** The games of a division with a bracket for the places under it. */
  placing: { heading: string; games: ResultLineModel[] } | null;
  /** The games after the pools of a division with no bracket: finals, and crossovers by the places that met. */
  after: GameGroupView[];
  /** 'After the pools', or 'After the league games' of a league, which has none (DESIGN §68.3). */
  afterHeading: string;
  teams: {
    heading: 'Final places' | 'Teams';
    note: string | null;
    rows: TeamRowView[];
    /** A large division's teams that played no knockout game, folded under the rest. */
    more: TeamRowView[];
  } | null;
  pools: Array<{ name: string; rows: PoolRowView[]; games: ResultLineModel[] }>;
  /** The games no pool, bracket or place holds, by day. */
  days: Array<{ id: string; heading: string; games: ResultLineModel[] }>;
  /** Those no source dates. */
  undated: ResultLineModel[];
  /** The teams' published rosters (DESIGN §45), in team-name order. */
  rosters: RosterView[];
}

export interface RosterView {
  key: string;
  anchor: string;
  team: TeamNameModel;
  url: string;
  /** Any player has a shirt number: the list keeps a number column, blank for a player without one. */
  numbered: boolean;
  players: Array<{ key: string; name: string; number: number | null }>;
}

/** The page of the club a team plays for. */
export type TeamClubLookup = (edition: PastEdition, division: string, team: string) => ClubPageLink | null;

/** A list of teams this long or shorter is printed whole. */
const OPEN_TEAMS = 40;

/** A division as the parts of its page share it. */
class Reader {
  readonly teams: ReadonlyMap<string, PastTeam>;
  readonly names: ReadonlyMap<string, TeamNameModel>;
  readonly ko: DivisionKnockout;
  readonly venue: string;

  constructor(
    readonly e: PastEdition,
    readonly d: PastDivision,
    clubOf: TeamClubLookup,
  ) {
    this.teams = new Map(d.teams.map((t) => [t.key, t]));
    this.names = new Map(d.teams.map((t) => [t.key, { name: t.name, href: clubOf(e, d.slug, t.key)?.href ?? null, california: teamClubSlugs(t).length > 0 }]));
    this.ko = knockoutOf(e, d);
    this.venue = sharedVenue(d.games);
  }

  winner(i: number): 0 | 1 | null {
    const k = this.ko.games.get(i);
    return k ? k.winner : this.d.games[i]!.winner;
  }

  name(i: number, side: 0 | 1): TeamNameModel {
    const s = this.d.games[i]!.sides[side];
    return s.team ? this.names.get(s.team)! : { name: s.label, href: null, california: false };
  }

  line(i: number, label: string | null): ResultLineModel {
    return resultLine({ key: `${i}`, label, game: this.d.games[i]!, winner: this.winner(i), knockout: this.ko.games.has(i), venue: this.venue, name: (side) => this.name(i, side) });
  }

  label(i: number): string {
    return gameName(this.d, this.d.games[i]!, this.ko.games.get(i), this.ko.tree);
  }

  run(team: string): RunGameModel[] {
    return teamGames(this.d, team).map((i) => {
      const g = this.d.games[i]!;
      const side: 0 | 1 = g.sides[0].team === team ? 0 : 1;
      const winner = this.winner(i);
      const by = tieBreakOf(g, winner, this.ko.games.has(i));
      return {
        key: `${i}`,
        label: this.label(i),
        chip: isLevel(g) ? 'T' : winner === null ? 'none' : winner === side ? 'W' : 'L',
        score: g.score ? `${g.score[side]}${EN_DASH}${g.score[1 - side]}` : null,
        opponent: this.name(i, side === 0 ? 1 : 0).name,
        note: isForfeit(g) ? 'forfeit' : by === null ? null : by === 'not-posted' ? 'no winner posted' : `${winner === side ? 'won' : 'lost'} the ${by}`,
        when: whenWords(g),
      };
    });
  }

  record(team: string): string | null {
    const r = teamRecord(this.d, team);
    return r.games > 0 ? recordWords(r) : null;
  }
}

function outcomeOf(r: Reader): OutcomeView | null {
  const { d, ko } = r;
  const at = (first: number, last: number) => [...ko.games].find(([, k]) => k.span?.[0] === first && k.span[1] === last)?.[0];
  const finalGame = at(1, 2);
  const key = d.placements.find((p) => p.place === 1)?.team;
  if (key === undefined && finalGame === undefined) return null;
  const third = at(3, 4);
  const unscored = finalGame !== undefined || key === undefined ? undefined : d.games.findIndex((g) => g.stage === 'final' && g.score === null && g.winner === null && g.sides.some((s) => s.team === key));
  return {
    champion: key === undefined ? null : { key, team: r.names.get(key)!, anchor: teamAnchor({ key }), record: r.record(key), run: r.run(key) },
    final: finalGame === undefined ? null : r.line(finalGame, null),
    third: third === undefined ? null : r.line(third, null),
    unscoredFinal: unscored === undefined || unscored < 0 ? null : r.name(unscored, d.games[unscored]!.sides[0].team === key ? 1 : 0),
    namesFinal: d.games.some((g) => g.stage === 'final'),
  };
}

const groupStage = (d: PastDivision): string => (d.pools.length > 0 || d.games.some((g) => g.stage === 'pool') ? 'the pools' : 'the league games');

/** Who won a division and its final, for the edition's page. */
export function divisionOutcome(e: PastEdition, d: PastDivision, clubOf: TeamClubLookup = archivedTeamClubPage): OutcomeView | null {
  return outcomeOf(new Reader(e, d, clubOf));
}

function bracketRounds(r: Reader): BracketRoundModel[] | null {
  const tree = r.ko.tree;
  if (!tree) return null;
  const tie = (i: number): TieModel => {
    const g = r.d.games[i]!;
    const winner = r.winner(i);
    const [a, b] = [r.name(i, 0), r.name(i, 1)];
    const line = (side: 0 | 1) => ({
      name: r.name(i, side).name,
      href: r.name(i, side).href,
      score: g.score ? g.score[side] : undefined,
      result: winner === null ? null : winner === side ? ('won' as const) : ('lost' as const),
    });
    const says = (n: number | undefined) => (n === undefined ? '' : ` ${n}`);
    return {
      key: `${i}`,
      state: 'final',
      lines: [line(0), line(1)],
      note: settledWords(g, winner, true),
      sentence: [
        `${a.name}${says(g.score?.[0])}, ${b.name}${says(g.score?.[1])}`,
        ...(isLevel(g) ? [winner === null ? ', no winner posted' : `, ${r.name(i, winner).name} won the ${tieBreakOf(g, winner, true)}`] : []),
        '. ',
      ],
    };
  };
  const last = tree.rounds.length - 1;
  const third = [...r.ko.games].find(([, k]) => k.span?.[0] === 3 && k.span[1] === 4)?.[0];
  return tree.rounds.map((round, n) => {
    const games = round.flatMap((s) => (s ? [s.game] : []));
    const days = new Set(games.map((i) => r.d.games[i]!.date));
    const [day] = days;
    const next = tree.rounds[n + 1];
    // A slot nobody played for: the team that came to the next round without a game there. One the file has no earlier game
    // of came some way the file does not hold, so it is not said to have had a bye.
    const byes = next
      ? round.flatMap((s, i) => {
          const to = s === null ? next[i >> 1] : null;
          if (!to) return [];
          const side = (i % 2) as 0 | 1;
          const team = r.d.games[to.game]!.sides[side].team!;
          return teamGames(r.d, team)[0] === to.game ? [] : [r.name(to.game, side).name];
        })
      : [];
    return {
      key: `round-${last - n}`,
      name: roundHeading(last - n, tree),
      dateLabel: days.size === 1 && day ? shortDate(day) : null,
      ties: games.map(tie),
      byes: byes.length > 0 ? listWords(byes) : null,
      ...(n === last && third !== undefined ? { extra: [{ key: 'third', name: 'Third place', ties: [tie(third)] }] } : {}),
    };
  });
}

/** 'Eight pools of three.', 'The top two in each pool played a knockout for 1st to 16th place.', … */
function formatWords(r: Reader): string[] {
  const { d, ko } = r;
  if (d.pools.length === 0) return [];
  const sizes = [...new Set(d.pools.map((p) => p.rows.length))].sort((a, b) => a - b);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const pools = d.pools.length === 1 ? `One pool of ${numberWord(sizes[0]!)}.` : `${cap(numberWord(d.pools.length))} pools of ${listWords(sizes.map(numberWord), 'or')}.`;
  const out = [pools];
  if (!ko.tree) return out;
  const order = new Map(d.pools.flatMap((p) => p.rows.map((row, i) => [row.team, i + 1] as const)));
  const inTree = new Set(ko.tree.rounds.flat().flatMap((s) => (s ? d.games[s.game]!.sides.map((x) => x.team!) : [])));
  const top = Math.max(...[...inTree].map((t) => order.get(t) ?? Infinity));
  const fits = d.pools.every((p) => p.rows.every((row, i) => inTree.has(row.team) === i + 1 <= top));
  // Said only where it is the whole of it: the same places of every pool made the bracket.
  if (!fits) return out;
  const entrants = top >= sizes.at(-1)! ? 'Every team then' : d.pools.length === 1 ? `The top ${numberWord(top)}` : top === 1 ? 'Each pool’s winner' : `The top ${numberWord(top)} in each pool`;
  out.push(`${entrants} played a knockout for 1st to ${ordinal(inTree.size)} place.`);
  // The teams the knockout left out, when one pool place is one block of final places.
  const blocks = new Map<string, Set<number>>();
  for (const [i, k] of ko.games) {
    const teams = d.games[i]!.sides.map((s) => s.team!);
    if (!k.span || k.span[0] <= inTree.size || teams.some((t) => inTree.has(t))) continue;
    const key = [...blocks.keys()].find((b) => {
      const [first, last] = b.split('-').map(Number);
      return k.span![0] >= first! && k.span![1] <= last!;
    });
    if (key === undefined && teams.every((t) => teamGames(d, t).find((x) => ko.games.has(x)) === i)) blocks.set(k.span.join('-'), new Set(teams.map((t) => order.get(t) ?? 0)));
    else if (key !== undefined) for (const t of teams) blocks.get(key)!.add(order.get(t) ?? 0);
  }
  const lower = [...blocks]
    .filter(([, ranks]) => ranks.size === 1 && !ranks.has(0))
    .map(([b, [rank]]) => ({ rank: rank!, span: b.split('-').map(Number) }))
    .sort((x, y) => x.rank - y.rank)
    .map(({ rank, span }) => `the ${ordinalWord(rank)}-placed teams played for ${ordinal(span[0]!)} to ${ordinal(span[1]!)}`);
  if (lower.length > 0) out.push(`${cap(listWords(lower))}.`);
  return out;
}

/** The games after the pools that no bracket holds: one group per meeting of places, the rest each under its own name. */
function afterPools(r: Reader, games: readonly number[]): GameGroupView[] {
  const met = new Map<string, number[]>();
  const named: number[] = [];
  for (const i of games) {
    const k = r.ko.games.get(i);
    const words = k && !k.span && r.d.games[i]!.label === null ? placesMet(r.d, r.d.games[i]!) : null;
    if (words) met.set(words, [...(met.get(words) ?? []), i]);
    else named.push(i);
  }
  const order = (i: number) => r.ko.games.get(i)?.span ?? [Infinity, Infinity];
  named.sort((a, b) => order(a)[0]! - order(b)[0]! || order(a)[1]! - order(b)[1]! || a - b);
  return [
    ...(named.length > 0 ? [{ key: 'named', heading: null, games: named.map((i) => r.line(i, r.label(i))) }] : []),
    ...[...met]
      .sort((a, b) => compareNames(a[0], b[0]))
      .map(([heading, list]) => ({ key: heading, heading, games: list.map((i) => r.line(i, null)) })),
  ];
}

function teamRows(r: Reader, champion: string | null): TeamRowView[] {
  const { d } = r;
  const rows = d.teams.map((t) => {
    const finish = teamFinish(r.e, d, t.key);
    return {
      order: finish.order,
      row: {
        key: t.key,
        anchor: teamAnchor(t),
        team: r.names.get(t.key)!,
        record: r.record(t.key),
        place: finish.place,
        workedOut: finish.place !== null && !finish.stated,
        finish: finish.place === null ? finish.words : null,
        run: t.key === champion ? [] : r.run(t.key),
        roster: d.rosters?.some((x) => x.team === t.key) ? `#${rosterAnchor(t)}` : null,
      },
    };
  });
  return rows.sort((a, b) => (a.order === b.order ? compareNames(a.row.team.name, b.row.team.name) : a.order < b.order ? -1 : 1)).map((x) => x.row);
}

export function buildDivisionView(e: PastEdition, d: PastDivision, clubOf: TeamClubLookup = archivedTeamClubPage): DivisionView {
  const r = new Reader(e, d, clubOf);
  const outcome = outcomeOf(r);
  const champion = d.placements.find((p) => p.place === 1)?.team ?? null;
  const bracket = bracketRounds(r);
  const poolNames = new Set(d.pools.map((p) => p.name));

  const played = d.games
    .map((g, i) => ({ g, i }))
    .sort((a, b) => (a.g.date ?? '').localeCompare(b.g.date ?? '') || (a.g.time ?? '').localeCompare(b.g.time ?? '') || a.i - b.i);
  const inPool = (g: PastGame) => g.stage === 'pool' && g.pool !== null && poolNames.has(g.pool);
  const drawn = new Set(bracket ? [...r.ko.games].filter(([, k]) => k.round !== null || (k.span?.[0] === 3 && k.span[1] === 4)).map(([i]) => i) : []);
  const knockout = played.filter(({ i }) => r.ko.games.has(i) && !drawn.has(i)).map(({ i }) => i);
  const others = d.pools.length > 0 ? played.filter(({ g, i }) => g.stage === 'crossover' && !r.ko.games.has(i)).map(({ i }) => i) : [];
  const elsewhere = new Set([...drawn, ...knockout, ...others]);
  const rest = played.filter(({ g, i }) => !inPool(g) && !elsewhere.has(i));

  const spans = knockout.flatMap((i) => (r.ko.games.get(i)!.span ? [r.ko.games.get(i)!.span!] : []));
  const placing = bracket && knockout.length > 0 ? knockout : null;
  const placeOrder = (i: number) => r.ko.games.get(i)!.span ?? [Infinity, Infinity];

  const rows = teamRows(r, champion);
  const places = rows.filter((x) => x.place !== null).length;
  const mostPlaced = places * 2 > rows.length;
  // A showcase of 80 teams with a bracket for eight: those that played on come first, the pool-only teams fold.
  const playedOn = new Set([...r.ko.games.keys()].flatMap((i) => d.games[i]!.sides.map((s) => s.team)));
  const folded = !mostPlaced && rows.length > OPEN_TEAMS && playedOn.size > 0 ? rows.filter((x) => !playedOn.has(x.key)) : [];
  // Where every game was a pool game, a team's games are its pool's, printed under the table: its row there is its own.
  const listed = d.pools.length === 0 || d.games.some((g) => g.stage !== 'pool') || d.teams.some((t) => !d.pools.some((p) => p.rows.some((x) => x.team === t.key)));

  const days = new Map<string, ResultLineModel[]>();
  const undated: ResultLineModel[] = [];
  for (const { g, i } of rest) {
    const line = r.line(i, r.label(i));
    if (g.date) days.set(g.date, [...(days.get(g.date) ?? []), line]);
    else undated.push(line);
  }

  return {
    edition: e,
    division: d,
    when: editionWhen(e),
    outcome,
    format: formatWords(r),
    california: rows
      .filter((x) => x.team.california)
      .map((x) => ({ key: x.key, name: x.team.name, href: `#${x.anchor}`, finish: x.place === null ? x.finish : x.workedOut ? `${ordinal(x.place)}*` : x.place === 1 ? 'Champion' : ordinal(x.place) })),
    bracket,
    placing: placing
      ? {
          heading:
            spans.length === placing.length
              ? `Games for ${ordinal(Math.min(...spans.map((s) => s[0])))} to ${ordinal(Math.max(...spans.map((s) => s[1])))} place`
              : `Other games after ${groupStage(d)}`,
          games: [...placing]
            .sort((a, b) => placeOrder(a)[0]! - placeOrder(b)[0]! || placeOrder(a)[1]! - placeOrder(b)[1]! || a - b)
            .map((i) => r.line(i, r.ko.games.get(i)!.span ? spanName(r.ko.games.get(i)!.span!) : r.label(i))),
        }
      : null,
    afterHeading: `After ${groupStage(d)}`,
    after: [
      ...(placing ? [] : afterPools(r, knockout)),
      ...(others.length > 0 ? [{ key: 'crossovers', heading: 'Between pools, counted in neither table', games: others.map((i) => r.line(i, d.games[i]!.label)) }] : []),
    ],
    teams: listed
      ? {
          heading: mostPlaced ? 'Final places' : 'Teams',
          note: rows.some((x) => x.workedOut)
            ? `A place marked * is worked out from the results: the source ${d.placements.length > 0 ? 'leaves it out' : 'lists no places'}.`
            : null,
          rows: rows.filter((x) => !folded.includes(x)),
          more: folded,
        }
      : null,
    pools: d.pools.map((p) => {
      const ranks = isRanking(p.rows) ? poolRanks(p.rows) : p.rows.map(() => ({ rank: null, tied: false }));
      return {
        name: p.name,
        rows: p.rows.map((row, i) => ({
          key: row.team,
          // The champion's anchor is the section on how it won.
          anchor: listed || row.team === outcome?.champion?.key ? undefined : teamAnchor({ key: row.team }),
          team: r.names.get(row.team)!,
          ...ranks[i]!,
          row,
        })),
        games: played.filter(({ g }) => inPool(g) && g.pool === p.name).map(({ i }) => r.line(i, null)),
      };
    }),
    days: [...days].map(([date, games]) => ({ id: `day-${date}`, heading: shortDate(date), games })),
    undated,
    rosters: (d.rosters ?? [])
      .map((x) => ({
        key: x.team,
        anchor: rosterAnchor({ key: x.team }),
        team: r.names.get(x.team)!,
        url: x.url,
        numbered: x.players.some((p) => p.number !== null),
        players: x.players.map((p, i) => ({ key: `${i}`, name: p.name, number: p.number })),
      }))
      .sort((a, b) => compareNames(a.team.name, b.team.name)),
  };
}

