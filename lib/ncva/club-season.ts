/**
 * The NCVA league's pages as data (DESIGN §41; docs/MULTI-SPORT.md, "Ready to build", item 5a): what an age group's
 * page, a round's page and a club team's season page show, worked out from one event file. Pure: every function takes
 * the file (or a piece of it) as a parameter and reads nothing, so tests/ncva-club-season.test.ts feeds files built in
 * memory and tests/ncva-club-season-data.test.ts the committed one. The pages reach the file through lib/ncva/ncva.ts
 * (read at build time, never imported) and the words through components/club-season/league-view.ts.
 *
 * What is counted and what is only shown as given:
 *   - Standings: the NCVA's own lines (`standings`), each finish and league score as given (441.75 stays 441.75). Where
 *     any line carries a league point, the lines keep the file's order and each its place as given: that order is by
 *     points. Where none does (the 17 and 18 Championship), the NCVA's list follows the first round's pools, best to
 *     worst nowhere, so the lines are ordered by each team's finish in the last round it played and each place is that
 *     order's (`orderStandings`, DESIGN §41.12). No points total and no other tiebreak is recomputed.
 *   - A pool's table: each team's matches won and lost and sets won and lost, counted from the pool's matches (a split
 *     match counts for neither side's matches). Teams in pool seed order, the source's. An order of finish is printed only
 *     where the source states it: a later seat's `from` ("16R1G1P1-2nd") with its team filled, and only once the pool is
 *     complete; a place no seat states stays blank.
 *   - A bracket: drawn from the matches' tracking labels (DATA-SOURCES §1.18): a match whose seat comes from another
 *     match of the same bracket ("…B1M1*W") sits one column to the right of it, so the columns are the bracket's rounds
 *     as played; a seat filled from a pool, an earlier round or another bracket is an entry and says where from.
 *   - A round whose results are not public (the event's flag or the round's own) shows nothing: no match, no table, no
 *     bracket (`resultsShown`); the file holds no result for it anyway (lib/ncva/schema.ts, invariant 5).
 *
 * The index (`leagueOf`) is built once per file per process (a WeakMap on the parsed file, which lib/ncva/ncva.ts reads
 * once), so a build of some 470 pages walks the 7,695 matches a few times in all, never once per page per match.
 */

import { slugifyName } from '../game-slug';
import type { NcvaAgeGroup, NcvaEventFile, NcvaGroup, NcvaMatch, NcvaPool, NcvaRound, NcvaSeat, NcvaStanding, NcvaTeam, NcvaTeamRow } from './schema';
import { pacificDay, setPointsLegible } from './schema';

// ---------------------------------------------------------------- addresses

/** An age group's address word: its name as a slug ('16', '18-championship', '18-17-league'). */
export function ageGroupSlug(ageGroup: Pick<NcvaAgeGroup, 'name'>): string {
  return slugifyName(ageGroup.name);
}

/**
 * An age group as a heading names it: a bare age ('16') as the age group people say ('16s'); any other name as the
 * source gives it ('18 Championship', '18/17 League').
 */
export function ageGroupTitle(ageGroup: Pick<NcvaAgeGroup, 'name'>): string {
  return /^\d+$/.test(ageGroup.name) ? `${ageGroup.name}s` : ageGroup.name;
}

/**
 * Each round's address word within its age group: its name as a slug ('league-1', 'region-championships-round-1'). When
 * two rounds of one age group have one name (none in 2136), the first by order keeps the bare word and each later one
 * takes its order as a suffix ('round-1', 'round-1-2'), so a round added mid-season never moves a published address.
 * Words are given in order, each the first of its candidates still free (`uniqueSlugs`): a later round whose own name
 * slugs to a word an earlier round already holds ('Round 1-2' after a second 'Round 1') takes the suffixed form, and a
 * taken suffixed form a further number. A renamed round still moves (DESIGN §41.1).
 */
export function roundSlugs(rounds: readonly Pick<NcvaRound, 'id' | 'name' | 'order'>[]): ReadonlyMap<number, string> {
  return uniqueSlugs(rounds);
}

/**
 * Each age group's address word within its event, by the rule rounds follow (`roundSlugs`): its name as a slug when no
 * earlier age group (by order) holds it, else with its order as a suffix ('18-17-league' for "18/17 League", then
 * '18-17-league-8' for a later "18-17 League"). The params, the links and the prerender gate all read this word.
 */
