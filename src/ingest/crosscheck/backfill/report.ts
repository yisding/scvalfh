/**
 * The rows the /about page prints: the si.com scores published, and the ones looked at and not published, with the
 * reason.
 */

import { byDateKey } from '../../../domain/games/game-order';
import type { Game } from '../../../model/game';
import type { BackfillRow, SbliveOnlyRow } from '../../../model/run-report';
import type { Score } from './types';

export function labelOf(g: Pick<Game, 'home' | 'away'>): string {
  return `${g.away.name} at ${g.home.name}`;
}

/** The published si.com value of a filled game, as a row of the /about page. */
export function backfillRowOf(g: Game): BackfillRow | null {
  const b = g.provenance.backfill;
  if (!b || g.home.score === null || g.away.score === null || !g.urls.sblive) return null;
  return {
    contestId: g.contestId,
    dateKey: g.dateKey,
    label: labelOf(g),
    rule: b.rule,
    sblive: { home: g.home.score, away: g.away.score },
    maxpreps: b.maxpreps,
    sbliveUrl: g.urls.sblive,
    maxprepsUrl: g.urls.maxpreps,
    note: b.note,
  };
}

export function skippedRow(
  contestId: string,
  dateKey: string,
  label: string,
  score: Score,
  sbliveUrl: string | null,
  maxprepsUrl: string | null,
  status: SbliveOnlyRow['status'],
  note: string,
): SbliveOnlyRow {
  return { contestId, dateKey, label, sblive: score, aligned: true, sbliveUrl, maxprepsUrl, status, note };
}

export const CONFLICT_NOTE = 'si.com has two different scores for this game.';
export const NAME_ONLY_NOTE = 'Resolved by name only.';
export const OUTSIDE_NOTE = 'Outside ±1 day of the official date.';

/** One row a contest, the first given, by date. */
export function dedupeSkipped(rows: readonly SbliveOnlyRow[]): SbliveOnlyRow[] {
  const byId = new Map<string, SbliveOnlyRow>();
  for (const r of rows) if (!byId.has(r.contestId)) byId.set(r.contestId, r);
  return [...byId.values()].sort(byDateKey);
}
