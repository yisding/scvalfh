/**
 * The teams of the snapshot, and the search index over them.
 */

import { DATA_QUALITY } from '../../catalog/leagues/config/data-quality';
import { LEAGUES, getSection } from '../../catalog/leagues/leagues';
import { divisionHeading } from '../../catalog/leagues/league-names';
import type { SearchIndex } from '../../catalog/teams/team-search';
import { buildSearchIndex } from '../../catalog/teams/team-search';
import { getTeamById, getTeamBySlug } from '../../catalog/teams/teams';
import type { DivisionId, LeagueId, TeamSlug } from '../../model/ids';
import type { Team } from '../../model/team';
import { snapshot } from './snapshot';

/** All 102 (registry order), one division (a bare id), or `{ league?, division? }`. */
export function getTeams(filter?: DivisionId | { league?: LeagueId; division?: DivisionId }): readonly Team[] {
  if (filter === undefined) return snapshot.teams;
  const f = typeof filter === 'string' ? { division: filter } : filter;
  return snapshot.teams.filter(
    (t) => (!f.league || t.league === f.league) && (!f.division || t.division === f.division),
  );
}

/**
 * The registry lookups (src/catalog/teams/teams.ts), re-exported so a page can name a team through this module.
 * The snapshot's teams equal the registry, in membership and order (checkAgainstConfig #1), so
 * there is one lookup, not a second scan of `snapshot.teams`.
 */
/**
 * Accepts a slug or a MaxPreps GUID. Reads the registry (getTeamBySlug, getTeamById), which the
 * snapshot's teams equal by checkAgainstConfig #1.
 */
export function resolveTeamRef(ref: string): Team | undefined {
  return getTeamBySlug(ref) ?? getTeamById(ref);
}

export function getTeamSlugs(): TeamSlug[] {
  return snapshot.teams.map((t) => t.slug);
}

let searchIndex: SearchIndex | null = null;

/** The pre-serialized 102-team search index (SPEC §9.1), in LEAGUES then registry order. Built once. */
export function getTeamSearchIndex(): SearchIndex {
  if (searchIndex) return searchIndex;
  const teams = LEAGUES.flatMap((l) => snapshot.teams.filter((t) => t.league === l.id)).map((t) => ({
    slug: t.slug,
    name: t.name,
    shortName: t.shortName,
    abbr: t.abbr,
    city: t.city,
    mascot: t.mascot,
    aliases: [...t.aliases],
    leagueId: t.league,
    division: t.division,
  }));
  const leagues = LEAGUES.map((l) => ({
    id: l.id,
    shortName: l.shortName,
    name: l.name,
    sectionShort: getSection(l.sectionId).shortName,
    ...(l.independents ? { independent: true } : {}),
    divisions: l.divisions.map((d) => ({
      id: d.id,
      label: d.label,
      heading: divisionHeading(d.id),
      searchAliases: d.searchAliases,
      teamCount: getTeams(d.id).length,
    })),
  }));
  searchIndex = buildSearchIndex(teams, leagues, DATA_QUALITY.notCovered);
  return searchIndex;
}
