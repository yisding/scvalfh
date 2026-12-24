/** Club volleyball's season: tryouts are from late July, and the last national championship ends in early July. */

/** The club season a day falls in, `2025-26` for August 2025 to July 2026. */
export function clubSeasonOf(date: string): string {
  const year = Number(date.slice(0, 4));
  const start = Number(date.slice(5, 7)) >= 8 ? year : year - 1;
  return seasonFrom(start);
}

/** The season before one: `2024-25` for `2025-26`. */
export function seasonBefore(season: string): string {
  return seasonFrom(Number(season.slice(0, 4)) - 1);
}

const seasonFrom = (start: number) => `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
