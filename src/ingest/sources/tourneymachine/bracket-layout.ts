/**
 * Where each box of a drawn bracket goes. Both the feed and the pages give pixels; the site draws columns and rows.
 */

/**
 * Bracket columns from TourneyMachine's drawing: the left offsets of the game boxes (LP) clustered into columns,
 * left to right (the feed jitters a column by a few pixels: 330 and 335), and each game's row its rank by top
 * offset (TP) within its column. Boxes are 200 px wide, so offsets closer than 100 px are one column.
 */
export function bracketLayout(games: ReadonlyArray<{ key: number; lp: number; tp: number }>): Map<number, { column: number; row: number }> {
  const lefts = [...new Set(games.map((g) => g.lp))].sort((a, b) => a - b);
  const columnOf = new Map<number, number>();
  let column = -1;
  let previous = -Infinity;
  for (const lp of lefts) {
    if (lp - previous >= 100) column += 1;
    columnOf.set(lp, column);
    previous = lp;
  }
  const out = new Map<number, { column: number; row: number }>();
  const byColumn = new Map<number, Array<{ key: number; tp: number }>>();
  for (const g of games) {
    const c = columnOf.get(g.lp)!;
    byColumn.set(c, [...(byColumn.get(c) ?? []), g]);
  }
  for (const [c, list] of byColumn) {
    list.sort((a, b) => a.tp - b.tp || a.key - b.key).forEach((g, row) => out.set(g.key, { column: c, row }));
  }
  return out;
}
