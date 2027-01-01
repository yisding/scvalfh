/** The one-line headlines of a team's shared link: the place and the games its OG card prints (team-og-card.tsx). */
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { gameWhen } from '../../words/game-when';
import { getLastLeagueResultDate } from '../../../store/season/games';
import { shortDate } from '../../../core/dates';
import { ordinal } from '../../../core/words';
import { getLeague } from '../../../catalog/leagues/leagues';
import type { Game, OfficialFixture } from '../../../model/game';
import type { Team } from '../../../model/team';
import { describeGame } from '../../shared/games/describe-game';

import { fixtureOpponent } from './team-schedule';
import { placeSub, type TeamPageView } from './team-view';

/**
 * What a team's page and its shared link say of a team with no league results: it plays for weeks before its league
 * does, and both list those games, so "no results" is true only of a team with none of any kind.
 */
export function missingResults({ standing }: Pick<TeamPageView, 'standing'>): string {
  return standing && standing.overall.gp > 0 ? 'No league results yet' : 'No results reported yet';
}

/**
 * `<place> of <N> in <division heading or league short>`; a shared place is a real tiebreak outcome, so it says so. A
 * team with no league results is never placed.
 */
export function placeHeadline(view: TeamPageView): string {
  const { standing, hasResults } = view;
  if (!standing || !hasResults) return missingResults(view);
  return `${ordinal(standing.computed.place)} ${placeSub(view)}${standing.tiebreak.shared ? ' (tied)' : ''}`;
}

/**
 * The day of the last result a team's card counts: its own last final, or its division's last league result where that is
 * later, since the place in the table moves with the others' games. Null before either.
 */
export function resultsThrough(view: TeamPageView): string | null {
  const own = [...view.leagueLog, ...view.nonLeagueLog].filter((g) => g.status === 'final' && g.dateKey <= view.today).map((g) => g.dateKey);
  const division = getLastLeagueResultDate({ division: view.team.division });
  return [...own, ...(division ? [division] : [])].sort().at(-1) ?? null;
}

/**
 * One line describing a game from this team's side: `L 0–7 vs Saint Francis`, or
 * `at Los Altos · Tue Sep 29, 4:00 PM PT` when it has not been played.
 *
 * Every glyph comes from describeGame, so the never-0-0 rule holds here too: an unreported game
 * prints its written status and two en dashes, never a zero (DESIGN §5.2, §5.3).
 */
export function gameHeadline(game: Game, team: Team): string {
  const display = describeGame(game, team.slug);
  const mineIsHome = game.home.slug === team.slug;
  const mine = mineIsHome ? display.home : display.away;
  const theirs = mineIsHome ? display.away : display.home;
  const opponentTeam = theirs.slug ? getTeamBySlug(theirs.slug) : undefined;
  const opponent = opponentTeam ? opponentTeam.shortName : theirs.name;
  const where = `${display.versus ?? 'vs'} ${opponent}`;
  if (display.kind === 'final') {
    const letter = display.perspectiveOutcome ?? 'T';
    const tag = display.deciderTag ? ` ${display.deciderTag}` : '';
    return `${letter} ${mine.glyph}–${theirs.glyph} ${where}${tag}`;
  }
  if (display.kind === 'scheduled') {
    return `${where} · ${gameWhen(game)}`;
  }
  return `${display.statusLabel} · ${where}`;
}

/**
 * The same one-line shape as `gameHeadline`, for a fixture that exists only in the league's
 * official schedule. It is labelled as such — `(BVAL schedule)` — because there is no contest, no
 * start time and no game page, so it must never read like a scheduled game we have details for.
 */
export function officialFixtureHeadline(fixture: OfficialFixture, team: Team): string {
  const { versus, opponentName } = fixtureOpponent(fixture, team);
  const short = getLeague(fixture.league).shortName;
  return `${versus} ${opponentName} · ${shortDate(fixture.dateKey)} (${short} schedule)`;
}
