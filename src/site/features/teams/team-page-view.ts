/**
 * What /teams/[slug] shows around the team's season (team-view.ts): the one schedule and the division's table, last
 * season's row, the rosters, the JV and freshman games, the player stats, and the page's own words (its metadata, the
 * postseason section's heading).
 */

import type { Metadata } from 'next';

import { getHistoryFor, getHistoryStandings } from '../../../store/history/history';
import { historyPlaceShared } from '../../../domain/history/history-rows';
import type { HistoryRow } from '../../../domain/history/history-schema';
import { getLeague, isSingleDivision, leagueOfDivision } from '../../../catalog/leagues/leagues';
import type { DivisionId, LeagueId } from '../../../model/ids';
import type { Game } from '../../../model/game';
import { teamJvStanding } from '../levels/jv-standings-view';
import { buildTeamJvView } from '../levels/jv-view';
import type { TeamJvView } from '../levels/jv-view';
import { buildTeamFreshmanView } from '../levels/freshman-view';
import { buildPlayerStatsView } from './player-stats-view';
import type { PlayerStatsView } from './player-stats-view';
import { buildRosterView } from './roster-view';
import type { RosterView } from './roster-view';
import { missingResults } from './team-headlines';
import { buildTeamPageView } from './team-view';
import type { TeamPageView } from './team-view';
import { SPORT, SPORT_AUDIENCE } from '../../../catalog/sports/current';
import { plural } from '../../../core/words';
import { byDateThenId } from '../../../domain/games/game-order';
import { recordString } from '../../../domain/games/record-words';
import { orderValueShort, ordersByRecord } from '../../../domain/standings/order';
import { getLastLeagueResultDate } from '../../../store/season/games';
import { isPlayoffPictureReady } from '../../../store/season/postseason';
import { getStandings } from '../../../store/season/standings';
import { getTeams } from '../../../store/season/teams';
import { OG_BASE } from '../../metadata/site';
import { gameKind } from '../../shared/games/game-kind';
import { SCORE_UNIT } from '../../words/score-words';
import type { TeamLevelView } from '../levels/level-list-view';
import { buildTeamFreshmanRosterView, buildTeamJvRosterView } from '../levels/level-roster-view';
import type { LevelRosterView } from '../levels/level-roster-view';
import { buildOverviewDivision } from '../standings/overview-view';

/**
 * `player stats, roster, ` for the description, naming only what this page shows: stats when the
 * coach has entered some, the roster when it lists players. Empty for a team that has neither
 * (a coach who published nothing, or a team no update has covered yet), so its description does not
 * promise what the page lacks.
 */
function rosterExtras(stats: PlayerStatsView | null, roster: RosterView | null): string {
  const parts: string[] = [];
  if (stats && (stats.scoring || stats.more || stats.goalies.length > 0)) parts.push('player stats');
  if (roster && roster.rows.length > 0) parts.push('roster');
  return parts.map((p) => `${p}, `).join('');
}

/**
 * `CCS picture` (SCVAL, BVAL, PCAL) | `MCAL tournament picture` | `Super Regional picture` (EAL) |
 * `San Diego Section playoffs picture` (City, North County, Metro) | `Postseason` (the Sunset and the LA
 * independents, whose postseason is the Tournament of Champions: no table place leads into it, so there is no
 * picture to draw), by `postseason.kind`.
 */
export function postseasonKicker(view: TeamPageView): string {
  const { postseasonKind, postseasonName, shortName } = view.league;
  switch (postseasonKind) {
    case 'ccs-ladder':
      return 'CCS picture';
    case 'league-tournament':
      return `${shortName} tournament picture`;
    case 'unbracketed-tournament':
    case 'section-playoffs':
      return `${postseasonName} picture`;
    case 'no-postseason':
      return 'Postseason';
  }
}

/**
 * The meta description's last words: the kicker, except for the Sunset and the LA independents, whose postseason is the
 * Tournament of Champions.
 */
function postseasonDescription(view: TeamPageView): string {
  return view.league.postseasonKind === 'no-postseason' ? 'the Tournament of Champions' : postseasonKicker(view);
}

/**
 * Where last season's row sat: the division heading (`El Camino`), prefixed by that division's
 * league when this team plays in another league now, so no page reads as if "El Camino" were a
 * division of its own league.
 */
function lastSeasonScope(history: { leagueId: LeagueId; label: string }, league: LeagueId): string {
  // The archive's own label: the division can be one the league no longer has (BVAL boys basketball's Santa Teresa
  // North), which src/catalog/leagues/leagues.ts does not know.
  const owner = getLeague(history.leagueId);
  if (isSingleDivision(owner.id)) return owner.shortName;
  return owner.id === league ? history.label : `${owner.shortName} ${history.label}`;
}

