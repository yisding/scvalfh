/**
 * Upgrade "league added". A file written before a configured league existed (the four-league file before the EAL, the
 * NorCal file before the Sunset and the San Diego leagues) gains that league's section, season entry, teams, empty
 * standings rows and a `degraded` health row; every other league's rows stay byte for byte. Keyed on the league list. A
 * region is never stored (it is derived from each section's config), so there is no field to fill for one.
 */

import { CCS } from '../../../catalog/leagues/config/sections';
import { LEAGUES, LEAGUE_IDS } from '../../../catalog/leagues/leagues';
import { TEAMS, teamsInLeague } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';
import type { LeagueHealth } from '../../../model/run-report';
import type { Snapshot } from '../../../model/snapshot';
import type { Standing } from '../../../model/standings';
import { buildCrossCheck } from '../../standings/cross-check';
import { computeStandings } from '../../standings/engine';
import { countsOf } from '../counts';
import { buildSeason } from '../season-build';
import { isObject, upgradeSide } from './shape';

/**
 * The health reason of a league a snapshot predates: 'No Sunset data in this snapshot yet: it was written
 * before Sunset was added.' A group of independents (the LA independents, DESIGN §24.9) is named
 * in full, since its short name ('LA') alone names a place.
 */
function addedLeagueReason(league: (typeof LEAGUES)[number]): string {
  if (league.independents) {
    return `No data for the ${league.name} in this snapshot yet: it was written before they were added.`;
  }
  return `No ${league.shortName} data in this snapshot yet: it was written before ${league.shortName} was added.`;
}

/**
 * A v2 object whose `season.leagues` ids are a proper, in-order subsequence of LEAGUE_IDS: a file
 * written before one or more configured leagues existed.
 */
export function lacksConfiguredLeagues(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2) return false;
  const season = raw.season;
  if (!isObject(season) || !Array.isArray(season.leagues)) return false;
  const ids = season.leagues.map((l) => (isObject(l) ? l.id : undefined));
  if (ids.length >= LEAGUE_IDS.length) return false;
  let at = 0;
  for (const id of ids) {
    if (typeof id !== 'string') return false;
    const next = LEAGUE_IDS.indexOf(id, at);
    if (next < 0) return false;
    at = next + 1;
  }
  return true;
}

/**
 * `present` (a subset of `all`, in `all`'s order) with the missing entries of `all` inserted where config puts them.
 */
function mergeInConfigOrder<T extends { id: string }>(present: readonly T[], all: readonly T[]): T[] {
  const have = new Map(present.map((x) => [x.id, x]));
  return all.map((x) => have.get(x.id) ?? x);
}

/**
 * Adds the configured leagues a v2 file predates (D15). In order: (1) every game side in `games` and
 * `playoffs.games` re-resolved by teamId (a now-registry opponent gains its slug and name; teamId,
 * leagueDivision, countsFor and postseason are untouched, since a pre-league file holds no game
 * between two members of a new league: the NorCal snapshot's games all have a NorCal side, and a
 * NorCal–San Diego game is in no table); (2) `teams` = the registry; (3) the missing season sections
 * and leagues from `buildSeason`, inserted where config puts them; (4) the missing divisions' standings
 * rows (no results) and their cross-check rows; (5) one `degraded` health row per missing league;
 * (6) `counts` recomputed. Throws on input that `lacksConfiguredLeagues` rejects.
 */
export function addConfiguredLeagues(raw: unknown): unknown {
  if (!lacksConfiguredLeagues(raw)) throw new Error('src/domain/snapshot/migrations/configured-leagues.ts: not a v2 snapshot that lacks a configured league');
  const v2 = raw as unknown as Snapshot;
  const presentIds = new Set(v2.season.leagues.map((l) => l.id));
  const missing = LEAGUES.filter((l) => !presentIds.has(l.id));
  const missingDivisions = new Set<string>(missing.flatMap((l) => l.divisions.map((d) => d.id)));

  // 1. game sides
  const upgradeSides = (g: Game): Game => ({ ...g, home: upgradeSide(g.home), away: upgradeSide(g.away) });
  const games = v2.games.map(upgradeSides);
  // The CCS berth table is the section config's copy, keyed by league: a league added to the config adds its key
  // (the PAL and the SCCAL to both winter builds, 2026-11-21), so the copy is taken afresh.
  // A build with no CCS block (the VAL) writes none.
  const playoffs: Snapshot['playoffs'] = v2.playoffs === null || CCS === null ? null : {
    ...v2.playoffs,
    format: { ...v2.playoffs.format, autoQualifiers: { ...CCS.autoQualifiers } },
    games: v2.playoffs.games.map(upgradeSides),
  };

  // 3. season: sections and leagues from config, existing entries kept as written
  const built = buildSeason(games);
  const season: Snapshot['season'] = {
    ...v2.season,
    sections: mergeInConfigOrder(v2.season.sections, built.sections),
    leagues: mergeInConfigOrder(v2.season.leagues, built.leagues),
  };

  // 4. standings rows (and their cross-check rows) for the missing divisions, in config order
  const added = computeStandings(games, { reported: new Map() }).filter((r) => missingDivisions.has(r.division));
  const standings: Standing[] = [];
  for (const league of LEAGUES) {
    const divisions = new Set<string>(league.divisions.map((d) => d.id));
    const source = presentIds.has(league.id) ? v2.standings : added;
    standings.push(...source.filter((r) => divisions.has(r.division)));
  }
  const crossCheck = [...v2.crossCheck, ...buildCrossCheck(added)];

  // 5. one degraded health row per missing league, in config order
  const leagueHealth: LeagueHealth[] = LEAGUES.flatMap((league): LeagueHealth[] => {
    if (presentIds.has(league.id)) return v2.leagueHealth.filter((h) => h.leagueId === league.id);
    return [{
      leagueId: league.id,
      state: 'degraded',
      lastFreshAt: null,
      reasons: [addedLeagueReason(league)],
      divisions: league.divisions.map((d) => ({
        divisionId: d.id,
        meta: 'skipped',
        reportedTable: 'skipped',
        reportedRows: null,
        classification: league.rules.classification,
        official: null,
        countedFinals: 0,
        previousCountedFinals: null,
        backfilled: 0,
      })),
      teamFeeds: { total: teamsInLeague(league.id).length, ok: 0, carried: 0, failed: 0 },
    }];
  });

  const out: Snapshot = {
    ...v2,
    season,
    // 2. the registry
    teams: TEAMS.map((t) => ({ ...t })),
    games,
    standings,
    playoffs,
    leagueHealth,
    crossCheck,
    // 6. counts
    counts: countsOf(games, standings),
  };
  return out;
}
