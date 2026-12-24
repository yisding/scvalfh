/**
 * Everything /teams/[slug] says about one team's season, derived once per page. The parts that answer a question of their
 * own are modules of their own: next-card.ts, unbeaten.ts, postseason-line.ts, team-elo.ts, league-copy.ts, and
 * team-schedule.ts (what is played and what comes next). What the page adds around it (last season, the rosters, the
 * other levels, the player stats) is team-page-view.ts. The /teams index is teams-index-view.ts.
 *
 * Every printed score comes from renderScore (the form chips' `0–7`) or describeGame; none of these modules prints
 * `game.home.score`. "Today" is always getToday() (the snapshot's Pacific day), never Date.now(), so a build is
 * reproducible.
 */

import { getGames, getOfficialFixtures } from '../../../store/season/games';
import { getStandingContext, getStandingFor } from '../../../store/season/standings';
import type { StandingContext } from '../../../store/season/standings';
import { getTeamForm } from '../../../store/season/team-form';
import type { FormGame } from '../../../store/season/team-form';
import { getTeams } from '../../../store/season/teams';
import { getToday } from '../../../store/season/snapshot';
import { getLeagueTournament, isPlayoffPictureReady } from '../../../store/season/postseason';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { TeamPostseasonLine } from '../playoffs/team-postseason-line';
import { monthDay } from '../../../core/dates';
import { renderScore } from '../../../domain/games/score';
import { gameHref } from '../../../domain/games/game-id';
import { getDivision, getLeague } from '../../../catalog/leagues/leagues';
import { divisionHeading, standingsLabel } from '../../../catalog/leagues/league-names';
import { pinLabel } from '../../words/pin-label';
import { outcomesFor } from '../../../domain/standings/ladder';
import type { DivisionId } from '../../../model/ids';
import type { Game, OfficialFixture } from '../../../model/game';
import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';
import type { FormEntry } from '../../shared/games/FormStrip';
import { SPORT_AUDIENCE } from '../../../catalog/sports/current';
import { isPlayedBy, isUpcomingFrom, outcomeOf } from './team-schedule';
import { leagueCopy } from './league-copy';
import type { TeamLeagueCopy } from './league-copy';
import { buildNextCard } from './next-card';
import type { NextCard } from './next-card';
import { teamPostseasonLine } from './postseason-line';
import { teamElo } from './team-elo';
import type { TeamEloView } from './team-elo';
import { buildUnbeaten } from './unbeaten';
import type { UnbeatenOpponent } from './unbeaten';

export interface TeamPageView {
  team: Team;
  standing: Standing | undefined;
  league: TeamLeagueCopy;
  division: DivisionId;
  /** null for a single-division league (PCAL, MCAL, EAL): never rendered as a division label. */
  divisionHeading: string | null;
  /** `divisionHeading ?? league short`: what "of N in …" names. */
  scopeLabel: string;
  divisionSize: number;
  /** `Red-Tailed Hawks · MCAL · Mill Valley` | `Pirates · De Anza · SCVAL · San Jose` */
  identityLine: string;
  /** PinControl's accessible name, from src/site/words/pin-label.ts. */
  pinLabel: string;
  /** `/standings/<league>#<division>` */
  standingsHref: string;
  /** `SCVAL standings` (SectionHeader / the link draws the arrow). */
  standingsLabel: string;
  /** The division's official schedule (config); null when the league publishes none (`official.mode` 'none'). */
  officialScheduleUrl: string | null;
  /** false ⇒ every number renders as an em dash, never 0-0-0 (DESIGN §8). */
  hasResults: boolean;
  /** GP counted / scheduled, games left and the points ceiling (src/store/season/standings.ts §5.10). */
  context: StandingContext | undefined;
  /** null for a team with no results (never placed by merit). */
  postseasonLine: TeamPostseasonLine | null;
  /** The status chip is accent only for a sole automatic berth or bye. */
  postseasonAccent: boolean;
  /** Games that count for this team's table (`countsFor !== null`), date order, played and scheduled. */
  leagueLog: Game[];
  /** Every other contest (non-league and postseason), date order — never interleaved with the league log (DESIGN §5.4). */
  nonLeagueLog: Game[];
  /** How many of `nonLeagueLog` are postseason games (crossover, play-in, tournament, CCS). */
  postseasonCount: number;
  /** getTeamForm().leagueGames — what MarginStrip takes. */
  marginEntries: FormGame[];
  /** The most recent game at or before today that has been played — final OR score-pending. */
  last: Game | null;
  /** The next scheduled, live or postponed contest at or after today. */
  next: Game | null;
  /** Official fixtures with no published contest. */
  officialFixtures: OfficialFixture[];
  leaguePlayed: number;
  /**
   * The league's scheduled count for this team (config gamesPerTeam); null for a league with no fixed
   * schedule (the Sunset), where every reader prints the bare count, never "of N".
   */
  leagueScheduled: number | null;
  unbeaten: UnbeatenOpponent[];
  /** Last five league finals, oldest first, each linking to its game page. */
  formEntries: FormEntry[];
  /** Everything the NEXT card prints, derived here so TeamNextGame stays presentational. */
  nextCard: NextCard;
  /** The Elo card under the stat tiles. */
  elo: TeamEloView;
  today: string;
}

/** `of 8 in De Anza` | `of 9 in MCAL` — the words after the place ordinal. */
export function placeScope(divisionSize: number, scopeLabel: string): string {
  return `of ${divisionSize} in ${scopeLabel}`;
}

