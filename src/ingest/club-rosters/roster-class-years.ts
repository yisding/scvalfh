/** What a club team's birth years and a season say about its players' class years. */

/**
 * The class years a team's birth years admit. California's school-entry cutoff is September 1, so a
 * player born in 2008 is in the class of 2026 (January-August) or 2027 (September-December):
 * [2008, 2009] admits 2026 through 2028.
 */
export function birthYearClassYears(birthYears: readonly number[]): { first: number; last: number } {
  return { first: Math.min(...birthYears) + 18, last: Math.max(...birthYears) + 19 };
}

/**
 * Whether a class year is one of a team's birth years can be in: some listed year is the class year
 * less 18 or less 19 (the September 1 cutoff). Each year is checked on its own, so a team listed
 * [2008, 2011] admits 2026, 2027, 2029 and 2030 and not 2028, which no listed year gives.
 */
export function birthYearsAdmit(birthYears: readonly number[], classYear: number): boolean {
  return birthYears.some((y) => classYear - y === 18 || classYear - y === 19);
}

/** The class years in high school during a season: "26-27" is 2027 (seniors) through 2030 (freshmen). */
export function seasonClassYears(season: string): { first: number; last: number } {
  const m = /^(\d{2})-(\d{2})$/.exec(season);
  if (!m) throw new Error(`src/ingest/club-rosters/roster-class-years.ts: cannot read season "${season}"`);
  const first = 2000 + Number(m[2]);
  return { first, last: first + 3 };
}

/**
 * The birth years an ECNL team's name gives: "Bay Area Surf ECNL G2009/10" is [2009, 2010], "Union FC ECNL
 * RL G 2008/09" and "Diablo Valley Futbol Club ECNL RL G07/08" read the same way, and a single year
 * ("G2012") is [2012]; null when the name gives none.
 */
export function birthYearsFromTeamName(teamName: string): number[] | null {
  const m = /\bG ?((?:20)?\d{2})(?:\/(\d{2}))?\b/.exec(teamName);
  if (!m) return null;
  const first = Number(m[1].length === 2 ? `20${m[1]}` : m[1]);
  if (m[2] === undefined) return [first];
  const second = 2000 + Number(m[2]);
  return second === first + 1 ? [first, second] : null;
}
