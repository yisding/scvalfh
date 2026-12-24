/**
 * The Season record written into every snapshot. Server-only: it reads the league
 * config and the registry, so it is NOT part of src/catalog/sports/current-season.ts, which stays a dependency-free
 * constants leaf that client modules reach through src/core/dates.
 */

import { SECTIONS } from '../../catalog/leagues/config/sections';
import { LEAGUES } from '../../catalog/leagues/leagues';
import {
  ALL_SEASON_ID, GENDER_SPORT, SEASON_LABEL, SEASON_YEAR, SPORT_SEASON_ID, TEAM_LEVEL,
} from '../../catalog/sports/current-season';
import { teamOfSide } from '../../catalog/teams/teams';
import type { Game, GameSide } from '../../model/game';
import type { LeagueId } from '../../model/ids';
import type { Season, SeasonLeague, SeasonWindow } from '../../model/season';

/** The registry league of one side, by MaxPreps GUID first, then by slug; null for a non-member. */
function leagueOfSide(side: GameSide): LeagueId | null {
  return teamOfSide(side)?.league ?? null;
}

const maxOf = (dates: readonly string[]): string | null =>
  dates.length === 0 ? null : dates.reduce((a, b) => (b > a ? b : a));
const minOf = (dates: readonly string[]): string | null =>
  dates.length === 0 ? null : dates.reduce((a, b) => (b < a ? b : a));

/** The games that have a day. MaxPreps stores a row whose date is not set at a stand-in one, Jan 1, 1900. */
const dated = (games: readonly Game[]): Game[] => games.filter((g) => !g.isDateTba);

/** The season window, computed from the games that have a day and never hardcoded. */
export function seasonWindowOf(games: readonly Game[]): SeasonWindow {
  const withDay = dated(games);
  const dates = withDay.map((g) => g.dateLocal).sort();
  const leagueDates = withDay.filter((g) => g.isLeague).map((g) => g.dateLocal).sort();
  return {
    firstGame: dates[0] ?? null,
    lastGame: dates[dates.length - 1] ?? null,
    lastLeagueGame: leagueDates[leagueDates.length - 1] ?? null,
  };
}

/**
 * One league's window: over games with at least one registry side in the league AND
 * `postseason === null` (crossover, play-in, MCAL tournament, EAL Super Regional, San Diego Section playoff
 * and CCS games never extend it) that has a day.
 * `lastLeagueGame` = max dateLocal where `countsFor` is one of the league's divisions, any status.
 */
export function leagueWindowOf(games: readonly Game[], leagueId: LeagueId): SeasonWindow {
  const league = LEAGUES.find((l) => l.id === leagueId);
  const divisions = new Set<string>(league ? league.divisions.map((d) => d.id) : []);
  const inScope = dated(games).filter(
    (g) => g.postseason === null
      && (leagueOfSide(g.home) === leagueId || leagueOfSide(g.away) === leagueId),
  );
  const dates = inScope.map((g) => g.dateLocal);
  // Same key order as seasonWindowOf.
  return {
    firstGame: minOf(dates),
    lastGame: maxOf(dates),
    lastLeagueGame: maxOf(
      inScope.filter((g) => g.countsFor !== null && divisions.has(g.countsFor)).map((g) => g.dateLocal),
    ),
  };
}

/** The season's window over every game (seasonWindowOf), and each league's over its non-postseason games. */
export function buildSeason(games: readonly Game[]): Season {
  const leagues: SeasonLeague[] = LEAGUES.map((l) => ({
    id: l.id,
    sectionId: l.sectionId,
    name: l.name,
    shortName: l.shortName,
    divisions: l.divisions.map((d) => ({
      id: d.id,
      label: d.label,
      // null for a division MaxPreps has no table for (the San Diego Section's Valley), as in config.
      maxprepsLeagueId: d.maxprepsLeagueId,
    })),
    postseasonKind: l.postseason.kind,
    window: leagueWindowOf(games, l.id),
  }));
  return {
    year: SEASON_YEAR,
    label: SEASON_LABEL,
    sportSeasonId: SPORT_SEASON_ID,
    allSeasonId: ALL_SEASON_ID,
    genderSport: GENDER_SPORT,
    teamLevel: TEAM_LEVEL,
    sections: SECTIONS.map((s) => ({
      id: s.id,
      name: s.name,
      maxprepsSectionId: s.maxprepsSectionId,
      holdsChampionship: s.holdsChampionship,
    })),
    leagues,
    window: seasonWindowOf(games),
  };
}
