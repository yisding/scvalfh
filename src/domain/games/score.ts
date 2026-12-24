/**
 * Who won, and what a score cell may show. The two derivations every page's scores go through.
 */

import type { Decider, Outcome } from '../../model/game';
import { timeOfDay } from '../../core/dates';
import type { Game } from '../../model/game';

export type ScoreView =
  | {
      kind: 'final';
      home: number;
      away: number;
      /** Outcome relative to the HOME side. */
      outcome: Outcome;
      decider: Decider;
      shootout: { home: number; away: number } | null;
    }
  | { kind: 'scheduled'; time: string | null }
  | { kind: 'unreported' }
  | { kind: 'postponed'; newDate: string | null };

/**
 * One side's W/L/T in a final, or null unless the game is final with both scores. THE single
 * derivation every outcome on the site goes through (standings, form, chips, series summaries):
 * a stored shootout tally decides when present; a decider 'SO' with complementary result flags
 * {W, L} (an EAL 1 v 1 win, a San Diego Section shootout win MaxPreps records as a level score, or a
 * level playoff final with the winner marked: no tally stored) takes that side's flag, and so does a forfeit
 * entered level with the winner marked; anything else is read off the score. Config-free on purpose: `decider` 'SO' is
 * only ever written where a level score has a winner (src/ingest/sources/maxpreps/games.ts for two teams of a section
 * whose `shootout` rule is set, src/domain/postseason/tied-final.ts for a game that must have one), so nothing here
 * needs to know why.
 */
export function sideOutcome(
  game: Pick<Game, 'status' | 'home' | 'away' | 'decider' | 'shootout'>,
  side: 'home' | 'away',
): Outcome | null {
  if (game.status !== 'final' || game.home.score === null || game.away.score === null) return null;
  const [mine, theirs] = side === 'home' ? [game.home, game.away] : [game.away, game.home];
  if (game.shootout) {
    const [us, them] =
      side === 'home'
        ? [game.shootout.home, game.shootout.away]
        : [game.shootout.away, game.shootout.home];
    return us > them ? 'W' : 'L';
  }
  if (
    game.decider === 'SO' &&
    (mine.result === 'W' || mine.result === 'L') &&
    theirs.result === (mine.result === 'W' ? 'L' : 'W')
  ) {
    return mine.result;
  }
  const [us, them] = [mine.score as number, theirs.score as number];
  // A forfeit entered with no score (0-0) and the winner marked: a forfeit has a winner, the side marked W
  // (Andrew Hill v KIPP San Jose Collegiate, girls volleyball, Oct 16, 2026). A forfeit with a nominal score
  // (1-0) is read off it, as before.
  if (
    game.decider === 'FORFEIT' &&
    us === them &&
    (mine.result === 'W' || mine.result === 'L') &&
    theirs.result === (mine.result === 'W' ? 'L' : 'W')
  ) {
    return mine.result;
  }
  return us > them ? 'W' : us < them ? 'L' : 'T';
}

/**
 * The single place the never-0-0 rule lives (DESIGN §5.2). Nothing else in the UI should read
 * `home.score` / `away.score` directly. `outcome` is relative to the HOME side (`sideOutcome`).
 */
export function renderScore(g: Game): ScoreView {
  if (g.status === 'postponed') return { kind: 'postponed', newDate: null };
  if (g.status === 'score-pending') return { kind: 'unreported' };
  const outcome = sideOutcome(g, 'home');
  if (outcome === null || g.home.score === null || g.away.score === null) {
    return { kind: 'scheduled', time: g.isTimeTba ? null : timeOfDay(g.dateLocal) };
  }
  return {
    kind: 'final',
    home: g.home.score,
    away: g.away.score,
    outcome,
    decider: g.decider ?? 'REG',
    shootout: g.shootout,
  };
}

/**
 * The word between the away and the home side of a matchup: 'vs' at a neutral site, 'at'
 * otherwise ('Fremont at Cupertino'). One team's own 'vs' / 'at' is `describeGame(...).versus`.
 */
export function matchupJoiner(game: Pick<Game, 'site'>): 'vs' | 'at' {
  return game.site === 'neutral' ? 'vs' : 'at';
}
