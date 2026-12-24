/**
 * How an archived team did, as its edition's source states it or its games add up to (DESIGN §44): its record over
 * every game with a score, a level game a source still names a winner of (a shoot-out) counted as that side's win, as
 * TourneyMachine's own bracket does; and its finish, a placement the source states ("Champion"), else its place in its
 * pool ("2nd in Pool C"), shared with a neighbour level on every figure the table prints, else nothing.
 */
import { ordinal } from '../../../../core/words';
import type { PastDivision, PastPoolRow } from '../../../../domain/tournaments/past-results-schema';

export interface Record3 {
  w: number;
  l: number;
  t: number;
}

/** '3-1-1' (wins, losses, ties). */
export function recordWords(r: Record3): string {
  return `${r.w}-${r.l}-${r.t}`;
}

/** A team's record over every game of the division with a score. */
export function teamRecord(d: Pick<PastDivision, 'games'>, key: string): Record3 & { games: number } {
  const r = { w: 0, l: 0, t: 0, games: 0 };
  for (const g of d.games) {
    const side = g.sides.findIndex((s) => s.team === key);
    if (side < 0 || g.score === null) continue;
    r.games += 1;
    if (g.winner === null) r.t += 1;
    else if (g.winner === side) r.w += 1;
    else r.l += 1;
  }
  return r;
}

function sameFigures(a: PastPoolRow, b: PastPoolRow): boolean {
  return a.w === b.w && a.l === b.l && a.t === b.t && a.pts === b.pts && a.gd === b.gd && a.gf === b.gf && a.ga === b.ga;
}

export interface PoolPlace {
  pool: string;
  rank: number;
  tied: boolean;
}

/** Each row's rank in its pool as the source orders it; rows level on every printed figure share the first one's. */
export function poolRanks(rows: readonly PastPoolRow[]): Array<{ rank: number; tied: boolean }> {
  const out: Array<{ rank: number; tied: boolean }> = [];
  rows.forEach((row, i) => {
    const prev = i > 0 ? rows[i - 1] : null;
    const next = i + 1 < rows.length ? rows[i + 1] : null;
    const rank = prev && sameFigures(prev, row) ? out[i - 1].rank : i + 1;
    out.push({ rank, tied: (prev !== null && sameFigures(prev, row)) || (next !== null && sameFigures(next, row)) });
  });
  return out;
}

export function poolPlace(d: Pick<PastDivision, 'pools'>, key: string): PoolPlace | null {
  for (const p of d.pools) {
    const i = p.rows.findIndex((r) => r.team === key);
    if (i >= 0) return { pool: p.name, ...poolRanks(p.rows)[i] };
  }
  return null;
}

/** 'Champion', '2nd place', '2nd in Pool C', 'tied 2nd in Pool C', or null. */
export function finishWords(d: Pick<PastDivision, 'placements' | 'pools'>, key: string): string | null {
  const placed = d.placements.find((p) => p.team === key);
  if (placed) return placed.place === 1 ? 'Champion' : `${ordinal(placed.place)} place`;
  const pool = poolPlace(d, key);
  if (!pool) return null;
  return `${pool.tied ? 'tied ' : ''}${ordinal(pool.rank)} in ${pool.pool}`;
}
