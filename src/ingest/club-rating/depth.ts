/**
 * A club's depth (§60, §64.2, §66). Its championship side is the best of its teams, so it is expected above the club's
 * average team by `depthSpread` × the expected largest of k standard normal draws, k being the depth: the teams the club
 * fielded at its two deepest events of the age group that season, averaged. A club seen with one team at a time has none.
 * An indoor event a club or a company runs is no showing (RatedEvent.noDepth, §81.2).
 */

import type { RatingParams } from './params';

/** EXPECTED_BEST[k]: the expected largest of k standard normal draws. */
const EXPECTED_BEST = [0, 0, 0.564, 0.846, 1.029, 1.163, 1.267, 1.352, 1.424, 1.485, 1.539, 1.586, 1.629];

/**
 * How far above a club's average team its best of `depth` teams is expected to be, in spreads (§60): 0 for one team. A
 * depth between two whole numbers (indoor teams count for less than one, §64.2) is read between their values.
 */
export function expectedBest(depth: number): number {
  const k = Math.min(EXPECTED_BEST.length - 1, Math.max(1, depth));
  const below = Math.floor(k);
  const at = EXPECTED_BEST[below]!;
  return k === below ? at : at + (k - below) * (EXPECTED_BEST[below + 1]! - at);
}

/** How many teams a club fielded at one event of the age group (championship sides apart). */
export interface Showing {
  event: string;
  surface: 'outdoor' | 'indoor';
  teams: number;
}

const showingDepth = (s: Showing | undefined, p: RatingParams) => (s === undefined ? 1 : Math.max(1, s.teams * (s.surface === 'indoor' ? p.indoorTeam : 1)));

/** A club's showings, deepest first, counted in outdoor teams; events of one depth by name, so a rebuild is identical. */
export function deepestFirst(showings: readonly Showing[], p: RatingParams): Showing[] {
  return [...showings].sort((a, b) => showingDepth(b, p) - showingDepth(a, p) || b.teams - a.teams || (a.event < b.event ? -1 : 1));
}

/**
 * A club's depth in outdoor teams (§64.2, §66): its deepest event and its second, weighed by `secondEvent`. A second it
 * has not played is one team, as one it played with one team is: depth has to be shown twice, and going to more events
 * never adds to it by itself.
 */
export function depthOf(showings: readonly Showing[] | undefined, p: RatingParams): number {
  const [first, second] = deepestFirst(showings ?? [], p);
  return (1 - p.secondEvent) * showingDepth(first, p) + p.secondEvent * showingDepth(second, p);
}

/** What a club's depth lifts its championship side by, in goals. */
export const lift = (showings: readonly Showing[] | undefined, p: RatingParams) => p.depthSpread * expectedBest(depthOf(showings, p));
