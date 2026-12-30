/**
 * The date bar of the score pages (app/scores/[date]/page.tsx, `/schedule`, and `/` where home is Scores:
 * src/catalog/sports/home.ts) and the day's count in words. Pure: the page passes every game date, the selected day and
 * `getToday()`.
 */

import { gameWord } from '../../words/form-words';

// ---------------------------------------------------------------- the date bar (DESIGN §33)

/** One cell of the date bar. */
export interface DateBarCell {
  date: string;
  /** The selected day. */
  current: boolean;
  today: boolean;
  /** How far from the selected day the cell ranks: the nearest two none, then 1, then 2. CSS shows 3, 5 or 7 cells. */
  far: 1 | 2 | null;
}

export interface DateBarView {
  cells: DateBarCell[];
  /** The game day before / after the selected day; null at the ends of the season. */
  previous: string | null;
  next: string | null;
}

/**
 * The selected day and the SIX game days nearest to it: three each side, sliding toward the side
 * that has days left at either end of the season, in date order. The selected day is always a cell,
 * game day or not (today on an off day). Today's view once the season is over has no selected day: the last seven game
 * days, the nearest three on a phone. Pure: `dates` is every date with a contest, ascending.
 */
export function dateBarView(dates: readonly string[], selected: string, today: string, seasonOver = false): DateBarView {
  if (seasonOver) {
    const last = dates.slice(-7);
    const rank = (i: number) => last.length - 1 - i;
    return {
      cells: last.map((date, i) => ({ date, current: false, today: false, far: rank(i) < 3 ? null : rank(i) < 5 ? 1 : 2 })),
      previous: last.at(-1) ?? null,
      next: null,
    };
  }
  const before = dates.filter((d) => d < selected);
  const after = dates.filter((d) => d > selected);
  let left = Math.min(3, before.length);
  let right = Math.min(3, after.length);
  left = Math.min(before.length, left + (3 - right));
  right = Math.min(after.length, right + (3 - Math.min(3, before.length)));
  const lefts = before.slice(before.length - left);
  const rights = after.slice(0, right);
  /* Rank by distance from the selected day, alternating sides so the three shown cells of a phone are
     the day before, the day and the day after whenever both sides have one. */
  const ranked: string[] = [];
  for (let i = 0; i < Math.max(lefts.length, rights.length); i += 1) {
    const l = lefts[lefts.length - 1 - i];
    const r = rights[i];
    if (l) ranked.push(l);
    if (r) ranked.push(r);
  }
  const farOf = (date: string): 1 | 2 | null => {
    const rank = ranked.indexOf(date);
    return rank < 2 ? null : rank < 4 ? 1 : 2;
  };
  return {
    cells: [...lefts, selected, ...rights].map((date) => ({
      date,
      current: date === selected,
      today: date === today,
      far: date === selected ? null : farOf(date),
    })),
    previous: before[before.length - 1] ?? null,
    next: after[0] ?? null,
  };
}

/** "8 games" / "1 game" / "No games". */
export function dayCountWords(games: ReadonlyArray<unknown>): string {
  return games.length === 0 ? 'No games' : `${games.length} ${gameWord(games.length)}`;
}
