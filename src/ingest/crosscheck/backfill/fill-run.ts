/**
 * What rules 2-4 share within one run: the games as MaxPreps gave them, the si.com Finals they may use, which of those
 * a game has already taken (a row decides one game), and the report they all write to.
 */

import type { BackfillProvenance, Game } from '../../../model/game';
import type { SbliveOnlyRow } from '../../../model/run-report';
import { sblivePairKey, type SbliveGame } from '../../sources/sblive/games';
import { within } from './pairs';
import { bothIdResolved, bothSlugged, cleanSbliveRows, isScoredFinal, SBLIVE_DATE_TOLERANCE_DAYS } from './sblive-rows';
import type { BackfillDecision, BackfillInput, Score } from './types';

export interface FillRun {
  /** The input games, untouched by any fill. */
  readonly games: readonly Game[];
  readonly today: string;
  /** Scored Finals with both sides resolved by si.com id: the only rows a rule may publish. */
  readonly finals: readonly SbliveGame[];
  /** Finals of two registry teams where a side resolved only by name: reported, never used. */
  readonly nameOnly: readonly SbliveGame[];
  /** The si.com game ids a fill has taken. */
  readonly used: Set<string>;
  /** si.com Finals looked at and not published, with the reason. */
  readonly skipped: SbliveOnlyRow[];
  readonly warnings: string[];
}

export function startFillRun({ games, sblive, today }: Pick<BackfillInput, 'games' | 'sblive' | 'today'>): FillRun {
  const scored = cleanSbliveRows(sblive).rows.filter(isScoredFinal);
  return {
    games,
    today,
    finals: scored.filter(bothIdResolved),
    nameOnly: scored.filter((g) => bothSlugged(g) && !bothIdResolved(g)),
    used: new Set(),
    skipped: [],
    warnings: [],
  };
}

/** The name-only Final a rule would have used, had its sides been resolved by id. */
export function nameOnlyNear(run: FillRun, pairKey: string, date: string): SbliveGame | undefined {
  return run.nameOnly.find((g) => sblivePairKey(g.sides) === pairKey && within(g.dateKey, date, SBLIVE_DATE_TOLERANCE_DAYS));
}

/** si.com's score for a MaxPreps contest, by rule 3 or 4. The row is taken from here on. */
export function fillContest(
  run: FillRun,
  row: SbliveGame,
  score: Score,
  rule: Exclude<BackfillProvenance['rule'], 'absent-fixture'>,
  note: string,
): BackfillDecision {
  run.used.add(row.sbliveGameId);
  return { kind: 'override', rule, row, score, note };
}
