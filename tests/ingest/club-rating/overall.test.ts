/**
 * A club's place over several age groups (src/ingest/club-rating/overall.ts, DESIGN §78), on made-up ratings: the figure
 * worked by hand, the two age groups it needs, the outdoor game it needs, and that no age group's scale or zero moves it.
 */

import { describe, expect, it } from 'vitest';

import type { RatedGame } from '../../../src/ingest/club-rating/games';
import { makeResolver } from '../../../src/ingest/club-rating/identity';
import { clubsOutdoors, overallPlaces, overallRanksIn, overallRatings, OVERALL_AGES, placesOf } from '../../../src/ingest/club-rating/overall';
import { likelyPlaces, type AgeRatings } from '../../../src/ingest/club-rating/rank-draws';
import type { RatingIdentity } from '../../../src/ingest/club-rating/rating-schema';

const ratings = (u14: Record<string, number>, u16: Record<string, number>, u19: Record<string, number>): AgeRatings => ({
  u14: new Map(Object.entries(u14)),
  u16: new Map(Object.entries(u16)),
  u19: new Map(Object.entries(u19)),
});

/**
 * Alpha, Bravo and Charlie are ranked at every age group: the yardstick. With k = √(2/3), their spreads are 2k, k and 3k
 * about 0, 10 and 6, so in spreads they stand
 *
 *            U-14   U-16   U-19   mean       × 2k, the mean spread
 *   Alpha     1/k      0   −1/k      0        0
 *   Bravo       0    1/k    1/k   2/(3k)      4/3
 *   Charlie  −1/k   −1/k      0  −2/(3k)     −4/3
 *   Delta       -    2/k   −1/k   1/(2k)      1
 *
 * and Echo, at U-14 alone, has no place.
 */
const FIVE = ratings({ alpha: 2, bravo: 0, charlie: -2, echo: 9 }, { alpha: 10, bravo: 11, charlie: 9, delta: 12 }, { alpha: 3, bravo: 9, charlie: 6, delta: 3 });
const everyone = new Set(['alpha', 'bravo', 'charlie', 'delta', 'echo']);

describe('an overall place', () => {
  it('is by the mean of a club’s standings among the clubs ranked at every age group, in their spreads', () => {
    const overall = overallRatings(FIVE, OVERALL_AGES.overall);
    expect(overall.get('alpha')).toBeCloseTo(0, 12);
    expect(overall.get('bravo')).toBeCloseTo(4 / 3, 12);
    expect(overall.get('charlie')).toBeCloseTo(-4 / 3, 12);
    expect(overall.get('delta')).toBeCloseTo(1, 12);
    expect([...overallPlaces(FIVE, 'overall', everyone)]).toEqual([['bravo', 1], ['delta', 2], ['alpha', 3], ['charlie', 4]]);
  });

  it('needs two age groups, and both of the high school ones in their own list', () => {
    expect(overallRatings(FIVE, OVERALL_AGES.overall).has('echo')).toBe(false);
    const juniors = ratings({ alpha: 1, bravo: 0, delta: 5, echo: 2 }, { alpha: 1, bravo: 0, charlie: 3, delta: 5, echo: 2 }, { alpha: 1, bravo: 0, charlie: 3, echo: 2 });
    expect(new Set(overallPlaces(juniors, 'overall', everyone).keys())).toEqual(new Set(['alpha', 'bravo', 'charlie', 'delta', 'echo']));
    expect(new Set(overallPlaces(juniors, 'hs', everyone).keys())).toEqual(new Set(['alpha', 'bravo', 'charlie', 'echo']));
  });

  it('keeps its order when an age group’s ratings are all shifted or scaled', () => {
    const order = (r: AgeRatings) => [...overallPlaces(r, 'overall', everyone).keys()];
    const moved = (f: (x: number) => number): AgeRatings => ({ ...FIVE, u16: new Map([...FIVE.u16].map(([club, x]) => [club, f(x)])) });
    expect(order(moved((x) => x + 100))).toEqual(order(FIVE));
    expect(order(moved((x) => x * 7))).toEqual(order(FIVE));
    expect(order(moved((x) => x / 7 - 3))).toEqual(order(FIVE));
  });

  it('goes by slug when two clubs are level', () => {
    expect([...placesOf(new Map([['bravo', 1], ['alpha', 1], ['charlie', 2]]))]).toEqual([['charlie', 1], ['alpha', 2], ['bravo', 3]]);
  });

  it('is nobody’s while too few clubs are ranked at every age group to measure the others against, or they are all level at one', () => {
    const [low, mid] = [{ alpha: -5, bravo: 0, charlie: 6 }, { alpha: -4, bravo: 1, charlie: 7 }];
    const first: Record<string, number>[] = [{}, { alpha: 1 }, { alpha: 1, bravo: 2 }];
    // As after a season's first events: a middle and a spread of none, one or two clubs.
    for (const u14 of first) expect([...overallPlaces(ratings(u14, low, mid), 'overall', everyone)]).toEqual([]);
    expect([...overallPlaces(ratings({ alpha: 1, bravo: 1, charlie: 1 }, low, mid), 'overall', everyone)]).toEqual([]);
    expect([...overallPlaces(ratings({}, low, mid), 'hs', everyone).keys()]).toEqual(['charlie', 'bravo', 'alpha']);
    expect(() => placesOf(new Map([['bravo', NaN], ['alpha', 1]]))).toThrow(/bravo is placed by NaN/);
  });

  it('leaves out a club that has only played indoors, which still counts in the yardstick', () => {
    const outdoors = new Set(['alpha', 'charlie', 'delta']);
    expect([...overallPlaces(FIVE, 'overall', outdoors)]).toEqual([['delta', 1], ['alpha', 2], ['charlie', 3]]);
  });
});

