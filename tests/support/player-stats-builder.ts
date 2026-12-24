/** Built player stats for tests: a season line, a box score and a team, valid by the schema, with made-up names. */

import { expect } from 'vitest';

import { getTeamBySlug } from '../../src/catalog/teams/teams';
import {
  FIELD_STAT_KEYS,
  GOALIE_STAT_KEYS,
  TeamPlayerStatsSchema,
  type BoxScore,
  type PlayerStatLine,
  type TeamPlayerStats,
} from '../../src/domain/players/player-stats-schema';

const nulls = (keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, null]));

/** A season line; a stat not given is untracked. */
export function statLine(
  fullName: string,
  jersey: string,
  field: Record<string, number> | null,
  goalkeeping: Record<string, number> | null = null,
  over: Partial<PlayerStatLine> = {},
): PlayerStatLine {
  return {
    careerId: null,
    careerUrl: null,
    athleteId: null,
    fullName,
    shortName: fullName,
    jersey,
    onRoster: true,
    field: field && ({ ...nulls(FIELD_STAT_KEYS), ...field } as PlayerStatLine['field']),
    goalkeeping: goalkeeping && ({ ...nulls(GOALIE_STAT_KEYS), ...goalkeeping } as PlayerStatLine['goalkeeping']),
    ...over,
  };
}

/** A box score read against the row `k-<contest>`, tracking every stat its lines hold. */
export function boxScore(contestId: string, players: BoxScore['players']): BoxScore {
  const held = (kind: 'field' | 'goalkeeping') => [...new Set(players.flatMap((p) => Object.keys(p[kind] ?? {})))];
  return {
    contestId,
    rowKey: `k-${contestId}`,
    tracked: { field: held('field'), goalkeeping: held('goalkeeping') } as BoxScore['tracked'],
    players,
    warnings: [],
  };
}

/** Palo Alto's stats with `over`, checked against the schema. */
export function teamStats(over: Partial<TeamPlayerStats>): TeamPlayerStats {
  const team: TeamPlayerStats = {
    slug: 'palo-alto',
    teamId: getTeamBySlug('palo-alto')!.id,
    name: 'Palo Alto',
    maxprepsTeamId: null,
    statsUrl: null,
    status: 'ok',
    lastUpdated: null,
    tracked: { field: [], goalkeeping: [] },
    totals: { field: {}, goalkeeping: {} },
    players: [],
    warnings: [],
    fetchedAt: null,
    error: null,
    ...over,
  };
  expect(TeamPlayerStatsSchema.safeParse(team).error?.issues ?? []).toEqual([]);
  return team;
}
