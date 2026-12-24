/**
 * What tests/site/features/leaders/leaders-view.test.ts (synthetic seasons) and tests/site/features/leaders/leaders-view-live.test.ts (the committed
 * data) both need of a /leaders view: the boards' ids, a region's half, and the ranking invariants every board
 * keeps whatever its data.
 */

import { expect } from 'vitest';

import { BOARD_PLACES, EXPANDED_PLACES } from '../../src/site/features/leaders/ranking';
import type { LeaderBoard, LeadersView, RegionLeadersView } from '../../src/site/features/leaders/types';

/** The Elo board's minimum as its meta prints it: 0 while it ranks every rated team, starts included. */
export const eloMinOf = (meta: string) => (meta === 'Preseason ratings included' ? 0 : Number(/At least (\d+)/.exec(meta)![1]));

export const PLAYER_IDS = ['most-points', 'player-goals', 'adjusted-points', 'most-assists', 'most-saves', 'most-clean-sheets'];
export const SCHOOL_IDS = [
  'best-record',
  'best-league-record',
  'most-goals',
  'adjusted-goals',
  'fewest-goals-allowed',
  'school-clean-sheets',
  'elo-rating',
];

/** A view's NorCal half: the synthetic seasons are NorCal teams' (SoCal's boards are empty there). */
export const nc = (v: LeadersView): RegionLeadersView => v.regions.find((r) => r.region === 'norcal')!;
/** A view's SoCal half. */
export const sc = (v: LeadersView): RegionLeadersView => v.regions.find((r) => r.region === 'socal')!;

/** Everything a board says under its table: the note, and the method behind "How it’s worked out". */
export const said = (board: LeaderBoard) => `${board.note} ${board.method ?? ''}`;

/** The ranking invariants every board keeps, whatever its data: the expanded rows rank on from the board's own. */
export function expectRanked(board: LeaderBoard): void {
  for (const row of board.rows) expect(row.rank, `${board.id} ${row.key}`).toBeLessThanOrEqual(BOARD_PLACES);
  if (board.kind === 'school') expect(board.extra, board.id).toBeNull();
  if (board.extra) expect(board.extra.rows.length, board.id).toBeGreaterThan(0);
  // Places past 10th, and only those, are behind the disclosure.
  for (const row of board.extra?.rows ?? []) expect(row.rank, `${board.id} ${row.key}`).toBeGreaterThan(BOARD_PLACES);
  const rows = [...board.rows, ...(board.extra?.rows ?? [])];
  const value = (i: number) => rows[i].cells[board.rankedBy].text;
  expect(new Set(rows.map((r) => r.key)).size, `${board.id}: unique row keys`).toBe(rows.length);
  rows.forEach((row, i) => {
    expect(row.rank, `${board.id} row ${i}`).toBeLessThanOrEqual(EXPANDED_PLACES);
    const prev = rows[i - 1];
    const next = rows[i + 1];
    if (prev && prev.rank === row.rank) {
      expect(value(i), `${board.id}: a shared place shares its value`).toBe(value(i - 1));
    } else {
      // Standard competition ranking: a new place starts at its 1-based position.
      expect(row.rank, `${board.id} row ${i}`).toBe(i + 1);
    }
    const shares = (prev && prev.rank === row.rank) || (next && next.rank === row.rank);
    expect(row.tied, `${board.id} row ${i} tied flag`).toBe(Boolean(shares));
  });
}
