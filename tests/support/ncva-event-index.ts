/**
 * An NCVA event file's rows by id, for the tests that walk one (tests/data/ncva-file.test.ts). The pages read the file
 * through src/domain/club-season/league-index.ts, which also gives each row its address and holds back what is not
 * public.
 */

import type {
  NcvaAgeGroup,
  NcvaCourt,
  NcvaEventFile,
  NcvaGroup,
  NcvaMatch,
  NcvaPool,
  NcvaRound,
  NcvaSite,
  NcvaTeam,
  NcvaTeamRow,
} from '../../src/domain/club-season/ncva-event-schema';

/** Each table by id, team rows by row id. */
export interface NcvaEventIndex {
  ageGroup: ReadonlyMap<number, NcvaAgeGroup>;
  round: ReadonlyMap<number, NcvaRound>;
  group: ReadonlyMap<number, NcvaGroup>;
  pool: ReadonlyMap<number, NcvaPool>;
  site: ReadonlyMap<number, NcvaSite>;
  court: ReadonlyMap<number, NcvaCourt>;
  /** A team by its slug. */
  team: ReadonlyMap<string, NcvaTeam>;
  /** A team, and the row, by a row id (as a match names it). */
  teamOfRow: ReadonlyMap<number, { team: NcvaTeam; row: NcvaTeamRow }>;
  /** A match's round, group and age group: its pool's (the schema holds the chain whole). */
  chainOf(match: Pick<NcvaMatch, 'poolId'>): { pool: NcvaPool; group: NcvaGroup; round: NcvaRound; ageGroup: NcvaAgeGroup };
}

/** Index a file (validated: every lookup the chain makes exists). */
export function indexNcvaEvent(file: NcvaEventFile): NcvaEventIndex {
  const byId = <T extends { id: number }>(rows: readonly T[]) => new Map(rows.map((r) => [r.id, r]));
  const ageGroup = byId(file.ageGroups);
  const round = byId(file.rounds);
  const group = byId(file.groups);
  const pool = byId(file.pools);
  const teamOfRow = new Map(file.teams.flatMap((team) => team.rows.map((row) => [row.id, { team, row }] as const)));
  return {
    ageGroup,
    round,
    group,
    pool,
    site: byId(file.sites),
    court: byId(file.courts),
    team: new Map(file.teams.map((t) => [t.slug, t])),
    teamOfRow,
    chainOf(match) {
      const p = pool.get(match.poolId)!;
      const g = group.get(p.groupId)!;
      const r = round.get(g.roundId)!;
      return { pool: p, group: g, round: r, ageGroup: ageGroup.get(r.ageGroupId)! };
    },
  };
}
