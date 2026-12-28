/**
 * The national club rating's parameters (DESIGN §52, revised in §53): what each does to a season's fit, and the values chosen for it.
 */

import type { RatingAge } from '../../domain/club-rating/rated-event';

export interface RatingParams {
  /** Margins above this many goals count as this many. */
  cap: number;
  lambdaProgram: number;
  lambdaClub: number;
  lambdaSide: number;
  /** An indoor game's weight against an outdoor one's 1. */
  indoorWeight: number;
  /** A National Indoor Festival game's weight against an outdoor one's 1 (§55.3). */
  festivalWeight: number;
  /** How far last season's club effect carries into this season's prior, per age group (§51.5, §53.5). */
  priorShrink: Record<RatingAge, number>;
  /** Games a club needs this season, in the age group, to be ranked. */
  minGames: number;
  /** The spread of a club's teams around its effect, in goals: what a club's depth lifts its championship side by (§60). */
  depthSpread: number;
  /** What one indoor team counts for in a club's depth, against an outdoor team's 1 (§64.2). */
  indoorTeam: number;
  /** How much of a club's depth its second-deepest event decides, the deepest deciding the rest (§66). */
  secondEvent: number;
  /** The pull toward 0 of a named team's own level, shared by its sides at every event of a surface (§61); 0 for no such term. */
  lambdaTeam: number;
  /**
   * The pull toward last season's value of what a label means at a club (§76.2): a colour, number or word its teams carry at every
   * age group and surface (labels.ts); 0 for no such term. `lambdaMark` is the same of a number or colour at any club.
   */
  lambdaLabel: number;
  lambdaMark: number;
  /** How much of what a club's best named team stands above the club its championship side is expected to, beside its depth's lift (§76.3). */
  bestTeam: number;
  /** How much of what a club's championship sides stood above expectation last season is expected of them again (§76.4). */
  surplusCarry: number;
  /** How far below its club's level a 7v7 side is expected to play where the club also has an eleven, in goals (§70.3). */
  reserve: number;
  /** How far below its club's level a team in a lower flight is expected to play where the club has one in the top flight, in goals (§81.8). */
  lowerFlight: number;
  /** What a forecast margin and its variance are multiplied by where pools were drawn by strength (§72.2); it moves odds, never a rating. */
  seededMargin: number;
  /** The variance of a strength per unit of the normal equations' inverse, in goals squared (§64.3). */
  strengthVar: number;
  /** A game's own variance, in goals squared, whatever the two strengths (§64.4); a co-ed indoor game's is a festival's (§70.2). */
  gameVar: { outdoor: number; indoor: number; festival: number; small: number };
  /** A margin this near level, in goals, is a draw (§64.4). */
  drawMargin: number;
}

/**
 * Chosen on 2024-25 to 2026-27 by the forward-chain test (§53, §60, §64, §66, §70, §76): each event predicted from the games before
 * it. The labels' and best team's were then judged once on 2023-24's games, which had chosen nothing, and the surplus's on
 * 2024-25's championships, the first that 2023-24 could carry one into (§76.5).
 */
export const DEFAULT_PARAMS: RatingParams = {
  cap: 5,
  lambdaProgram: 3,
  lambdaClub: 3,
  lambdaSide: 1,
  indoorWeight: 1,
  festivalWeight: 0.25,
  priorShrink: { u14: 1, u16: 1, u19: 1 },
  minGames: 4,
  depthSpread: 3,
  indoorTeam: 0.8,
  secondEvent: 0.5,
  lambdaTeam: 1,
  lambdaLabel: 2,
  lambdaMark: 10,
  bestTeam: 0.4,
  surplusCarry: 0.4,
  reserve: 1,
  lowerFlight: 1.5,
  seededMargin: 0.8,
  strengthVar: 1,
  gameVar: { outdoor: 3.1, indoor: 4.7, festival: 27, small: 10 },
  drawMargin: 0.4,
};
