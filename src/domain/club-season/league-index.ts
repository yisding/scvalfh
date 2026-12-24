/**
 * One NCVA event file, indexed for its pages (DESIGN §41): age groups, rounds, groups, pools and matches, each with its
 * slug and its own. src/store/club-season/ncva.ts reads the file at build time. The index is built once per file per
 * process (a WeakMap on the parsed file), so a build of some 470 pages walks the 7,695 matches a few times in all,
 * never once per page per match.
 *
 * A round whose results are not public (the event's flag or the round's own) shows nothing: no match, no table, no
 * bracket (`resultsShown`). The file holds no result for it anyway (ncva-event-schema.ts, invariant 5).
 */

import { ageGroupSlugs, roundSlugs } from './addresses';
import type {
  NcvaAgeGroup,
  NcvaEventFile,
  NcvaGroup,
  NcvaMatch,
  NcvaPool,
  NcvaRound,
  NcvaStanding,
  NcvaTeam,
  NcvaTeamRow,
} from './ncva-event-schema';
import { placesStated } from './pool-table';
import type { StandingsOrder } from './standings-order';
import { orderStandings } from './standings-order';

/** Whether a round's results may be shown: the event's flag and the round's own are both on. */
export function resultsShown(file: Pick<NcvaEventFile, 'event'>, round: Pick<NcvaRound, 'resultsPublic'>): boolean {
  return file.event.resultsPublic && round.resultsPublic;
}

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

export const byStart = (a: NcvaMatch, b: NcvaMatch): number =>
  a.start < b.start ? -1 : a.start > b.start ? 1 : compareLabels(a.label, b.label);

/** One collator for every comparison (src/core/name-order.ts says why): a build makes some 38,000 of them. */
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
