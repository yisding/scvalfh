/** The school year's words; anything else is printed as its number. */
export const GRADE_WORDS = { 9: 'Freshman', 10: 'Sophomore', 11: 'Junior', 12: 'Senior' } as const;

/** 'Freshman' … 'Senior' for grades 9-12, 'Grade 8' otherwise (the roster and the club pages). */
export function gradeWord(grade: number): string {
  return GRADE_WORDS[grade as keyof typeof GRADE_WORDS] ?? `Grade ${grade}`;
}
