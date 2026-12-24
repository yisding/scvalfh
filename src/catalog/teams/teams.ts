/**
 * The build's teams, and the lookups by id, by slug, by side of a game and by league. A MaxPreps GUID identifies a
 * team; its slug and its 2-letter abbr are ours, chosen by hand and never derived from the name.
 *
 * Importing this module checks the registry first (assertRegistry), so a registry that contradicts the leagues, or a
 * spelling two teams share, fails the build, the refresh and the tests alike. Turning a source's spelling into a team
 * is resolve-team.ts.
 */

import type { GameSide } from '../../model/game';
import type { DivisionId, LeagueId, TeamId } from '../../model/ids';
import type { Team } from '../../model/team';
import { assertRegistry } from './assert-registry';
import { TEAM_TABLE } from './table';

assertRegistry();

/** Every team of the build, league by league in LEAGUES order (src/catalog/teams/table.ts). */
export const TEAMS: readonly Team[] = TEAM_TABLE;

/** Teams whose games MaxPreps publishes: one schedule request each. */
export const FETCHABLE_TEAMS: readonly Team[] = TEAMS.filter((t) => t.dataCoverage !== 'none');

const BY_ID = new Map<string, Team>(TEAMS.map((t) => [t.id, t]));
const BY_SLUG = new Map<string, Team>(TEAMS.map((t) => [t.slug, t]));

export function getTeamById(id: TeamId): Team | undefined {
  return BY_ID.get(id);
}

export function getTeamBySlug(slug: string): Team | undefined {
  return BY_SLUG.get(slug);
}

/** True for a MaxPreps GUID of any registry team. */
export function isRegistryTeamId(id: string | null | undefined): boolean {
  return !!id && BY_ID.has(id);
}

/** The registry team on one side of a game: by MaxPreps GUID first, then by slug. */
export function teamOfSide(side: Pick<GameSide, 'teamId' | 'slug'>): Team | undefined {
  return (side.teamId ? BY_ID.get(side.teamId) : undefined) ?? (side.slug ? BY_SLUG.get(side.slug) : undefined);
}

export function teamsInDivision(division: DivisionId): readonly Team[] {
  return TEAMS.filter((t) => t.division === division);
}

export function teamsInLeague(leagueId: LeagueId): readonly Team[] {
  return TEAMS.filter((t) => t.league === leagueId);
}

/** A team by its slug or its MaxPreps GUID. */
export function resolveTeamRef(ref: string): Team | undefined {
  return getTeamBySlug(ref) ?? getTeamById(ref);
}
