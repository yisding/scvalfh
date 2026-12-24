/**
 * The freshman level's lists: a team page's "Freshman games" section, a day page's freshman block, each league's part
 * of the /freshman hub, its team index and its calendar at /freshman/<league>. They are the shared lists
 * (level-list-view.ts) over the freshman level; a school or a league with no freshman game is left out, never shown empty.
 *
 * SERVER-ONLY: reads src/store/levels/freshman, which imports the sport's freshman.json where there is one.
 */

import { getTeamBySlug, teamsInLeague } from '../../../catalog/teams/teams';
import type { LeagueId, TeamSlug } from '../../../model/ids';
import { getFreshmanGames, getFreshmanGamesForTeam, getFreshmanTeam, hasFreshmanLevel } from '../../../store/levels/freshman';
import { FRESHMAN } from './freshman';
import {
  buildLevelCalendar,
  buildLevelDay,
  buildLevelHub,
  teamCard,
  teamList,
  type LevelCalendarView,
  type LevelDayView,
  type LevelHubView,
  type TeamCard,
  type TeamLevelView,
} from './level-list-view';
import { hasSideInLeague } from './list-steps';

/**
 * A team page's "Freshman games" section, or null: in a build without the level, and for a school with no listed
 * freshman game (most schools field no freshman team, so the section is left out rather than shown empty).
 */
export function buildTeamFreshmanView(slug: TeamSlug): TeamLevelView | null {
  const team = getTeamBySlug(slug);
  const entry = getFreshmanTeam(slug);
  if (!team || !entry) return null;
  const games = getFreshmanGamesForTeam(slug);
  if (games.length === 0) return null;
  return { teamName: team.name, ...teamList(FRESHMAN, games, team.id), maxprepsUrl: entry.maxprepsScheduleUrl };
}

/** One day's freshman games; with `league`, only those with a side in that league. */
export function buildDayFreshmanView(dateKey: string, league?: LeagueId): LevelDayView {
  return buildLevelDay(FRESHMAN, dateKey, { league });
}

/** One league's part of the /freshman hub: its latest freshman results and its next freshman games. */
export function buildLeagueFreshmanHubView(league: LeagueId): LevelHubView {
  return buildLevelHub(FRESHMAN, league);
}

/** `/freshman/<league>`: the league's whole freshman season, by date. */
export function buildLeagueFreshmanScheduleView(league: LeagueId): LevelCalendarView {
  return buildLevelCalendar(FRESHMAN, league);
}

/** The league's schools with a listed freshman game, each with its record, next game and team page section. */
export function buildLeagueFreshmanTeams(league: LeagueId): TeamCard[] {
  return teamsInLeague(league).flatMap((team) => {
    const view = buildTeamFreshmanView(team.slug);
    return view ? [teamCard(FRESHMAN, team, view)] : [];
  });
}

/** The leagues with at least one listed freshman game, in league order: the hub's sections. */
export function freshmanLeagues(leagues: readonly LeagueId[]): LeagueId[] {
  if (!hasFreshmanLevel()) return [];
  const games = getFreshmanGames();
  return leagues.filter((league) => games.some((g) => hasSideInLeague(g, league)));
}
