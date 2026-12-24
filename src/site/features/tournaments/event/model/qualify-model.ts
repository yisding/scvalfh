/**
 * Where a team stands on the way to the National Indoor Tournament, for a team's card and pages. ../qualify-view.ts
 * decides it.
 */

export type QualifyState = 'qualified' | 'out' | 'open';

export interface QualifyModel {
  state: QualifyState;
  /** Whether USA Field Hockey's own list says so (true), or only the results do so far (false). */
  official: boolean;
  /**
   * How it was settled: '1st in Pool A', 'Won the 2nd v 3rd crossover, 4–1 v FDL U19 White', 'Lost the 2nd v 3rd crossover,
   * 2–3 v IFHCK Phoenix', '4th in Pool E'. While open: null, or why the results do not say.
   */
  how: string | null;
}
