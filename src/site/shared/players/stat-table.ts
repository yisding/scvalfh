/**
 * A table of player stats, and the figures its cells print: shared by the team page, the game page and /leaders, so a
 * rate is worked out and rounded one way.
 */

export interface StatColumn {
  key: string;
  /** The column head: "G". */
  label: string;
  /** What a screen reader hears, and the legend spells out: "Goals". */
  title: string;
}

export interface StatRow {
  key: string;
  name: string;
  /** The player's roster row on the team page (`#player-jane-doe`), where the line joins one. */
  href?: string;
  /** That row's grade and position ("Junior", "Midfield"), only the ones it has. */
  facts?: string[];
  jersey: string | null;
  /** One per column; null prints as a dash. */
  values: Array<number | null>;
  /**
   * What each cell prints, where that is not the value rounded to a whole number: a per-game figure or a
   * percentage to one decimal ('14.2'), or a made-attempted pair ('3-6'). Absent where every cell is a count.
   */
  texts?: Array<string | null>;
  /** Some of these numbers come from a game note, not the stats sheet. */
  noted: boolean;
}

export interface StatTable {
  columns: StatColumn[];
  rows: StatRow[];
}

/** Whole numbers as they are; minutes rounded, since the column is a count of minutes. */
export function statText(value: number | null): string | null {
  return value === null ? null : String(Math.round(value));
}

/** "91.2%" — saves over shots that had to be saved (saves + goals against). */
export function savePercent(saves: number, goalsAgainst: number): string | null {
  const faced = saves + goalsAgainst;
  return faced > 0 ? `${((saves / faced) * 100).toFixed(1)}%` : null;
}

/** One decimal, as a stat table prints a rate: '14.2', '0.0'. */
export function oneDecimal(value: number): string {
  return value.toFixed(1);
}

/** A hitting percentage as volleyball prints it: '.214', '-.050', '1.000'. */
export function threeDecimals(value: number): string {
  const text = Math.abs(value).toFixed(3);
  const shown = text.startsWith('0') ? text.slice(1) : text;
  return value < 0 && Number(text) !== 0 ? `-${shown}` : shown;
}
