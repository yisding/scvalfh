/**
 * The team page's postseason line: the league picture's (src/site/features/playoffs/team-postseason-line.ts), pointed
 * at the pairing cards while the team has a crossover or play-in to play, and replaced by its own game once it is in a
 * drawn bracket.
 */

import { getTeamBySlug } from '../../../catalog/teams/teams';
import { shortDate, timeOfDayPT } from '../../../core/dates';
import { winnerOf } from '../../../domain/postseason/game-winner';
import { pairingsHref } from '../../../domain/postseason/postseason-kind';
import type { Game } from '../../../model/game';
import type { Team } from '../../../model/team';
import { getBracketPlace } from '../../shared/brackets/bracket-place';
import { isPoolGame } from '../../shared/brackets/round-robin-view';
import { describeGame } from '../../shared/games/describe-game';
import { getTeamPostseasonLine, type TeamPostseasonLine } from '../playoffs/team-postseason-line';
import { inOpenPairing } from './team-schedule';

/**
 * The postseason line once the team is in a drawn bracket: a CCS or San Diego Section game of its, the next one still
 * to play or else its latest, names the round, the game and what comes next, and the link goes to the team's card
 * (src/site/shared/brackets/bracket-place.ts): "CCS Division 2 quarterfinal · 5 v 4: at Homestead, Sat Nov 7, 10:00 AM
 * PT. The winner plays Leigh or Santa Clara in the semifinal, Wed Nov 11." Before a bracket exists, or for any other
 * postseason, the line is the accessor's.
 *
 * Once the team's run is over (its latest bracket game is final, none is still to play) the label is its finish,
 * read from the results on every refresh: 'CCS Division 1 champion' / 'CCS Division 1 runner-up' /
 * 'Lost in the CCS Division 1 quarterfinal' ('Won the Open Division final' / 'Lost in the Division I first round'
 * for the San Diego Section, which this site never calls a champion, DESIGN §24.5). The sentence after the game says
 * how the bracket ended once its final has a winner ('St. Ignatius won CCS Division 1.'), and the next round's
 * matchup only while that round is still to come, so the line never tells a past game as one to play. A pool game of a
 * division played as a round robin decides no team's run by itself, so its label is the round robin's name, won or lost.
 */
function bracketAwareLine(line: TeamPostseasonLine | null, team: Team, games: readonly Game[], today: string): TeamPostseasonLine | null {
  if (!line) return line;
  const bracketGames = games.filter((g) => g.postseason?.kind === 'ccs' || g.postseason?.kind === 'section-playoffs');
  const upcoming = bracketGames.find((g) => g.status === 'scheduled' && !g.isDateTba && g.dateKey >= today);
  const game = upcoming ?? bracketGames.at(-1);
  if (!game) return line;
  const place = getBracketPlace(game);
  if (!place?.round) return line;
  const mineIsHome = game.home.slug === team.slug;
  const other = mineIsHome ? game.away : game.home;
  const opponent = (other.slug ? getTeamBySlug(other.slug)?.shortName : undefined) ?? other.name;
  const round = place.round.split(' · ')[0];
  const winner = upcoming ? null : winnerOf(game);
  const ccs = game.postseason?.kind === 'ccs';
  let label = round;
  let after = place.next;
  if (isPoolGame(game) && !place.isFinal) {
    after = place.decided;
  } else if (winner !== null && winner !== team.slug) {
    // Out: the round it lost in, then how its bracket ended (or the next round, while that is still to come).
    label = place.isFinal && ccs ? `${round.replace(/ final$/, '')} runner-up` : `Lost in the ${round}`;
    after = place.decided ?? (place.nextDateKey !== null && place.nextDateKey >= today ? place.next : null);
  } else if (winner === team.slug && place.isFinal) {
    label = ccs ? `${round.replace(/ final$/, '')} champion` : `Won the ${round}`;
  }
  const what = upcoming
    ? `${game.site === 'neutral' || mineIsHome ? 'vs' : 'at'} ${opponent}, ${shortDate(game.dateKey)}${game.isTimeTba ? '' : `, ${timeOfDayPT(game.dateLocal)}`}.`
    : describeGame(game).sentence;
  return {
    label,
    sentence: [`${place.round}: ${what}`, after].filter(Boolean).join(' '),
    href: place.link.href,
    linkText: `${team.shortName} in the ${place.link.label}`,
    caveat: null,
  };
}

/** The postseason line, its link pointed at the pairing cards while the team has a crossover or play-in to play. */
function pairingAwareLine(line: TeamPostseasonLine | null, team: Team, today: string): TeamPostseasonLine | null {
  if (!line || !inOpenPairing(team, today)) return line;
  return { ...line, href: pairingsHref(team.league) };
}

/** `games` is every game of the team's, in date order. null for a team with no results (never placed by merit). */
export function teamPostseasonLine(team: Team, games: readonly Game[], today: string): TeamPostseasonLine | null {
  return bracketAwareLine(pairingAwareLine(getTeamPostseasonLine(team.slug), team, today), team, games, today);
}