describe('its likely places', () => {
  it('come from each draw’s own places, the clubs it is among the same in every one', () => {
    const swapped = ratings({ alpha: 0, bravo: 2, charlie: -2 }, { alpha: 11, bravo: 10, charlie: 9 }, { alpha: 9, bravo: 3, charlie: 6 });
    const three = new Set(['alpha', 'bravo', 'charlie']);
    const ranks = overallRanksIn([FIVE, FIVE, swapped], 'overall', three);
    expect(Object.fromEntries(ranks)).toEqual({ bravo: [1, 1, 2], alpha: [2, 2, 1], charlie: [3, 3, 3] });
  });

  it('hold the place itself, where every percentile leaves it out', () => {
    expect(likelyPlaces([4, 5, 5, 6, 7], 9)).toEqual([4, 9]);
    expect(likelyPlaces([4, 5, 5, 6, 7], 2)).toEqual([2, 7]);
    expect(likelyPlaces([4, 5, 5, 6, 7], 5)).toEqual([4, 7]);
  });
});

describe('a game outdoors', () => {
  const identity: RatingIdentity = {
    checkedOn: '2026-12-19',
    sources: [{ url: 'https://example.com/', what: 'test' }],
    clubs: ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'].map((slug) => ({ slug, name: slug, state: 'PA', match: [slug], usafh: [] })),
    teams: [],
    events: {},
  };
  const game = (role: RatedGame['role'], ...teams: [string, string]): RatedGame => ({ event: role, role, season: '2025-26', age: 'u16', date: '2025-12-01', teams, score: [1, 0] });

  it('is a championship’s, a showcase’s or a 7v7 one; a festival’s, an indoor event’s and a co-ed division’s are not', () => {
    const played = [
      game('championship', 'Alpha', 'Nobody'),
      game('small', 'Bravo U14', 'Alpha'),
      game('showcase', 'Charlie Red', 'Alpha'),
      game('festival', 'Delta', 'Alpha'),
      game('indoor', 'Echo', 'Alpha'),
      game('coed', 'Foxtrot', 'Alpha'),
    ];
    expect(clubsOutdoors(played, makeResolver(identity))).toEqual(new Set(['alpha', 'bravo', 'charlie']));
  });
});
