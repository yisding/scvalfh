/**
 * The winner of a final, kept pure and apart from src/domain/postseason/sds-bracket.ts (which reads the bundled
 * snapshot) so the pipeline (src/ingest/crosscheck/sds-sheet-results.ts), the CCS ladder outcomes and the bracket
 * components all read one rule.
 */

import type { Game } from '../../model/game';
import type { TeamSlug } from '../../model/ids';

/**
 * The winning side of a final: the higher score; a level score goes to the side MaxPreps marks 'W' alone (the
 * San Diego shootout convention); null when the game is not final or nothing decides it. A game played with no
 * score published whose sides a source marks W and L (an added game's `winner`, a correction's reported winner:
 * src/domain/results/result.ts) has that side's win, so the bracket advances it while no record counts the game. The
 * play-in card's winner line (src/site/features/playoffs/PlayInCard.tsx) and the ladder outcomes
 * (postseason-outcomes.ts) read it, so card and team line agree.
 */
export function winningSide(game: Game): 'home' | 'away' | null {
  const h = game.home.score;
  const a = game.away.score;
  if (game.status === 'score-pending' && h === null && a === null) {
    if (game.home.result === 'W' && game.away.result === 'L') return 'home';
    if (game.away.result === 'W' && game.home.result === 'L') return 'away';
    return null;
  }
  if (game.status !== 'final') return null;
  if (h === null || a === null) return null;
  if (h > a) return 'home';
  if (a > h) return 'away';
  if (game.home.result === 'W' && game.away.result !== 'W') return 'home';
  if (game.away.result === 'W' && game.home.result !== 'W') return 'away';
  return null;
}

/**
 * The winner of a game, by slug: winningSide's side. Kept here, pure, rather than widening
 * src/domain/postseason/league-tournament.ts's MCAL helper, which reads a TournamentGame.
 */
export function winnerOf(game: Game): TeamSlug | null {
  const s = winningSide(game);
  return s === null ? null : game[s].slug;
}
