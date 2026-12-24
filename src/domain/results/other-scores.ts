/**
 * Another source's score for a game, and what it says beside a level score with the winner marked
 * (docs/LEAGUE-RULES.md, "How a game's result is read"). The sources write a game settled after a level score
 * differently:
 *  - MaxPreps: the level score with W and L (Escondido 0, El Capitan 0), or the shootout tally as the score of a
 *    regulation game (Tamalpais 3, Marin Catholic 1 was 0-0);
 *  - si.com and cifsshome.org: the level score plus one goal for the winner, as the San Diego officials' procedure
 *    credits it (Escondido 1-0), or plus the whole tally (Vista 3, Escondido 2 where MaxPreps has 0-0; Mission Vista 4,
 *    Westview 3 where MaxPreps has 1-1);
 *  - the San Diego Section's bracket sheet: "1-1 (2-1 SO)".
 * So a score that is the published level score plus (a, b), with the marked winner ahead, says the game was settled
 * after it: (1, 0) is the credited goal and confirms the shootout without a tally; b >= 1 is a tally a-b; (a >= 2, 0)
 * may be a tally or another score altogether and is recorded as a difference only.
 */

import type { Game } from '../../model/game';
import { isLevelWithWinner } from '../postseason/tied-final';

export type Pair = { home: number; away: number };

/** Another source's score for the game, where the game carries one that differs from the published score. */
export interface OtherScore {
  source: 'sblive' | 'cifss';
  name: 'si.com' | 'cifsshome.org';
  score: Pair;
}

/** si.com's differing score (DATA-SOURCES §5.2, rule 5, keeps it on the game) and cifsshome.org's, in that order. */
export function otherScores(game: Pick<Game, 'provenance'>): OtherScore[] {
  const out: OtherScore[] = [];
  const p = game.provenance;
  // On a backfilled game `scoreConflict.sblive` holds MaxPreps' overridden value, not si.com's.
  if (p.scoreConflict && !p.backfill) out.push({ source: 'sblive', name: 'si.com', score: p.scoreConflict.sblive });
  if (p.cifssScore) out.push({ source: 'cifss', name: 'cifsshome.org', score: { home: p.cifssScore.home, away: p.cifssScore.away } });
  return out;
}

/** The marked winner of a level score flagged W and L, else null. */
export function markedWinner(game: Pick<Game, 'home' | 'away'>): 'home' | 'away' | null {
  if (!isLevelWithWinner(game.home, game.away)) return null;
  return game.home.result === 'W' ? 'home' : 'away';
}

/**
 * What `other` adds to a level score of `level` goals each, when it is that score with goals added and `winner`
 * ahead: { home, away } >= 0 and unequal; null when `other` is anything else (lower on a side, level, or the
 * other team ahead).
 */
export function excessOver(level: number, other: Pair, winner: 'home' | 'away'): Pair | null {
  const extra = { home: other.home - level, away: other.away - level };
  if (extra.home < 0 || extra.away < 0 || extra.home === extra.away) return null;
  return (extra.home > extra.away ? 'home' : 'away') === winner ? extra : null;
}

/** How a second source's score reads against a level score with a marked winner (the three cases above). */
export function readExcess(extra: Pair | null): 'credited-goal' | 'tally' | 'unclear' | null {
  if (!extra) return null;
  const [more, less] = extra.home > extra.away ? [extra.home, extra.away] : [extra.away, extra.home];
  if (less >= 1) return 'tally';
  return more === 1 ? 'credited-goal' : 'unclear';
}
