/**
 * A decision applied to its game. MaxPreps' contest keeps its id, its sides and its links; the score, the results and
 * the provenance become si.com's, with MaxPreps' own value kept as the conflict when it had one.
 */

import type { BackfillProvenance, Decider, Game, Outcome } from '../../../model/game';
import type { SbliveGame } from '../../sources/sblive/games';
import { bothScored } from './eligible';
import type { BackfillDecision, Score } from './types';

export function outcome(mine: number, theirs: number): Outcome {
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'T';
}

function scorePairText(s: Score): string {
  return `${s.away}-${s.home}`;
}

/** The decider of a final decided in play, from MaxPreps' overtime count (src/ingest/sources/maxpreps/games.ts). */
function overtimeDecider(otPeriods: number): Decider {
  return otPeriods >= 2 ? '2OT' : otPeriods === 1 ? 'OT' : 'REG';
}

/** Rules 3 and 4: si.com's score written onto the MaxPreps contest (contestId kept). */
function overrideGame(
  g: Game,
  row: SbliveGame,
  score: Score,
  rule: BackfillProvenance['rule'],
  note: string,
): Game {
  const maxpreps = bothScored(g) ? { home: g.home.score, away: g.away.score } : null;
  const backfill: BackfillProvenance = { rule, sbliveGameId: row.sbliveGameId, maxpreps, note };
  const { scoreConflict: _dropped, ...provenance } = g.provenance;
  void _dropped;
  return {
    ...g,
    home: { ...g.home, score: score.home, result: outcome(score.home, score.away) },
    away: { ...g.away, score: score.away, result: outcome(score.away, score.home) },
    status: 'final',
    ...(rule === 'score-pending' ? { otPeriods: 0, isOt: false, isForfeit: false, forfeitBy: null, decider: 'REG' as const } : {}),
    ...(rule !== 'score-pending' && g.decider === null ? { decider: 'REG' as const } : {}),
    // 'SO' with no tally is MaxPreps' level score flagged W/L (a shootout win). si.com's decisive score
    // says the game was decided in play, so the decider is MaxPreps' overtime count, as normalize sets it.
    ...(rule !== 'score-pending' && g.decider === 'SO' && score.home !== score.away
      ? { decider: overtimeDecider(g.otPeriods), shootout: null }
      : {}),
    urls: { ...g.urls, sblive: row.url ?? g.urls.sblive },
    provenance: {
      ...provenance,
      scores: 'sblive',
      backfill,
      // Rule 4: MaxPreps' overridden value and the reason (Game.provenance.scoreConflict carries "the other value").
      ...(maxpreps ? { scoreConflict: { sblive: maxpreps, note: `${note} MaxPreps reported ${scorePairText(maxpreps)} (${g.away.name}–${g.home.name}).` } } : {}),
    },
  };
}

/** A per-game decision applied: a new game for a decision, the same object for none. */
export function applyBackfillDecision(g: Game, d: BackfillDecision | undefined): Game {
  if (!d) return g;
  if (d.kind === 'override') return overrideGame(g, d.row, d.score, d.rule, d.note);
  const p = d.published;
  const { scoreConflict: _dropped, ...provenance } = g.provenance;
  void _dropped;
  return {
    ...g,
    home: { ...g.home, score: p.home.score, result: p.home.result },
    away: { ...g.away, score: p.away.score, result: p.away.result },
    status: 'final' as const,
    decider: p.decider,
    otPeriods: p.otPeriods,
    isOt: p.isOt,
    isForfeit: p.isForfeit,
    forfeitBy: p.forfeitBy,
    urls: { ...g.urls, sblive: p.sbliveUrl },
    provenance: {
      ...provenance,
      scores: 'sblive' as const,
      backfill: p.backfill,
      ...(p.scoreConflict ? { scoreConflict: p.scoreConflict } : {}),
    },
  };
}
