import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { SPORT_COUNTS_OVERTIMES, SPORT_HAS_NO_TIES } from '../../../catalog/sports/deciders';
import { EN_DASH } from '../../../core/words';
import { renderScore } from '../../../domain/games/score';
import type { Game } from '../../../model/game';
import { gameContextNoun } from './game-kind';
import { overtimeInDoubt, tiebreakRuleOf } from './how-decided';

/**
 * The site's own one-sentence account of a final, winner first, written from the score, the venue
 * and the site's own classification (never MaxPreps' recap, which the site does not store):
 *
 *   'Point Loma won their home non-league game against Helix 7–1.'
 *   'Chico won their away MCAL league game against Davis 2–1 in overtime.'
 *   'Bonita tied their home non-league game against Marina 1–1.'   (a tie leads with the home team)
 *   'Del Norte won their home North County Valley league game against Valley Center by forfeit.'
 *
 * A neutral-site game is 'their neutral-site …'. A shootout win with no stored tally says it in the
 * section's words (`shootoutPhrases`); where the tiebreak is unverified (the San Diego Section; a level playoff
 * final outside a shootout section: `tiebreakRuleOf`) it says only that MaxPreps credits the win. Overtime is left out
 * when MaxPreps' count cannot be right for the league (`overtimeInDoubt`), as the score sentence does. null for
 * anything but a final with both scores.
 */
export function resultSentence(game: Game, noun: string = gameContextNoun(game)): string | null {
  const view = renderScore(game);
  if (view.kind !== 'final') return null;
  const neutral = game.site === 'neutral';
  if (view.outcome === 'T') {
    return `${game.home.name} tied their ${neutral ? 'neutral-site' : 'home'} ${noun} against ${game.away.name} ${view.home}${EN_DASH}${view.away}.`;
  }
  const homeWon = view.outcome === 'W';
  const [winner, loser] = homeWon ? [game.home, game.away] : [game.away, game.home];
  const where = neutral ? 'neutral-site' : homeWon ? 'home' : 'away';
  const against = `their ${where} ${noun} against ${loser.name}`;
  if (game.isForfeit || view.decider === 'FORFEIT') return `${winner.name} won ${against} by forfeit.`;
  const [w, l] = homeWon ? [view.home, view.away] : [view.away, view.home];
  const score = `${w}${EN_DASH}${l}`;
  if (view.decider === 'SO' || view.shootout) {
    const rule = tiebreakRuleOf(game);
    if (rule.inference === 'unverified') {
      return `MaxPreps credits ${winner.name} with the win in ${against}, level at ${score}.`;
    }
    const { onPhrase } = shootoutPhrases(rule.words);
    const tally = view.shootout
      ? ` (${Math.max(view.shootout.home, view.shootout.away)}${EN_DASH}${Math.min(view.shootout.home, view.shootout.away)})`
      : '';
    return `${winner.name} won ${against} ${onPhrase}${tally} after a ${score} tie.`;
  }
  const overtime =
    overtimeInDoubt(game) || (view.decider !== 'OT' && view.decider !== '2OT')
      ? ''
      : view.decider === '2OT' && SPORT_COUNTS_OVERTIMES
        ? SPORT_HAS_NO_TIES && game.otPeriods > 2
          ? game.otPeriods === 3
            ? ' in triple overtime'
            : ` after ${game.otPeriods} overtime periods`
          : ' in double overtime'
        : ' in overtime';
  return `${winner.name} won ${against} ${score}${overtime}.`;
}
