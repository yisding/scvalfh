/**
 * A side's box score in a sport with one line per player and no goalkeepers: a column's kinds, and the builder that lays a
 * sport's two tables (basketball.ts, volleyball.ts) over the entries. Two tables of at most five columns each, so they fit
 * 320px without a scroller (DESIGN §10.8).
 */

import type { StatColumn, StatRow, StatTable } from '../../../shared/players/stat-table';
import type { Entries, Line } from './entries';

/** A player's entered stats, by key. */
export type BoxLine = Record<string, number | undefined>;

export interface BoxColumn extends StatColumn {
  needs: readonly string[];
  /** The number the rows are sorted and kept on. */
  value: (f: BoxLine) => number | null;
  /** The cell: a count, or made-attempted ('3-6'). */
  text: (f: BoxLine) => string | null;
}

/** A column of an entered count. */
export const count = (key: string): Pick<BoxColumn, 'needs' | 'value' | 'text'> => ({
  needs: [key],
  value: (f) => f[key] ?? null,
  text: (f) => (f[key] === undefined ? null : String(Math.round(f[key]))),
});

/** A column of made and attempted. */
export const madeOf = (made: string, attempts: string): Pick<BoxColumn, 'needs' | 'value' | 'text'> => ({
  needs: [made, attempts],
  value: (f) => f[made] ?? null,
  text: (f) => (f[made] === undefined || f[attempts] === undefined ? null : `${f[made]}-${f[attempts]}`),
});

/** What a sport with one line per player brings: its two tables, their captions and the order of the rows in both. */
export interface LineBox {
  first: readonly BoxColumn[];
  second: readonly BoxColumn[];
  /** What the first table is, for its caption; 'scoring' unless given. */
  firstCaption?: string;
  secondCaption: string;
  /** The stats the rows are ordered on, each most first. */
  order: readonly [string, string, string];
  /** The note under a side whose entries do not add up to its score, in a sport whose entries can. */
  scoreNote?: (box: Entries, score: number | null) => string | null;
}

/**
 * One of a side's tables: every player the coach entered a line for, in the sport's order (then MaxPreps'), the same in both
 * tables. Unlike a goals sport's scoring table, a player with a line of zeros stays: they played, and a 0-for-4 night is
 * part of the box score.
 */
export function lineTable(box: Entries, spec: readonly BoxColumn[], order: LineBox['order']): StatTable | null {
  const tracked = new Set<string>(box.tracked.field);
  const columns = spec.filter((c) => c.needs.every((k) => tracked.has(k)));
  if (!columns.length) return null;
  const n = (p: Line, k: string) => (p.field as BoxLine | null)?.[k] ?? -1;
  const rows: StatRow[] = box.players
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.field !== null && Object.keys(p.field).length > 0)
    .sort((a, b) => n(b.p, order[0]) - n(a.p, order[0]) || n(b.p, order[1]) - n(a.p, order[1]) || n(b.p, order[2]) - n(a.p, order[2]) || a.i - b.i)
    .map(({ p, i }) => ({
      key: `${i}`,
      name: p.name,
      jersey: p.jersey,
      values: columns.map((c) => c.value(p.field as BoxLine)),
      texts: columns.map((c) => c.text(p.field as BoxLine)),
      noted: false,
    }));
  return rows.length ? { columns: columns.map(({ key, label, title }) => ({ key, label, title })), rows } : null;
}