export function ageGroupSlugs(ageGroups: readonly Pick<NcvaAgeGroup, 'id' | 'name' | 'order'>[]): ReadonlyMap<number, string> {
  return uniqueSlugs(ageGroups);
}

/**
 * One address word each, unique within the list: in order (then id), each takes the first free of its name's slug,
 * the slug with its order ('round-1-2'), then that with 2, 3, … ('round-1-2-2'). A word once given is held by the
 * earliest item that has it, so an item added later (a higher order) never moves an earlier item's word.
 */
function uniqueSlugs(items: readonly { id: number; name: string; order: number }[]): ReadonlyMap<number, string> {
  const taken = new Set<string>();
  const slugs = new Map<number, string>();
  for (const r of [...items].sort((a, b) => a.order - b.order || a.id - b.id)) {
    const base = slugifyName(r.name);
    let slug = taken.has(base) ? `${base}-${r.order}` : base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${r.order}-${n}`;
    slugs.set(r.id, slug);
    taken.add(slug);
  }
  return new Map(items.map((r) => [r.id, slugs.get(r.id)!]));
}

/** The age group page: `/club-season/<season>/<key>/<age group>`, by its word in the index (`ageGroupSlugs`). */
export function ageGroupPath(season: string, key: string, ageGroup: Pick<LeagueAgeGroup, 'slug'>): string {
  return `/club-season/${season}/${key}/${ageGroup.slug}`;
}

/** A day of play's page: `/club-season/<season>/day/<date>` (`<date>` a Pacific day, 'YYYY-MM-DD'; one page for every event of the season played that day). */
export function dayPath(season: string, day: string): string {
  return `/club-season/${season}/day/${day}`;
}

/**
 * A team's name as its page titles it: with its code, or its first row's id, when another team of its club has the
 * same name in any event of the season ("Danville 13 Mikey (G13DANVB1NC)"); two such teams are two pages, so wherever
 * one is named or linked it reads as its page does. `entries` are the build's event entries (any seasons).
 */
export function teamTitleAmong(
  entries: readonly { season: string; file: Pick<NcvaEventFile, 'teams'> }[],
  season: string,
  team: Pick<NcvaTeam, 'slug' | 'clubSlug' | 'name' | 'code' | 'rows'>,
): string {
  const twin = entries.some(
    (entry) => entry.season === season && entry.file.teams.some((t) => t.slug !== team.slug && t.clubSlug === team.clubSlug && t.name === team.name),
  );
  return twin ? `${team.name} (${team.code ?? `row ${team.rows[0].id}`})` : team.name;
}

/**
 * Whether a club slug names a record of the clubs file (lib/players/clubs.ts `getClub`). The one check every producer
 * of a team address passes (the params, the links, the sitemap through the params, the redirects and the prerender
 * gate), so a slug with no record is plain text everywhere rather than a link to a page that 404s (DESIGN §41.1).
 */
export type ClubCheck = (clubSlug: string) => boolean;

/** A team's season page, `/clubs/<club>/<season>/<team>`, or null: only a team whose club slug has a record has one. */
export function teamPath(season: string, team: Pick<NcvaTeam, 'slug' | 'clubSlug'>, isClub: ClubCheck): string | null {
  return team.clubSlug === null || !isClub(team.clubSlug) ? null : `/clubs/${team.clubSlug}/${season}/${team.slug}`;
}

/**
 * The 308s for a team's earlier slugs, for next.config.ts `redirects()`: a code-less row given a code mid-season is the
 * code's team from then on, so the code's page takes over and the old address forwards to it (docs/MULTI-SPORT.md).
 * Only a team with a page has any. `entries` is `ncvaEvents()`: [] outside the volleyball build.
 */
export function formerSlugRedirects(
  entries: readonly { season: string; file: Pick<NcvaEventFile, 'teams'> }[],
  isClub: ClubCheck,
): { source: string; destination: string; permanent: true }[] {
  return entries.flatMap((e) =>
    e.file.teams.flatMap((t) => {
      const to = teamPath(e.season, t, isClub);
      if (to === null) return [];
      return (t.formerSlugs ?? []).map((old) => ({ source: `/clubs/${t.clubSlug}/${e.season}/${old}`, destination: to, permanent: true as const }));
    }),
  );
}

// ---------------------------------------------------------------- public flags

/** Whether a round's results may be shown: the event's flag and the round's own are both on. */
export function resultsShown(file: Pick<NcvaEventFile, 'event'>, round: Pick<NcvaRound, 'resultsPublic'>): boolean {
  return file.event.resultsPublic && round.resultsPublic;
}

// ---------------------------------------------------------------- the index

/** One age group's rounds and their groups, pools and brackets, in the source's order. */
export interface LeagueAgeGroup {
  ageGroup: NcvaAgeGroup;
  slug: string;
  rounds: LeagueRound[];
  /**
   * The NCVA's standings lines, best first (`orderStandings`): the file's order and places where the lines carry league
   * points, else by each team's last finish with the places that order gives. [] while any round is hidden (the schema
   * holds that).
   */
  standings: NcvaStanding[];
  /** How `standings` is ordered. */
  order: StandingsOrder;
}

/**
 * How an age group's standings are ordered. `points`: the NCVA's order and places, by league points, as given.
 * `last-finish`: no line carries a league point, so by each team's finish in the last round it played, `round` being the
 * latest round any team finished in (null when no line has a finish).
 */
export type StandingsOrder = { kind: 'points' } | { kind: 'last-finish'; round: NcvaRound | null };

/** Whether any of an age group's standings lines carries a league point: a non-zero total, or a round's score. */
export function standingsHavePoints(lines: readonly NcvaStanding[]): boolean {
  return lines.some((s) => (s.score !== null && s.score !== 0) || s.rounds.some((x) => x.score !== null));
}

/**
 * An age group's standings lines, best first (DESIGN §41.12).
 *
 * Where any line carries a league point, the NCVA orders and places the lines by points: they stay as given. Where none
 * does, every total is 0 and the NCVA lists the teams in the first round's pools' order (the 2026 17 and 18
 * Championship: Pool 1's seeds 1, 24 and 25, then Pool 2's 2, 23 and 26, ...), which ranks no one. Each finish, though,
 * is on one scale for the whole age group (the 18 Championship's last round places its four Championship brackets 1 to
 * 36 and its Challenger brackets 37 to 55), so the lines are ordered by each team's finish in the last round it has one
 * in; on a tie, the team whose finish is in the later round first, then by the round before, and so on. A line with no
 * finish goes last with no place. Lines still tied keep the file's order and share a place (1, 2, 2, 4).
 */
export function orderStandings(lines: readonly NcvaStanding[], rounds: readonly NcvaRound[]): { standings: NcvaStanding[]; order: StandingsOrder } {
  if (standingsHavePoints(lines)) return { standings: [...lines], order: { kind: 'points' } };
  const orderOf = new Map(rounds.map((r) => [r.id, r.order]));
  const finishes = (s: NcvaStanding) =>
    s.rounds
      .filter((x) => x.finish !== null)
      .map((x) => ({ order: orderOf.get(x.roundId) ?? 0, finish: x.finish! }))
      .sort((a, b) => b.order - a.order);
  const keyed = lines.map((line, i) => ({ line, i, k: finishes(line) }));
  const compare = (a: (typeof keyed)[number], b: (typeof keyed)[number]): number => {
    for (let j = 0; ; j++) {
      const x = a.k[j];
      const y = b.k[j];
      if (!x || !y) return x ? -1 : y ? 1 : 0;
      if (x.finish !== y.finish) return x.finish - y.finish;
      if (x.order !== y.order) return y.order - x.order;
    }
  };
  const sorted = [...keyed].sort((a, b) => compare(a, b) || a.i - b.i);
  const standings: NcvaStanding[] = [];
  sorted.forEach((x, n) => {
    const prev = sorted[n - 1];
    const place = x.k.length === 0 ? null : prev && compare(prev, x) === 0 ? standings[n - 1].place : n + 1;
    standings.push({ ...x.line, place });
  });
  const latest = Math.max(-Infinity, ...keyed.flatMap((x) => x.k.map((f) => f.order)));
  return { standings, order: { kind: 'last-finish', round: rounds.find((r) => r.order === latest) ?? null } };
}

export interface LeagueRound {
  round: NcvaRound;
  slug: string;
  shown: boolean;
  groups: LeagueGroup[];
  matchCount: number;
}

export interface LeagueGroup {
  group: NcvaGroup;
  /** Pools first, then brackets, each in the source's order. */
  pools: LeaguePool[];
}

export interface LeaguePool {
  pool: NcvaPool;
  /** Its matches by start, then label. */
  matches: NcvaMatch[];
}

export interface LeagueIndex {
  file: NcvaEventFile;
  ageGroups: LeagueAgeGroup[];
  /** A pool or bracket by its label ('16R1G1P1'). */
  poolByLabel: ReadonlyMap<string, NcvaPool>;
  /** A match by its label ('16R3G1B1M1'). */
  matchByLabel: ReadonlyMap<string, NcvaMatch>;
  /** A pool's places as later seats state them (`placesStated`), by pool id. */
  places: ReadonlyMap<number, ReadonlyMap<number, number>>;
  /** A team, and its row, by row id. */
  teamOfRow: ReadonlyMap<number, { team: NcvaTeam; row: NcvaTeamRow }>;
  round: ReadonlyMap<number, NcvaRound>;
  group: ReadonlyMap<number, NcvaGroup>;
  pool: ReadonlyMap<number, NcvaPool>;
  ageGroup: ReadonlyMap<number, NcvaAgeGroup>;
  /** Every match of a team row, by row id. */
  matchesOfRow: ReadonlyMap<number, NcvaMatch[]>;
}

const byStart = (a: NcvaMatch, b: NcvaMatch): number =>
  a.start < b.start ? -1 : a.start > b.start ? 1 : compareLabels(a.label, b.label);

/** One collator for every comparison (lib/name-order.ts says why): a build makes some 38,000 of them. */
const LABEL_ORDER = new Intl.Collator('en', { numeric: true });

/** Labels in reading order: '…M2' before '…M10'. */
export function compareLabels(a: string, b: string): number {
  return LABEL_ORDER.compare(a, b);
}

const cache = new WeakMap<NcvaEventFile, LeagueIndex>();

/** The file's index, built on the first call for that file and kept for the process. */
export function leagueOf(file: NcvaEventFile): LeagueIndex {
  let index = cache.get(file);
  if (!index) {
    index = buildLeague(file);
    cache.set(file, index);
  }
  return index;
}

function buildLeague(file: NcvaEventFile): LeagueIndex {
  const byOrder = <T extends { order: number; id: number }>(a: T, b: T) => a.order - b.order || a.id - b.id;
  const matchesOfPool = new Map<number, NcvaMatch[]>();
  const matchesOfRow = new Map<number, NcvaMatch[]>();
  for (const m of file.matches) {
    (matchesOfPool.get(m.poolId) ?? matchesOfPool.set(m.poolId, []).get(m.poolId)!).push(m);
    for (const row of new Set([m.one.team, m.two.team])) {
      if (row !== null) (matchesOfRow.get(row) ?? matchesOfRow.set(row, []).get(row)!).push(m);
    }
  }
  for (const list of matchesOfPool.values()) list.sort(byStart);
  for (const list of matchesOfRow.values()) list.sort(byStart);

  const poolsOfGroup = new Map<number, NcvaPool[]>();
  for (const p of file.pools) (poolsOfGroup.get(p.groupId) ?? poolsOfGroup.set(p.groupId, []).get(p.groupId)!).push(p);
  const groupsOfRound = new Map<number, NcvaGroup[]>();
  for (const g of file.groups) (groupsOfRound.get(g.roundId) ?? groupsOfRound.set(g.roundId, []).get(g.roundId)!).push(g);

  const ageSlugs = ageGroupSlugs(file.ageGroups);
  const ageGroups = [...file.ageGroups].sort(byOrder).map((ageGroup): LeagueAgeGroup => {
    const rounds = file.rounds.filter((r) => r.ageGroupId === ageGroup.id).sort(byOrder);
    const slugs = roundSlugs(rounds);
    const { standings, order } = orderStandings(
      file.standings.filter((s) => s.ageGroupId === ageGroup.id),
      rounds,
    );
    return {
      ageGroup,
      slug: ageSlugs.get(ageGroup.id)!,
      standings,
      order,
      rounds: rounds.map((round) => {
        const groups = (groupsOfRound.get(round.id) ?? []).sort(byOrder).map((group) => ({
          group,
          pools: (poolsOfGroup.get(group.id) ?? [])
            .sort((a, b) => Number(a.kind === 'bracket') - Number(b.kind === 'bracket') || byOrder(a, b))
            .map((pool) => ({ pool, matches: matchesOfPool.get(pool.id) ?? [] })),
        }));
        return {
          round,
          slug: slugs.get(round.id)!,
          shown: resultsShown(file, round),
          groups,
          matchCount: groups.reduce((n, g) => n + g.pools.reduce((k, p) => k + p.matches.length, 0), 0),
        };
      }),
    };
  });

  const poolByLabel = new Map(file.pools.map((p) => [p.label, p]));
  return {
    file,
    ageGroups,
    poolByLabel,
    matchByLabel: new Map(file.matches.map((m) => [m.label, m])),
    places: placesStated(file.matches, poolByLabel),
    teamOfRow: new Map(file.teams.flatMap((team) => team.rows.map((row) => [row.id, { team, row }] as const))),
    round: new Map(file.rounds.map((r) => [r.id, r])),
    group: new Map(file.groups.map((g) => [g.id, g])),
    pool: new Map(file.pools.map((p) => [p.id, p])),
    ageGroup: new Map(file.ageGroups.map((a) => [a.id, a])),
    matchesOfRow,
  };
}

// ---------------------------------------------------------------- tracking labels

/** A seat's `from`, read: a place in a pool or bracket ('16R1G1P1-2nd'), or a match's winner or loser ('…M1*W'). */
export type SeatSource =
  | { kind: 'place'; label: string; place: number }
  | { kind: 'match'; label: string; outcome: 'winner' | 'loser' }
  | { kind: 'other'; text: string };

export function readSeatSource(from: string): SeatSource {
  const m = /^(.+)\*([WL])$/.exec(from);
  if (m) return { kind: 'match', label: m[1], outcome: m[2] === 'W' ? 'winner' : 'loser' };
  const p = /^(.+)-(\d+)(?:st|nd|rd|th)$/.exec(from);
  if (p) return { kind: 'place', label: p[1], place: Number(p[2]) };
  return { kind: 'other', text: from };
}

/**
 * Each pool's places as the source states them: a seat whose `from` is '<pool label>-<n>th' and whose team is filled
 * says that team finished nth in that pool. A place two seats give to two different teams is dropped (the source then
 * states no one order); pool id → place → row id.
 */
export function placesStated(matches: readonly NcvaMatch[], poolByLabel: ReadonlyMap<string, NcvaPool>): Map<number, Map<number, number>> {
  const out = new Map<number, Map<number, number>>();
  const conflicted = new Set<string>();
  for (const m of matches) {
    for (const seat of [m.one, m.two]) {
      if (seat.from === null || seat.team === null) continue;
      const src = readSeatSource(seat.from);
      if (src.kind !== 'place') continue;
      const pool = poolByLabel.get(src.label);
      if (!pool) continue;
      const places = out.get(pool.id) ?? out.set(pool.id, new Map()).get(pool.id)!;
      const had = places.get(src.place);
      if (had !== undefined && had !== seat.team) conflicted.add(`${pool.id}:${src.place}`);
      places.set(src.place, seat.team);
    }
  }
  for (const key of conflicted) {
    const [pool, place] = key.split(':').map(Number);
    out.get(pool)!.delete(place);
  }
  return out;
}

// ---------------------------------------------------------------- a pool's table

export interface PoolTableRow {
  row: number;
  /** The seed within the pool, as given; null when no seat gives one. */
  seed: number | null;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  /** Matches with a result. */
  played: number;
  /** The place the source states (a complete pool only), or null. */
  finish: number | null;
}

/**
 * A pool's table from its matches: every team row seated in one, in pool seed order (the source's; a team with no seed
 * last, by row id), each with its matches and sets won and lost counted from the results. `places` is the pool's
 * stated places (`placesStated`); they print only when `complete` (the source's own word for the pool), only when the
 * pool's matches seat as many teams as it declares (`teams`, the source's count), and only when they are a whole order
 * of those teams (`placesCover`).
 */
export function poolTable(
  matches: readonly Pick<NcvaMatch, 'one' | 'two' | 'winner' | 'split'>[],
  places: ReadonlyMap<number, number> | undefined,
  complete: boolean,
  teams: number,
): PoolTableRow[] {
  const rows = new Map<number, PoolTableRow>();
  const rowOf = (seat: NcvaSeat): PoolTableRow | null => {
    if (seat.team === null) return null;
    let r = rows.get(seat.team);
    if (!r) rows.set(seat.team, (r = { row: seat.team, seed: null, won: 0, lost: 0, setsWon: 0, setsLost: 0, played: 0, finish: null }));
    if (r.seed === null && seat.poolSeed !== null) r.seed = seat.poolSeed;
    return r;
  };
  for (const m of matches) {
    const a = rowOf(m.one);
    const b = rowOf(m.two);
    if (a === null || b === null || m.one.sets === null || m.two.sets === null) continue;
    a.played += 1;
    b.played += 1;
    a.setsWon += m.one.sets;
    a.setsLost += m.two.sets;
    b.setsWon += m.two.sets;
    b.setsLost += m.one.sets;
    if (m.split || m.winner === null) continue;
    const [w, l] = m.winner === a.row ? [a, b] : [b, a];
    w.won += 1;
    l.lost += 1;
  }
  if (complete && places && rows.size === teams && placesCover(places, rows.keys())) {
    for (const [place, row] of places) rows.get(row)!.finish = place;
  }
  return [...rows.values()].sort(
    (x, y) => (x.seed ?? Number.MAX_SAFE_INTEGER) - (y.seed ?? Number.MAX_SAFE_INTEGER) || x.row - y.row,
  );
}

/**
 * Whether a pool's stated places (`placesStated`: place → row) are a whole order of finish for its teams: every place
 * names a team seated in the pool, and the places are exactly 1 to the number of its teams, one each. Anything less
 * (the source's later seats crossing two pools' labels, or stating only some places) is no order at all, so the table
 * prints no finish rather than a partial column (DESIGN §41.3; DATA-SOURCES §1.18).
 */
export function placesCover(places: ReadonlyMap<number, number>, rows: Iterable<number>): boolean {
  const seated = new Set(rows);
  if (places.size !== seated.size) return false;
  const named = new Set<number>();
  for (const [place, row] of places) {
    if (!seated.has(row) || named.has(row) || place < 1 || place > seated.size) return false;
    named.add(row);
  }
  return true;
}

// ---------------------------------------------------------------- a bracket

/** A bracket match's number within its bracket ('…B1M5' → 5), or null for a one-match bracket labelled as the bracket. */
export function matchNumber(match: Pick<NcvaMatch, 'label'>, pool: Pick<NcvaPool, 'label'>): number | null {
  if (!match.label.startsWith(pool.label)) return null;
  const m = /^M(\d+)$/.exec(match.label.slice(pool.label.length));
  return m ? Number(m[1]) : null;
}

/**
 * A bracket's matches in columns, as drawn from the tracking labels: a match one of whose seats is the winner or loser
 * of another match OF THIS BRACKET sits one column right of the latest such match; every other match (both seats from
 * pools, earlier rounds or other brackets, a bye's seed waiting a column) is in the first. Within a column, by start,
 * then label. A bracket with no match gives [].
 */
export function bracketColumns(matches: readonly NcvaMatch[]): NcvaMatch[][] {
  const byLabel = new Map(matches.map((m) => [m.label, m]));
  const depth = new Map<number, number>();
  const visiting = new Set<number>();
  const depthOf = (m: NcvaMatch): number => {
    const known = depth.get(m.id);
    if (known !== undefined) return known;
    if (visiting.has(m.id)) return 1; // a cycle in the labels (none in any file): draw the match first, never loop
    visiting.add(m.id);
    let d = 1;
    for (const seat of [m.one, m.two]) {
      if (seat.from === null) continue;
      const src = readSeatSource(seat.from);
      const feeder = src.kind === 'match' ? byLabel.get(src.label) : undefined;
      if (feeder && feeder.id !== m.id) d = Math.max(d, depthOf(feeder) + 1);
    }
    visiting.delete(m.id);
    depth.set(m.id, d);
    return d;
  };
  const columns: NcvaMatch[][] = [];
  for (const m of matches) {
    const d = depthOf(m);
    (columns[d - 1] ??= []).push(m);
  }
  return columns.filter((c) => c !== undefined).map((c) => c.sort(byStart));
}

// ---------------------------------------------------------------- a seat's source in words

const ORDINAL = (n: number): string => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
};

export { ORDINAL as ordinal };

/**
 * Where a pool or bracket is, said from a page about `here`: its name alone in the same group ('Pool 3'), with its
 * group's in another group of the same round ('Seeds 13-48, Pool 3'), and with its round's in another round
 * ('Qualifier Round 1, Seeds 1-12, Pool 1').
 */
export function whereWords(league: LeagueIndex, target: NcvaPool, here: NcvaPool): string {
  const tg = league.group.get(target.groupId)!;
  const hg = league.group.get(here.groupId)!;
  if (tg.id === hg.id) return target.name;
  const parts = [tg.name, target.name];
  if (tg.roundId !== hg.roundId) parts.unshift(league.round.get(tg.roundId)!.name);
  return parts.join(', ');
}

/**
 * A seat's `from` in words, on the page of the pool or bracket `here`: 'Winner of match 1', 'Loser of Bracket 13,
 * match 3', '2nd in Pool 1', '1st in Qualifier Round 1, Seeds 1-12, Pool 1'. A label that names nothing in the file
 * (a bracket whose one match is not posted) says what it can; one that cannot be read prints as given.
 */
export function seatSourceWords(league: LeagueIndex, from: string, here: NcvaPool): string {
  const src = readSeatSource(from);
  if (src.kind === 'other') return src.text;
  // A source in a round whose results are not shown: its place or outcome is that round's result, so only the round
  // is named. The team in the seat stays: the source publishes it in the public round (DESIGN §41.3).
  const hidden = sourceRound(league, src.label);
  if (hidden && !resultsShown(league.file, hidden)) return `From ${hidden.name}`;
  const who = (outcome: 'winner' | 'loser') => (outcome === 'winner' ? 'Winner' : 'Loser');
  if (src.kind === 'place') {
    const pool = league.poolByLabel.get(src.label);
    return pool ? `${ORDINAL(src.place)} in ${whereWords(league, pool, here)}` : from;
  }
  const match = league.matchByLabel.get(src.label);
  if (match) {
    const pool = league.pool.get(match.poolId)!;
    const n = matchNumber(match, pool);
    if (pool.id === here.id) return n === null ? `${who(src.outcome)} of ${pool.name}` : `${who(src.outcome)} of match ${n}`;
    const where = whereWords(league, pool, here);
    return n === null ? `${who(src.outcome)} of ${where}` : `${who(src.outcome)} of ${where}, match ${n}`;
  }
  const pool = league.poolByLabel.get(src.label);
  return pool ? `${who(src.outcome)} of ${whereWords(league, pool, here)}` : from;
}

/**
 * The round a tracking label belongs to: its pool's or match's, or, for a label that names nothing in the file, the
 * round whose labels it starts like ('16R1G…': the 16s' round abbreviated R1). Undefined when none can be told.
 */
export function sourceRound(league: LeagueIndex, label: string): NcvaRound | undefined {
  const pool = league.poolByLabel.get(label) ?? league.pool.get(league.matchByLabel.get(label)?.poolId ?? -1);
  if (pool) return league.round.get(league.group.get(pool.groupId)!.roundId);
  for (const r of league.file.rounds) {
    const ag = league.ageGroup.get(r.ageGroupId);
    if (ag && r.abbreviation !== '' && label.startsWith(`${ag.abbreviation}${r.abbreviation}G`)) return r;
  }
  return undefined;
}

/**
 * The shape of every tracking label of a file ('16R1G1P1M1', '13R1G3X1M1', '1817R4G1BA', '1817R4G1F1A'): an age group,
 * a round, a group, then the pool's or bracket's own letters and digits. For a scan of text (the Worker bundle, scripts/
 * assert-vinext-prerender.ts), not preceded by a digit; tests/ncva-club-season-data.test.ts holds every label of every
 * committed file to it.
 */
export const LABEL_SHAPE = /(?<![0-9])[0-9]{2,4}R[0-9]+G[0-9]+[A-Z][A-Z0-9]*/g;

// ---------------------------------------------------------------- a match from one side

export type MatchResult = 'won' | 'lost' | 'split';

/** A match from one team row's side: its sets won and lost, each set's points in its order, and the result. */
export interface SideView {
  mine: NcvaSeat;
  theirs: NcvaSeat;
  /** null before a result. */
  result: MatchResult | null;
  /** Each set's points, this side's first: [[25, 22], [21, 25], [15, 12]]. */
  points: [number, number][];
}

export function fromSide(match: NcvaMatch, row: number): SideView {
  const mineIsOne = match.one.team === row;
  const mine = mineIsOne ? match.one : match.two;
  const theirs = mineIsOne ? match.two : match.one;
  const scored = mine.sets !== null && theirs.sets !== null;
  return {
    mine,
    theirs,
    result: !scored ? null : match.split ? 'split' : match.winner === row ? 'won' : match.winner === null ? null : 'lost',
    points: match.points.map(([a, b]) => (mineIsOne ? [a, b] : [b, a])),
  };
}

// ---------------------------------------------------------------- a team's season

/** One match of a team's season, with where it sits in the league. */
export interface SeasonMatch {
  match: NcvaMatch;
  /** The team's row in it (a 17s team plays under its Championship row and its 18/17 League row). */
  row: number;
  ageGroup: NcvaAgeGroup;
  round: NcvaRound;
  group: NcvaGroup;
  pool: NcvaPool;
  side: SideView;
  /** The opponent's row, or null while the seat is not filled. */
  opponent: number | null;
}

export interface SeasonDay {
  /** The Pacific day, 'YYYY-MM-DD'. */
  day: string;
  matches: SeasonMatch[];
}

export interface TeamSeason {
  days: SeasonDay[];
  /** The rounds the team was seated in whose results are not public: their matches are left out. */
  hiddenRounds: NcvaRound[];
  /** Each of the team's rows with its standings line, if the age group has standings. */
  rows: { row: NcvaTeamRow; ageGroup: NcvaAgeGroup; standing: NcvaStanding | null }[];
}

/**
 * A team's season across all its rows: every match one of its rows is seated in, in a round whose results are public,
 * by Pacific day, then start, then label. A day is the Pacific day of the start (a match at 11:30 PM on a Saturday is
 * Saturday's, whatever UTC says), and the order is by the instant, so a day across a DST change orders as played.
 */
export function teamSeason(league: LeagueIndex, team: NcvaTeam): TeamSeason {
  const rowIds = new Set(team.rows.map((r) => r.id));
  const seen = new Set<number>();
  const all: SeasonMatch[] = [];
  const hidden = new Map<number, NcvaRound>();
  for (const r of team.rows) {
    for (const match of league.matchesOfRow.get(r.id) ?? []) {
      if (seen.has(match.id)) continue;
      seen.add(match.id);
      const pool = league.pool.get(match.poolId)!;
      const group = league.group.get(pool.groupId)!;
      const round = league.round.get(group.roundId)!;
      if (!resultsShown(league.file, round)) {
        hidden.set(round.id, round);
        continue;
      }
      const row = rowIds.has(match.one.team ?? -1) ? match.one.team! : match.two.team!;
      const side = fromSide(match, row);
      all.push({ match, row, ageGroup: league.ageGroup.get(round.ageGroupId)!, round, group, pool, side, opponent: side.theirs.team });
    }
  }
  all.sort((a, b) => byStart(a.match, b.match));
  const days: SeasonDay[] = [];
  for (const m of all) {
    const day = pacificDay(m.match.start);
    const last = days.at(-1);
    if (last && last.day === day) last.matches.push(m);
    else days.push({ day, matches: [m] });
  }
  // The index's lines, not the file's: a place is the one the age group's page prints (`orderStandings`).
  const standingOf = new Map(league.ageGroups.flatMap((a) => a.standings.map((s) => [s.team, s] as const)));
  return {
    days,
    hiddenRounds: [...hidden.values()].sort((a, b) => a.id - b.id),
    rows: team.rows.map((row) => ({ row, ageGroup: league.ageGroup.get(row.ageGroupId)!, standing: standingOf.get(row.id) ?? null })),
  };
}

/** A league score as given: 441.75 prints '441.75', 300 prints '300'. */
export function scoreWords(score: number): string {
  return String(score);
}

/** Sets won to sets lost, from one side: '2-1'. No word: a split match prints '1-1' and says nothing more. */
export function setsWords(side: Pick<SideView, 'mine' | 'theirs'>): string | null {
  if (side.mine.sets === null || side.theirs.sets === null) return null;
  return `${side.mine.sets}-${side.theirs.sets}`;
}

/** Words in place of a set's points when a side is over 99 (a source typing error such as 23-252, which the file keeps as stated). */
export const MISTYPED_SET_WORDS = 'score mistyped at the source';

/**
 * Each set's points from one side: '25-22, 21-25, 15-12'. A set whose points are not legible
 * (setPointsLegible) prints no number, only MISTYPED_SET_WORDS in its place: '26-24, score
 * mistyped at the source, 15-13'.
 */
export function pointsWords(points: readonly (readonly [number, number])[]): string {
  return points.map((set) => (setPointsLegible(set) ? `${set[0]}-${set[1]}` : MISTYPED_SET_WORDS)).join(', ');
}
