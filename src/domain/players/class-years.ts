/**
 * Grades and graduating classes: the class a grade means in a season, and whether a class year a page states agrees with
 * a roster row. One rule for a player's recruiting pages (src/domain/players/row-profiles.ts), her club ties and her
 * commitment (src/domain/players/roster-join.ts).
 */

/** Grades 9 to 12 as MaxPreps prints them. */
export const GRADE_CLASSES = ['Fr.', 'So.', 'Jr.', 'Sr.'] as const;

/** The graduation year of a player in `grade` during `season`: in "26-27" a senior is class of 2027. */
export function classOf(season: string, grade: number): number {
  const m = /^(\d{2})-(\d{2})$/.exec(season);
  if (!m) throw new Error(`src/domain/players/class-years.ts: cannot read season "${season}"`);
  return 2000 + Number(m[2]) + (12 - grade);
}

/** What is read from a row (src/domain/players/roster-row.ts MergedPlayer): its grade and its recorded conflicts. */
export type GradedRow = { grade: number | null; conflicts: readonly { field: string; other: string; listBehind: boolean }[] };

/**
 * The list of record's own grade for a row that shows a corrected one (a `listBehind` conflict): last season's,
 * a grade below what the row shows. null for every other row.
 */
export function listBehindGrade(p: Pick<GradedRow, 'conflicts'>): number | null {
  const c = p.conflicts.find((x) => x.field === 'grade' && x.listBehind);
  return c ? Number(c.other) : null;
}

/** The grade a row shows, which is the one the recruiting pages read its class year from. */
export function effectiveGrade(p: Pick<GradedRow, 'grade'>): number | null {
  return p.grade;
}

/** The class a row's player graduates with; null without a grade. */
export function effectiveClassOf(season: string, p: Pick<GradedRow, 'grade'>): number | null {
  return p.grade === null ? null : classOf(season, p.grade);
}

/**
 * Whether a class year a source states agrees with a row: true for a row with no grade, else when it is the
 * class of the grade the row shows or, for a row whose list of record is a season behind (`listBehind`), the
 * class that list's own grade would mean: a page that copies the roster is not wrong about who she is.
 */
export function classYearAgrees(season: string, p: GradedRow, stated: number): boolean {
  if (p.grade === null) return true;
  if (stated === classOf(season, p.grade)) return true;
  const behind = listBehindGrade(p);
  return behind !== null && stated === classOf(season, behind);
}