export interface TeamPageParts {
  /** ONE schedule: every game of the team's, oldest first. */
  schedule: Game[];
  /** The division's table, as /standings and the Scores rail draw it. */
  table: ReturnType<typeof buildOverviewDivision>;
  /** Where the Next card's bracket link goes when the next game is a postseason one; else null. */
  bracketHref: string | null;
  /** Last season's varsity row, or undefined for a team whose league has no standings of that season. */
  history: { division: DivisionId; row: HistoryRow } | undefined;
  /** The size of that division as it was then. */
  historySize: number;
  /** Where that row sat (`lastSeasonScope`): '' with no row. */
  historyScope: string;
  /** Whether another team shared that place. */
  historyTied: boolean;
  /** The team's si.com games page. */
  sblive: string | undefined;
  roster: RosterView | null;
  /** The roster's players, 0 for an errored roster. */
  rosterCount: number;
  /** The school's JV games, listed apart from every varsity count. */
  jv: TeamJvView | null;
  /**
   * Its JV place, when its division's JV table is shown (src/domain/levels/jv-standings.ts), and that table's anchor.
   */
  jvStanding: { line: string | null; href: string } | null;
  /** The school's JV roster, or null when no source lists its JV players (the section is left out). */
  jvRoster: LevelRosterView | null;
  /**
   * The school's freshman games, or null in a build without the level or with none listed (the section is left out).
   */
  freshman: TeamLevelView | null;
  /** Its freshman roster, less the varsity and JV players above it; null where no source lists its freshman players. */
  freshmanRoster: LevelRosterView | null;
  playerStats: PlayerStatsView | null;
}

/**
 * The parts are read in the page's own order: a file's first use loads it, and what a page loads is what its render
 * needs.
 */
export function buildTeamPageParts(view: TeamPageView): TeamPageParts {
  const { team, leagueLog, nonLeagueLog } = view;
  // Last season's row from the league's own standings, and the size of that division as it was then: the alignment can
  // change between seasons.
  const history = getHistoryFor(team.slug).find((entry) => entry.level === 'varsity');
  const historyRows = history ? getHistoryStandings(history.division) : [];
  // A place the league's table gives two teams (the WBAL's): the line says "tied for".
  const historyTied = history ? historyPlaceShared(historyRows, history.row) : false;
  // Roster and player stats exist for every registry team; an empty or pending team gets a stated empty state.
  const roster = buildRosterView(team.slug);
  const jv = buildTeamJvView(team.slug);
  const jvStanding = teamJvStanding(team.slug);
  const jvRoster = buildTeamJvRosterView(team.slug);
  const freshman = buildTeamFreshmanView(team.slug);
  const freshmanRoster = buildTeamFreshmanRosterView(team.slug);
  const playerStats = buildPlayerStatsView(team.slug, [...leagueLog, ...nonLeagueLog]);
  const next = view.nextCard.kind === 'game' ? view.nextCard.game : null;

  return {
    schedule: [...leagueLog, ...nonLeagueLog].sort(byDateThenId),
    table: buildOverviewDivision({
      division: team.division,
      standings: getStandings(team.division),
      teams: getTeams(),
      throughDate: getLastLeagueResultDate({ division: team.division }),
      pictureReady: isPlayoffPictureReady(team.league),
    }),
    bracketHref: next && gameKind(next) === 'postseason' ? (view.postseasonLine?.href ?? null) : null,
    history,
    historySize: historyRows.length,
    historyScope: history ? lastSeasonScope(history, team.league) : '',
    historyTied,
    sblive: team.external.sbliveGamesUrl,
    roster,
    rosterCount: roster && roster.status !== 'error' ? roster.rows.length : 0,
    jv,
    jvStanding,
    jvRoster,
    freshman,
    freshmanRoster,
    playerStats,
  };
}

/** '4-1-0 in De Anza (13 pts)', by what the league's table is ordered on, or that it has no league result yet. */
function recordInTable(view: TeamPageView): string {
  const { team, standing, hasResults, scopeLabel } = view;
  if (!hasResults || !standing) return `${scopeLabel} — ${missingResults(view).toLowerCase()}`;
  const { rules } = leagueOfDivision(team.division);
  const ordered = ordersByRecord(rules) ? orderValueShort(rules, standing.computed) : plural(standing.computed.pts, 'pt', 'pts');
  return `${recordString(standing.computed)} in ${scopeLabel} (${ordered})`;
}

export function teamMetadata(slug: string): Metadata {
  const view = buildTeamPageView(slug);
  if (!view) return { title: 'Team not found' };
  const { team } = view;
  const record = recordInTable(view);
  const extras = rosterExtras(
    buildPlayerStatsView(team.slug, [...view.leagueLog, ...view.nonLeagueLog]),
    buildRosterView(team.slug),
  );
  return {
    // With the mascot, as the school's teams are known and searched ("Fremont Firebirds"): the bare
    // name is ambiguous for a school named for its city (Fremont, Christopher, Prospect).
    title: `${team.name} ${team.mascot} ${SPORT.noun}`,
    description: `${team.name} ${team.mascot} ${SPORT_AUDIENCE} (${view.league.shortName}), unofficial: ${record}. Schedule, results, ${extras}${SCORE_UNIT} margins and ${postseasonDescription(view)}.`,
    alternates: { canonical: `/teams/${team.slug}` },
    openGraph: {
      ...OG_BASE,
      title: `${team.name} — ${record}`,
      description: `Scores, schedule and standings for ${team.name} ${SPORT_AUDIENCE}.`,
      url: `/teams/${team.slug}`,
    },
  };
}