/**
 * The PLACE tile's sub-line. The tile's own value is the ordinal ('6th', or 'T-6th' with 'tied for
 * 6th' spoken when the team is level on points), so this one completes that sentence: 'of 8 in De
 * Anza'. The tie lives in the value, as it does on the identity card above ('T-7th of 8 in El
 * Camino'), so one page never writes a shared place two ways.
 */
export function placeSub(view: TeamPageView): string {
  return placeScope(view.divisionSize, view.scopeLabel);
}

/**
 * `<mascot> girls varsity field hockey · <division heading> · <league short> · <city>`; single-division
 * leagues drop the heading. The sport is named here, under the h1 (the school's name alone), because
 * nothing else in the page's opening text said which sport this school page is about.
 */
export function identityLine(team: Pick<Team, 'mascot' | 'city' | 'division'>, leagueShort: string): string {
  const heading = divisionHeading(team.division);
  return [`${team.mascot} ${SPORT_AUDIENCE}`, heading, leagueShort, team.city]
    .filter((p): p is string => !!p)
    .join(' · ');
}

function byDate(a: Game, b: Game): number {
  return a.dateLocal.localeCompare(b.dateLocal);
}

/** The chip label's score, from this team's side: '0–7'. */
function scorePair(game: Game, teamId: string): string | undefined {
  const score = renderScore(game);
  if (score.kind !== 'final') return undefined;
  return game.home.teamId === teamId ? `${score.home}–${score.away}` : `${score.away}–${score.home}`;
}

export function buildTeamPageView(slug: string): TeamPageView | undefined {
  const team = getTeamBySlug(slug);
  if (!team) return undefined;

  const today = getToday();
  const leagueConfig = getLeague(team.league);
  const league = leagueCopy(
    team.league,
    today,
    leagueConfig.postseason.kind === 'league-tournament' ? getLeagueTournament(leagueConfig.id).status : undefined,
  );
  const division = getDivision(team.division);
  const heading = divisionHeading(team.division);
  const all = getGames({ teamId: team.slug }).sort(byDate);
  const leagueLog = all.filter((g) => g.countsFor !== null);
  const nonLeagueLog = all.filter((g) => g.countsFor === null);
  const standing = getStandingFor(team.slug);
  const form = getTeamForm(team.slug);
  const hasResults = standing?.hasReportedResults ?? false;

  const finals = all.filter((g) => g.status === 'final' && g.dateKey <= today);
  const leagueFinals = finals.filter((g) => g.countsFor !== null);
  // LAST is the most recent thing that HAPPENED, which includes a game played and not yet scored:
  // that row renders SCORE NOT REPORTED with two en dashes, never 0-0 (DESIGN §5.2, §8). NEXT is
  // the next thing that has NOT happened, so a score-pending game never poses as an upcoming one.
  const played = all.filter(isPlayedBy(today));
  const upcoming = all.filter(isUpcomingFrom(today));
  const officialFixtures = getOfficialFixtures({ slug: team.slug });
  const next = upcoming.length > 0 ? upcoming[0] : null;

  const formEntries: FormEntry[] = leagueFinals.slice(-5).map((game) => {
    const theirs = game.home.teamId === team.id ? game.away : game.home;
    const outcome = outcomeOf(game, team.id);
    return {
      // A final always has an outcome; the fallback keeps the type honest rather than asserting.
      outcome: outcome ?? 'T',
      href: gameHref(game),
      opponent: theirs.slug ? (getTeamBySlug(theirs.slug)?.shortName ?? theirs.name) : theirs.name,
      score: scorePair(game, team.id),
      date: monthDay(game.dateLocal),
    };
  });

  const context = getStandingContext(team.division).get(team.id);
  // No rung before the league's picture opens (src/store/season/postseason.ts isPlayoffPictureReady), so no accent either.
  const outcomes = hasResults && standing && isPlayoffPictureReady(team.league) ? outcomesFor(standing) : [];
  const scopeLabel = heading ?? league.shortName;

  return {
    team,
    standing,
    league,
    division: team.division,
    divisionHeading: heading,
    scopeLabel,
    divisionSize: getTeams(team.division).length,
    identityLine: identityLine(team, league.shortName),
    pinLabel: pinLabel({
      name: team.name,
      shortName: team.shortName,
      divisionHeading: heading,
      leagueShort: league.shortName,
    }),
    standingsHref: `/standings/${league.id}#${team.division}`,
    standingsLabel: standingsLabel(league.id),
    officialScheduleUrl: division.official.mode === 'none' ? null : division.official.scheduleUrl,
    hasResults,
    context,
    postseasonLine: teamPostseasonLine(team, all, today),
    postseasonAccent: outcomes.length === 1 && (outcomes[0] === 'aq' || outcomes[0] === 'bye'),
    leagueLog,
    nonLeagueLog,
    postseasonCount: nonLeagueLog.filter((g) => g.postseason !== null).length,
    marginEntries: form?.leagueGames ?? [],
    last: played.length > 0 ? played[played.length - 1] : null,
    next,
    officialFixtures,
    leaguePlayed: leagueFinals.length,
    leagueScheduled: context?.scheduled ?? division.gamesPerTeam,
    unbeaten: buildUnbeaten(team, leagueLog, today),
    formEntries,
    nextCard: buildNextCard(team, next, officialFixtures, today, league),
    elo: teamElo(team),
    today,
  };
}
