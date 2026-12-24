/** Whether an archived game, or its edition, was over when its file was read. */
import type { PastEdition, PastGame } from '../../../../domain/tournaments/past-results-schema';
import { isForfeit } from './team-results';

/** Whether a game is over: a score, a winner alone (a forfeit), or a forfeit by both, which has neither (§68.3). */
export const isDecided = (g: Pick<PastGame, 'score' | 'winner' | 'label'>) => g.score !== null || g.winner !== null || isForfeit(g);

/**
 * Whether the file was read before the edition's last day: a league's season captured while it is played (DESIGN
 * §68.3).
 */
export function underWay(e: Pick<PastEdition, 'start' | 'end' | 'capturedOn' | 'divisions'>): boolean {
  return e.capturedOn <= (e.end ?? e.start) && e.divisions.some((d) => d.games.some((g) => !isDecided(g)));
}
