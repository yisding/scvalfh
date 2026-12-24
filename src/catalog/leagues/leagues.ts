/**
 * The build's leagues and divisions, and the lookups over them. Nothing else in the code names a league, a division or
 * a by-law: the facts are in config/ (one file per league, src/catalog/leagues/config/shape.ts for their types), the
 * teams in src/catalog/teams/teams.ts.
 *
 * Importing this module checks the whole table first (assertLeagues), so a config that contradicts itself fails the
 * build, the refresh and the tests alike. Everything that reads the leagues therefore imports them from here, never
 * from table.ts. How a league is named is league-names.ts; what its rules say, league-rules.ts.
 */

import { ConfigError } from '../../core/config-error';
import type { DivisionId, LeagueId, RegionId, SectionId } from '../../model/ids';
import { MAXPREPS_SPORT_WEB, SEASON_YEAR } from '../sports/current-season';
import { assertLeagues } from './assert-leagues';
import { REGIONS, SECTIONS } from './config/sections';
import type {
  DivisionConfig,
  LeagueConfig,
  OutsideTournamentConfig,
  RegionConfig,
  SectionConfig,
} from './config/shape';
import { LEAGUE_TABLE } from './table';

assertLeagues();

/** Every league of the build, config order (src/catalog/leagues/table.ts). */
export const LEAGUES: readonly LeagueConfig[] = LEAGUE_TABLE;

export const LEAGUE_IDS: readonly LeagueId[] = LEAGUES.map((l) => l.id);

/** Every division, config order (LEAGUES order, then each league's division order). */
export const ALL_DIVISIONS: readonly DivisionConfig[] = LEAGUES.flatMap((l) => l.divisions);

/** Leagues whose postseason is the CCS ladder. */
export const CCS_LEAGUE_IDS: readonly LeagueId[] = LEAGUES.filter(
  (l) => l.postseason.kind === 'ccs-ladder',
).map((l) => l.id);

/** Leagues that run their own tournament (['mcal']). */
export const TOURNAMENT_LEAGUE_IDS: readonly LeagueId[] = LEAGUES.filter(
  (l) => l.postseason.kind === 'league-tournament',
).map((l) => l.id);

/** Leagues whose postseason is a tournament with no published bracket (['eal']). */
export const UNBRACKETED_LEAGUE_IDS: readonly LeagueId[] = LEAGUES.filter(
  (l) => l.postseason.kind === 'unbracketed-tournament',
).map((l) => l.id);

/** Leagues with no postseason at all (['sunset', 'independents']): /playoffs gives each a card of its own. */
export const NO_POSTSEASON_LEAGUE_IDS: readonly LeagueId[] = LEAGUES.filter(
  (l) => l.postseason.kind === 'no-postseason',
).map((l) => l.id);

/** Leagues whose postseason is their section's own playoffs (['city', 'north-county', 'metro']). */
export const SECTION_PLAYOFFS_LEAGUE_IDS: readonly LeagueId[] = LEAGUES.filter(
  (l) => l.postseason.kind === 'section-playoffs',
).map((l) => l.id);

/**
 * The leagues proper, config order: every entry of LEAGUES but a group of independents. Copy that counts
 * leagues counts these, and names the independents separately where it matters ("and the Southern Section’s five
 * independents"): a group of independents is never counted as a league.
 */
export const LEAGUES_PROPER: readonly LeagueConfig[] = LEAGUES.filter((l) => l.independents !== true);

/** The groups of independents, config order (one today: the LA independents). */
export const INDEPENDENT_LEAGUES: readonly LeagueConfig[] = LEAGUES.filter((l) => l.independents === true);

/**
 * Whether this build reads si.com: some league takes a score from it (LeagueConfig.sblive.backfill). Volleyball reads no
 * si.com page, so its pages and footer never name it as a source of scores.
 */
export const READS_SBLIVE: boolean = LEAGUES.some((l) => l.sblive.backfill);

const REGION_BY_ID = new Map<string, RegionConfig>(REGIONS.map((r) => [r.id, r]));

const SECTION_BY_ID = new Map<string, SectionConfig>(SECTIONS.map((s) => [s.id, s]));

const LEAGUE_BY_ID = new Map<string, LeagueConfig>(LEAGUES.map((l) => [l.id, l]));

