/**
 * From a source's spelling to the team: any name, alias, slug or GUID across all leagues (`resolveTeam`), a token of one
 * league's own schedule document (`resolveOfficialName`), and the schools such a document lists that field no team.
 */

import type { LeagueId } from '../../model/ids';
import type { Team } from '../../model/team';
import { LEAGUES, findLeague } from '../leagues/leagues';
import { TEAM_BY_KEY } from './alias-index';
import { normalizeTeamKey } from './team-keys';
import { getTeamById, getTeamBySlug } from './teams';

/**
 * Resolve a MaxPreps GUID, our slug, a name, an alias, or an acronym that is
 * globally unique, to a Team.
 */
export function resolveTeam(nameOrId: string | null | undefined): Team | undefined {
  if (!nameOrId) return undefined;
  return getTeamById(nameOrId) ?? TEAM_BY_KEY.get(normalizeTeamKey(nameOrId));
}

/**
 * League-scoped official-grid token or spelling: the league's `officialCodes` (exact token, then
 * case-insensitive), its `officialNames`, then the global resolver restricted to that league.
 * Grid codes never enter the global resolver.
 */
export function resolveOfficialName(leagueId: LeagueId, token: string): Team | undefined {
  const league = findLeague(leagueId);
  const raw = token.trim();
  if (!league || !raw) return undefined;
  const scoped = (slug: string | undefined): Team | undefined => {
    const t = slug ? getTeamBySlug(slug) : undefined;
    return t && t.league === league.id ? t : undefined;
  };
  const exact = scoped(league.officialCodes[raw] ?? league.officialNames[raw]);
  if (exact) return exact;
  const upper = raw.toUpperCase();
  for (const [code, slug] of Object.entries(league.officialCodes)) {
    if (code.toUpperCase() === upper) return scoped(slug);
  }
  const key = normalizeTeamKey(raw);
  for (const [name, slug] of Object.entries(league.officialNames)) {
    if (normalizeTeamKey(name) === key) return scoped(slug);
  }
  const t = resolveTeam(raw);
  return t && t.league === league.id ? t : undefined;
}

const WITHDRAWN_KEYS: ReadonlyMap<LeagueId, ReadonlySet<string>> = new Map(
  LEAGUES.map((l) => [l.id, new Set(l.withdrawnNames.map(normalizeTeamKey))]),
);

/**
 * Whether a league's document or MaxPreps' table lists the school although it fields no varsity team this season
 * (`withdrawnNames` of the league: Wilcox in SCVAL's grid, Red Bluff in MaxPreps' EAL table). Its fixtures are dropped
 * where they are parsed; it is not in the registry, so it appears nowhere on the site. Any league's when `leagueId` is
 * left out.
 */
export function isWithdrawnSchool(name: string | null | undefined, leagueId?: LeagueId): boolean {
  if (!name) return false;
  const key = normalizeTeamKey(name);
  if (!key) return false;
  if (leagueId !== undefined) return WITHDRAWN_KEYS.get(leagueId)?.has(key) ?? false;
  for (const keys of WITHDRAWN_KEYS.values()) if (keys.has(key)) return true;
  return false;
}
