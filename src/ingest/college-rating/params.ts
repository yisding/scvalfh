/**
 * The constants of the college rating (DESIGN §83.2, which says how each was chosen and
 * on which seasons). A change to one changes every team's number: run `pnpm build-college-rating --check` first.
 */
export interface CollegeParams {
  /** A margin counts up to this many goals either way. */
  marginCap: number;
  /** How hard a team is pulled toward its division's average in its first season here, in games' worth. */
  startWeight: number;
  /** How hard a team is pulled toward where the season before left it, in games' worth. */
  carryWeight: number;
  /** The share of its distance from its division's average that a team starts the next season with. */
  carryover: number;
  /** Elo points a goal: with them the difference between two ratings gives the chance to win on the Elo scale. */
  eloPerGoal: number;
  /** The variance of one game's margin about what the two teams are expected to do, in goals squared. */
  gameVariance: number;
}

export const COLLEGE_PARAMS: CollegeParams = {
  marginCap: 7,
  startWeight: 0.25,
  carryWeight: 4,
  carryover: 1,
  eloPerGoal: 175,
  gameVariance: 3,
};
