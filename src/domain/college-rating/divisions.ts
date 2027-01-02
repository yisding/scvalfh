/** The NCAA's three divisions, as the college field hockey ranking has them (DESIGN §83). */

export const DIVISIONS = ['d1', 'd2', 'd3'] as const;
export type Division = (typeof DIVISIONS)[number];

/** 'D-I': the name on a button, in a table and beside a school. */
export const DIVISION_LABEL: Readonly<Record<Division, string>> = { d1: 'D-I', d2: 'D-II', d3: 'D-III' };
