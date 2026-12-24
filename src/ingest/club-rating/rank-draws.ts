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
function normalDraws(random: () => number): () => number {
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

/** Per age group: club → its rank in each draw. */
export type RankDraws = Record<RatingAge, Map<string, number[]>>;

/**
 * Ranks each age group's `rankable` clubs in `draws` draws of every strength at once, given the season's games and its
 * priors (§64.3). A draw is exact for the model, but that a club whose championship side has played keeps the best named
 * team the fit found (§76.3): each margin is shaken by its own noise and each parameter's prior mean by its prior's, and
 * the season is solved again. Each draw ranks clubs by the rating they are listed by, so a range is
 * about today: how far a championship side that has not played will stand from what its club's depth expects is not in
 * it (§65), though it is in a game's odds (forecastGames). `ratingOf` ranks by another reading of a club's level.
 */
export function drawRanks(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors,
  rankable: Readonly<Record<RatingAge, ReadonlySet<string>>>,
  draws: number,
  seed: number,
  p: RatingParams = DEFAULT_PARAMS,
  ratingOf: (club: ClubLevel) => number = (c) => c.rating,
): RankDraws {
  const d = design(games, resolver, p);
  const { sys, x: full } = solveSeason(d, priors, p);
  const levels = levelReader(d, priors, p);
  const margins = marginsOf(d);
  const normal = normalDraws(seededRandom(seed));
  const sd = Math.sqrt(p.strengthVar);
  const ranks = Object.fromEntries(RATING_AGES.map((age) => [age, new Map<string, number[]>()])) as RankDraws;
  for (let r = 0; r < draws; r++) {
    // A game that weighs nothing says nothing, so it has no noise to draw (its variance would be infinite).
    const y = margins.map((m, i) => (d.rows[i]!.w === 0 ? m : m + (sd / Math.sqrt(d.rows[i]!.w)) * normal()));
    const means = sys.mean.map((m, i) => m + (sd / Math.sqrt(sys.penalty[i]!)) * normal());
    // Within a hundredth of a goal of the exact solution, where a draw itself moves a strength by half a goal.
    const drawn = levels(solveNormal(sys.apply, sys.diagonal, sys.rhs(y, means), full, 1e-4));
    for (const age of RATING_AGES) {
      drawn
        .filter((c) => c.age === age && rankable[age].has(c.club))
        .map((c) => ({ club: c.club, rating: ratingOf(c) }))
        .sort((a, b) => b.rating - a.rating)
        .forEach((c, i) => {
          if (!ranks[age].has(c.club)) ranks[age].set(c.club, []);
          ranks[age].get(c.club)!.push(i + 1);
        });
    }
  }
  return ranks;
}

/** The q-quantile (0..1) of a list, by the nearest-rank method. */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]!;
}
