/**
 * How sure a rank is (§64.3). The pulls of the fit are a prior, so the fit is the middle of a distribution over every strength
 * at once, with covariance `strengthVar` × the inverse of the normal equations; a rank range is read from ranks in draws of
 * it. A club with few games, or one starting from last season alone, is as unsure as it should be.
 */

import type { RatingAge } from '../../domain/club-rating/rated-event';
import { RATING_AGES } from '../../domain/club-rating/rated-event';
import type { SeasonPriors } from './equations';
import { design, marginsOf } from './equations';
import type { ClubLevel } from './fit';
import { levelReader, solveSeason } from './fit';
import type { RatedGame } from './games';
import type { Resolver } from './identity';
import type { RatingParams } from './params';
import { DEFAULT_PARAMS } from './params';
import { solveNormal } from './solve-normal';

/** A small seeded generator (mulberry32), so a rating file is the same every time it is built. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two independent standard normal draws a call (Box-Muller), one at a time. */
export function normalDraws(random: () => number): () => number {
  let spare: number | undefined;
  return () => {
    if (spare !== undefined) {
      const z = spare;
      spare = undefined;
      return z;
    }
    const radius = Math.sqrt(-2 * Math.log(1 - random()));
    const angle = 2 * Math.PI * random();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

/** Per age group: club → its rating, unrounded: the fit's, or one draw's. */
export type AgeRatings = Readonly<Record<RatingAge, ReadonlyMap<string, number>>>;

/** Per age group: club → its rank in each draw. */
export type RankDraws = Record<RatingAge, Map<string, number[]>>;

/**
 * Each age group's `rankable` clubs' ratings in `draws` draws of every strength at once, given the season's games and its
 * priors (§64.3). A draw is exact for the model, but that a club whose championship side has played keeps the best named
 * team the fit found (§76.3): each margin is shaken by its own noise and each parameter's prior mean by its prior's, and
 * the season is solved again. Each draw reads a club by the rating it is listed by, so a range is
 * about today: how far a championship side that has not played will stand from what its club's depth expects is not in
 * it (§65), though it is in a game's odds (forecastGames). `ratingOf` takes another reading of a club's level. The age
 * groups of a draw are one draw, so what is read from several together (an overall place, §78) is as unsure as they are.
 */
export function* drawRatings(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors,
  rankable: Readonly<Record<RatingAge, ReadonlySet<string>>>,
  draws: number,
  seed: number,
  p: RatingParams = DEFAULT_PARAMS,
  ratingOf: (club: ClubLevel) => number = (c) => c.rating,
): Generator<AgeRatings> {
  const d = design(games, resolver, p);
  const { sys, x: full } = solveSeason(d, priors, p);
  const levels = levelReader(d, priors, p);
  const margins = marginsOf(d);
  const normal = normalDraws(seededRandom(seed));
  const sd = Math.sqrt(p.strengthVar);
  for (let r = 0; r < draws; r++) {
    // A game that weighs nothing says nothing, so it has no noise to draw (its variance would be infinite).
    const y = margins.map((m, i) => (d.rows[i]!.w === 0 ? m : m + (sd / Math.sqrt(d.rows[i]!.w)) * normal()));
    const means = sys.mean.map((m, i) => m + (sd / Math.sqrt(sys.penalty[i]!)) * normal());
    // Within a hundredth of a goal of the exact solution, where a draw itself moves a strength by half a goal.
    const drawn = levels(solveNormal(sys.apply, sys.diagonal, sys.rhs(y, means), full, 1e-4));
    yield Object.fromEntries(
      RATING_AGES.map((age) => [age, new Map(drawn.filter((c) => c.age === age && rankable[age].has(c.club)).map((c) => [c.club, ratingOf(c)]))]),
    ) as Record<RatingAge, Map<string, number>>;
  }
}

/** Club → its place, 1 the best; a tie goes by slug, so a rebuild is identical. Throws on a figure that is no number, which would sort by slug unseen. */
export function placesOf(overall: ReadonlyMap<string, number>): Map<string, number> {
  for (const [club, figure] of overall) if (!Number.isFinite(figure)) throw new Error(`club rating: ${club} is placed by ${figure}`);
  return new Map([...overall].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([club], i) => [club, i + 1]));
}

/** Each club's rank in each draw, per age group. */
export function ranksIn(drawn: Iterable<AgeRatings>): RankDraws {
  const ranks = Object.fromEntries(RATING_AGES.map((age) => [age, new Map<string, number[]>()])) as RankDraws;
  for (const ratings of drawn) {
    for (const age of RATING_AGES) {
      for (const [club, place] of placesOf(ratings[age])) (ranks[age].get(club) ?? ranks[age].set(club, []).get(club)!).push(place);
    }
  }
  return ranks;
}

/**
 * The likely places of a club that stands at `rank`, by its rank in each draw: the middle 80% of them, 10th percentile to
 * 90th, and the rank itself where a percentile leaves it out.
 */
export const likelyPlaces = (ranks: readonly number[], rank: number): [low: number, high: number] => [
  Math.min(quantile(ranks, 0.1), rank),
  Math.max(quantile(ranks, 0.9), rank),
];

/** The q-quantile (0..1) of a list, by the nearest-rank method. */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]!;
}
