/**
 * A pool's table: each team's matches and sets won and lost, counted from the pool's matches (a split match counts for
 * neither side's matches). Teams are in pool seed order, the source's. An order of finish is printed only where the
 * source states it: a later seat's `from` ("16R1G1P1-2nd") with its team filled, and only once the pool is complete. A
 * place no seat states stays blank.
 */

import type { NcvaMatch, NcvaPool, NcvaSeat } from './ncva-event-schema';

/** A seat's `from`, read: a place in a pool or bracket ('16R1G1P1-2nd'), or a match's winner or loser ('…M1*W'). */
export type SeatSource =
  | { kind: 'place'; label: string; place: number }
  | { kind: 'match'; label: string; outcome: 'winner' | 'loser' }
  | { kind: 'other'; text: string };

export function readSeatSource(from: string): SeatSource {
  const m = /^(.+)\*([WL])$/.exec(from);
  if (m) return { kind: 'match', label: m[1], outcome: m[2] === 'W' ? 'winner' : 'loser' };
  const p = /^(.+)-(\d+)(?:st|nd|rd|th)$/.exec(from);
  if (p) return { kind: 'place', label: p[1], place: Number(p[2]) };
  return { kind: 'other', text: from };
}

/**
 * Each pool's places as the source states them: a seat whose `from` is '<pool label>-<n>th' and whose team is filled
 * says that team finished nth in that pool. A place two seats give to two different teams is dropped (the source then
 * states no one order); pool id → place → row id.
 */
export function placesStated(matches: readonly NcvaMatch[], poolByLabel: ReadonlyMap<string, NcvaPool>): Map<number, Map<number, number>> {
  const out = new Map<number, Map<number, number>>();
  const conflicted = new Set<string>();
  for (const m of matches) {
    for (const seat of [m.one, m.two]) {
      if (seat.from === null || seat.team === null) continue;
      const src = readSeatSource(seat.from);
      if (src.kind !== 'place') continue;
      const pool = poolByLabel.get(src.label);
      if (!pool) continue;
      const places = out.get(pool.id) ?? out.set(pool.id, new Map()).get(pool.id)!;
      const had = places.get(src.place);
      if (had !== undefined && had !== seat.team) conflicted.add(`${pool.id}:${src.place}`);
      places.set(src.place, seat.team);
    }
  }
  for (const key of conflicted) {
    const [pool, place] = key.split(':').map(Number);
    out.get(pool)!.delete(place);
  }
  return out;
}

export interface PoolTableRow {
  row: number;
  /** The seed within the pool, as given; null when no seat gives one. */
  seed: number | null;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  /** Matches with a result. */
  played: number;
  /** The place the source states (a complete pool only), or null. */
  finish: number | null;
}

/**
 * A pool's table from its matches: every team row seated in one, in pool seed order (the source's; a team with no seed
 * last, by row id), each with its matches and sets won and lost counted from the results. `places` is the pool's
 * stated places (`placesStated`); they print only when `complete` (the source's own word for the pool), only when the
 * pool's matches seat as many teams as it declares (`teams`, the source's count), and only when they are a whole order
 * of those teams (`placesCover`).
 */
export function poolTable(
  matches: readonly Pick<NcvaMatch, 'one' | 'two' | 'winner' | 'split'>[],
  places: ReadonlyMap<number, number> | undefined,
  complete: boolean,
  teams: number,
): PoolTableRow[] {
  const rows = new Map<number, PoolTableRow>();
  const rowOf = (seat: NcvaSeat): PoolTableRow | null => {
    if (seat.team === null) return null;
    let r = rows.get(seat.team);
    if (!r) rows.set(seat.team, (r = { row: seat.team, seed: null, won: 0, lost: 0, setsWon: 0, setsLost: 0, played: 0, finish: null }));
    if (r.seed === null && seat.poolSeed !== null) r.seed = seat.poolSeed;
    return r;
  };
  for (const m of matches) {
    const a = rowOf(m.one);
    const b = rowOf(m.two);
    if (a === null || b === null || m.one.sets === null || m.two.sets === null) continue;
    a.played += 1;
    b.played += 1;
    a.setsWon += m.one.sets;
    a.setsLost += m.two.sets;
    b.setsWon += m.two.sets;
    b.setsLost += m.one.sets;
    if (m.split || m.winner === null) continue;
    const [w, l] = m.winner === a.row ? [a, b] : [b, a];
    w.won += 1;
    l.lost += 1;
  }
  if (complete && places && rows.size === teams && placesCover(places, rows.keys())) {
    for (const [place, row] of places) rows.get(row)!.finish = place;
  }
  return [...rows.values()].sort(
    (x, y) => (x.seed ?? Number.MAX_SAFE_INTEGER) - (y.seed ?? Number.MAX_SAFE_INTEGER) || x.row - y.row,
  );
}

/**
 * Whether a pool's stated places (`placesStated`: place → row) are a whole order of finish for its teams: every place
 * names a team seated in the pool, and the places are exactly 1 to the number of its teams, one each. Anything less
 * (the source's later seats crossing two pools' labels, or stating only some places) is no order at all, so the table
 * prints no finish rather than a partial column (DESIGN §41.3; DATA-SOURCES §1.18).
 */
export function placesCover(places: ReadonlyMap<number, number>, rows: Iterable<number>): boolean {
  const seated = new Set(rows);
  if (places.size !== seated.size) return false;
  const named = new Set<number>();
  for (const [place, row] of places) {
    if (!seated.has(row) || named.has(row) || place < 1 || place > seated.size) return false;
    named.add(row);
  }
  return true;
}