const DIVISION_BY_ID = new Map<string, DivisionConfig>(ALL_DIVISIONS.map((d) => [d.id, d]));

/** Throws on an unknown id. */
export function getRegion(id: RegionId): RegionConfig {
  const r = REGION_BY_ID.get(id);
  if (!r) throw new ConfigError(`src/catalog/leagues/leagues.ts: unknown region "${id}"`);
  return r;
}

/** A league's region: its section's (never stored). Throws on an unknown league. */
export function regionOf(leagueId: LeagueId): RegionId {
  return sectionOf(leagueId).region;
}

/** The region's sections, config order. */
export function sectionsInRegion(region: RegionId): readonly SectionConfig[] {
  return SECTIONS.filter((s) => s.region === region);
}

/** The region's leagues, config order (LEAGUES lists NorCal first, so each region is one contiguous run). */
export function leaguesInRegion(region: RegionId): readonly LeagueConfig[] {
  return LEAGUES.filter((l) => regionOf(l.id) === region);
}

/** Throws on an unknown id. */
export function getSection(id: SectionId): SectionConfig {
  const s = SECTION_BY_ID.get(id);
  if (!s) throw new ConfigError(`src/catalog/leagues/leagues.ts: unknown section "${id}"`);
  return s;
}

/** The section's outside tournament (SectionConfig.outsideTournament), or null when it has none. */
export function outsideTournamentOf(sectionId: SectionId): OutsideTournamentConfig | null {
  return SECTION_BY_ID.get(sectionId)?.outsideTournament ?? null;
}

export function sectionOf(leagueId: LeagueId): SectionConfig {
  return getSection(getLeague(leagueId).sectionId);
}

/** Throws on an unknown id (a build-time bug). */
export function getLeague(id: LeagueId): LeagueConfig {
  const l = LEAGUE_BY_ID.get(id);
  if (!l) throw new ConfigError(`src/catalog/leagues/leagues.ts: unknown league "${id}"`);
  return l;
}

export function findLeague(id: string): LeagueConfig | undefined {
  return LEAGUE_BY_ID.get(id);
}

export function isLeagueId(id: string): boolean {
  return LEAGUE_BY_ID.has(id);
}

/** Throws on an unknown id. */
export function getDivision(id: DivisionId): DivisionConfig {
  const d = DIVISION_BY_ID.get(id);
  if (!d) throw new ConfigError(`src/catalog/leagues/leagues.ts: unknown division "${id}"`);
  return d;
}

export function findDivision(id: string): DivisionConfig | undefined {
  return DIVISION_BY_ID.get(id);
}

export function leagueOfDivision(id: DivisionId): LeagueConfig {
  return getLeague(getDivision(id).leagueId);
}

export function divisionsOf(leagueId: LeagueId): readonly DivisionConfig[] {
  return getLeague(leagueId).divisions;
}

export function isSingleDivision(leagueId: LeagueId): boolean {
  return getLeague(leagueId).divisions.length === 1;
}

/**
 * Whether the league is a group of independents (LeagueConfig.independents: the Southern Section independents). Every
 * reader that names the group, or counts "leagues", branches on this, never on the id.
 */
export function isIndependentLeague(id: LeagueId): boolean {
  return LEAGUE_BY_ID.get(id)?.independents === true;
}

/** Whether the division belongs to a group of independents (LeagueConfig.independents). */
export function isIndependentDivision(id: DivisionId): boolean {
  const d = DIVISION_BY_ID.get(id);
  return d !== undefined && isIndependentLeague(d.leagueId);
}

/**
 * MaxPreps' league standings page, the deep link on every standings table. The double hyphen in
 * the slug is the league name's " - " joiner; dropping ?leagueid= hard-404s. null for a division
 * MaxPreps has no table for (the San Diego Section's Valley): never '/league/null/'.
 */
export function leagueStandingsUrl(id: DivisionId): string | null {
  const d = getDivision(id);
  if (d.maxprepsLeagueId === null || d.maxprepsSlug === null) return null;
  return `${MAXPREPS_SPORT_WEB}/${SEASON_YEAR}/league/${d.maxprepsSlug}/?leagueid=${d.maxprepsLeagueId}`;
}
