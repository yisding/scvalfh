/**
 * A win-loss-tie record counted straight from a list of games, for the pages that have no standings table to read one
 * from. The varsity tables count in src/domain/standings/engine.ts.
 */

import { sideOutcome } from '../games/score';
import type { Game, Record3 } from '../../model/game';

/**
 * A team's wins, losses and ties over the finals among `games`: the record the JV and freshman pages print, which
 * have no standings table to read it from. A game the team is not in, or one that is not final, counts nothing.
 * Every outcome is `sideOutcome`'s (src/domain/games/score.ts), so a shootout win counts as the varsity tables count
 * it.
 */
export function finalsRecord(games: readonly Game[], teamId: string): Record3 {
  const record = { w: 0, l: 0, t: 0 };
  for (const game of games) {
    if (game.status !== 'final') continue;
    const side = game.home.teamId === teamId ? 'home' : game.away.teamId === teamId ? 'away' : null;
    if (side === null) continue;
    const outcome = sideOutcome(game, side);
    if (outcome === 'W') record.w += 1;
    else if (outcome === 'L') record.l += 1;
    else if (outcome === 'T') record.t += 1;
  }
  return record;
}
