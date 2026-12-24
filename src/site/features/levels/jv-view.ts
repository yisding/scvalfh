/**
 * The JV's lists: a team page's "JV games" section, a day page's JV block, each league's part of the /jv hub, its team
 * index and its calendar at /jv/<league>. They are the shared lists (level-list-view.ts) over the JV; the team section
 * adds what only the JV has, a slot another school's team plays and a section that says why it is empty.
 *
 * SERVER-ONLY: reads src/store/levels/jv, which imports the sport's jv.json.
 */

import { HAS_MAXPREPS } from '../../../catalog/sports/current';
import { getTeamBySlug, teamsInLeague } from '../../../catalog/teams/teams';
import { jvSlotTeamFor } from '../../../domain/levels/jv-teams';
import type { LeagueId, RegionId, TeamSlug } from '../../../model/ids';
import { getJvGamesForOutsideTeam, getJvGamesForTeam, getJvTeam } from '../../../store/levels/jv';
import type { Perspective } from '../../shared/games/describe-game';
import { SECOND_LEVEL } from '../../words/level-words';
import { JV } from './jv';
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

/** Where a build's second-level games come from, first in a sentence: MaxPreps, or the league's own page (the VAL). */
const JV_SOURCE = HAS_MAXPREPS ? 'MaxPreps' : 'The league’s page';
/** The same, mid-sentence. */
const JV_SOURCE_LOWER = HAS_MAXPREPS ? 'MaxPreps' : 'the league’s page';

export interface TeamJvView extends TeamLevelView {
  /**
   * The team whose games these are, when it is not this school: York on Santa Catalina's page, since PCAL pairs the
   * two in one schedule slot (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS). `note` says so.
   */
  slot: { name: string; note: string } | null;
  /** Whose side the rows read from: the school, or its slot team by MaxPreps id. */
  perspective: Perspective;
  /** The MaxPreps source's status for this school in the latest run. */
  status: 'ok' | 'carried-forward' | 'error' | 'pending';
  sbliveUrl: string | null;
  /** What an empty section says. */
  emptyHeading: string;
  emptyBody: string;
}

/**
 * A team page's JV section; null only for a slug that is not a registry team. A school that fields no JV team of its
 * own but whose league slot another team plays at JV level (Santa Catalina, whose PCAL JV games are York's) lists that
 * team's games, read from its side, with a sentence saying whose they are: PCAL's schedule names the slot "CAT/YOR",
 * so the school's page is where its JV fixtures are.
 */
export function buildTeamJvView(slug: TeamSlug): TeamJvView | null {
  const team = getTeamBySlug(slug);
  const entry = getJvTeam(slug);
  if (!team || !entry) return null;
  const status = entry.maxpreps.status === 'unavailable' ? 'ok' : entry.maxpreps.status;
  const slot = jvSlotTeamFor(slug);
  if (slot) {
    return {
      teamName: team.name,
      slot: {
        name: slot.name,
        note: `${slot.source} These are ${slot.name}’s ${SECOND_LEVEL.short} games, each result from ${slot.name}’s side.`,
      },
      perspective: { teamId: slot.maxprepsTeamId },
      ...teamList(JV, getJvGamesForOutsideTeam(slot.maxprepsTeamId), slot.maxprepsTeamId),
      status,
      maxprepsUrl: slot.maxprepsJvScheduleUrl,
      sbliveUrl: slot.sbliveJvGamesUrl,
      emptyHeading: `${team.name} fields no ${SECOND_LEVEL.short} team, and no ${slot.name} ${SECOND_LEVEL.short} game is listed yet.`,
      emptyBody: slot.source,
    };
  }
  return {
    teamName: team.name,
    slot: null,
    perspective: slug,
    ...teamList(JV, getJvGamesForTeam(slug), team.id),
    status,
    maxprepsUrl: entry.maxprepsScheduleUrl,
    sbliveUrl: entry.sbliveUrl,
    ...emptyWords(team.name, status),
  };
}

/** Why a school's own JV list is empty: the read failed, has not run, or the source lists nothing. */
function emptyWords(teamName: string, status: TeamJvView['status']): Pick<TeamJvView, 'emptyHeading' | 'emptyBody'> {
  const jv = SECOND_LEVEL.short;
  switch (status) {
    case 'error':
      return {
        emptyHeading: `${teamName}’s ${jv} games could not be read.`,
        emptyBody: `The last update could not reach ${JV_SOURCE_LOWER} for them and had nothing earlier to fall back on.`,
      };
    case 'pending':
      return {
        emptyHeading: `${teamName}’s ${jv} games have not been read yet.`,
        emptyBody: `No update has covered this team’s ${jv} schedule yet.`,
      };
    default:
      return {
        emptyHeading: `${JV_SOURCE} lists no ${jv} games for ${teamName}.`,
        emptyBody: `The school may not field a ${jv} team this season, or no ${jv} schedule has been entered.`,
      };
  }
}

/** One day's JV games, of one region or one league (`buildLevelDay`). */
export function buildDayJvView(dateKey: string, region?: RegionId, league?: LeagueId): LevelDayView {
  return buildLevelDay(JV, dateKey, { region, league });
}

/** One league's part of the /jv hub: its latest JV results and its next JV games. */
export function buildLeagueJvHubView(league: LeagueId): LevelHubView {
  return buildLevelHub(JV, league);
}

/** `/jv/<league>`: the league's whole JV season, by date. */
export function buildLeagueJvScheduleView(league: LeagueId): LevelCalendarView {
  return buildLevelCalendar(JV, league);
}

/** Every school of a league with its JV team's record, next game and page: the /jv hub's team index. */
export function buildLeagueJvTeams(league: LeagueId): TeamCard[] {
  return teamsInLeague(league).map((team) => {
    const view = buildTeamJvView(team.slug);
    return teamCard(JV, team, view, view?.slot?.name);
  });
}
