/** The volleyball club rating's constants (docs/design/volleyball-rating.md): what each does, and the values chosen for it. */

export interface VolleyballParams {
  /** A match counts as its mean margin a set, in points, and never as more than this many. */
  cap: number;
  /**
   * How hard each part of a team's strength is pulled to its expectation, in matches' worth of evidence: the team's own
   * part, its club's, and its club's at one age. A smaller number lets the part move further.
   */
  pull: { team: number; club: number; clubAge: number };
  /** The pull on what every team shares: an age group's level and what a club's second, third or later team gives up. */
  sharedPull: number;
  /** How much of last season's parts this season expects: the club's, the club's at an age (now a year older), the team's. */
  carry: { club: number; clubAge: number; team: number };
  /** How many points a set below the team above it a club's next team is expected to be, down to its fourth. */
  nextTeam: number;
  /** The same for a team of no known club, against an average one. */
  noClub: number;
  /** The chance of winning: 1 / (1 + e^-x), x = `steepness` × the expected margin / √(1 + `doubt` × the strengths' variance). */
  steepness: number;
  doubt: number;
  /** One match's own variance, in points a set squared: what turns the fit's variances into points. */
  matchVar: number;
  /** Matches a club's best team needs this season for the club to be ranked. */
  minMatches: number;
}

/** Chosen on 2024-25 and 2025-26 by the forward-chain test: each day predicted from the days before it. */
export const DEFAULT_PARAMS: VolleyballParams = {
  cap: 18,
  pull: { team: 0.8, club: 0.4, clubAge: 8 },
  sharedPull: 0.05,
  carry: { club: 0.9, clubAge: 0.6, team: 0.5 },
  nextTeam: 1.2,
  noClub: 1,
  steepness: 0.4,
  doubt: 2,
  matchVar: 33,
  minMatches: 6,
};
