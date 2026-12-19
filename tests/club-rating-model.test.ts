/**
 * The national club rating's model and identity rules (DESIGN §52), on made-up games: what a side is, how a club's
 * rating is read, the margin cap, the age-up prior and the resampling (scripts/lib/club-rating/model.ts, identity.ts).
 */

import { describe, expect, it } from 'vitest';

import type { RatingIdentity } from '../lib/club-rating/schema';
import type { RatedGame } from '../scripts/lib/club-rating/games';
import { makeResolver, matchText } from '../scripts/lib/club-rating/identity';
import {
  DEFAULT_PARAMS,
  fitRatings,
  priorFrom,
  quantile,
  resampleRanks,
  seededRandom,
  sideOf,
  solveSpd,
  type Fit,
} from '../scripts/lib/club-rating/model';
import { previousSeason, rccDivisions, seasonOf } from '../scripts/lib/club-rating/events';

const club = (slug: string, match: string[], extra: Partial<RatingIdentity['clubs'][number]> = {}) => ({
  slug,
  name: slug,
  state: 'PA',
  match,
  usafh: [],
  ...extra,
});

const identity: RatingIdentity = {
  checkedOn: '2026-12-19',
  sources: [{ url: 'https://example.com/', what: 'test' }],
  clubs: [
    club('alpha', ['alpha']),
    club('bravo', ['bravo']),
    club('charlie', ['charlie']),
    club('delta', ['delta']),
    club('rush', ['rush']),
    club('vcrd', ['vcrd']),
    club('rush-devils', ['rush devils'], { joint: { members: ['rush', 'vcrd'], together: true, note: 'joint' } }),
    club('next-md', ['next level']),
    club('next-pa', ['next level pa', 'next level-pa']),
  ],
  teams: [
    { name: 'Next Level Blue (PA)', club: 'next-pa' },
    { name: 'Mystery', club: null },
  ],
};
const resolver = makeResolver(identity);

function game(event: string, a: string, b: string, ga: number, gb: number, role: RatedGame['role'] = 'showcase'): RatedGame {
  return { event, role, season: '2025-26', age: 'u16', date: '2025-12-01', teams: [a, b], score: [ga, gb] };
}

describe('which club a team is', () => {
  it('strips a leading age token, the asterisk and case before matching', () => {
    expect(matchText('U 16 Saints Hockey Rocks')).toBe('saints hockey rocks');
    expect(matchText('U14 Gateway Red Stars')).toBe('gateway red stars');
    expect(matchText('Blue Star U14*')).toBe('blue star u14');
  });

  it('takes the longest prefix, at a word boundary', () => {
    expect(resolver.resolve('Next Level-PA U14').club).toBe('next-pa');
    expect(resolver.resolve('Next Level u16 Grey').club).toBe('next-md');
    expect(resolver.resolve('Alphabet U16').club).toBeNull();
  });

  it('lets a teams entry overrule a prefix, including to no club', () => {
    expect(resolver.resolve('Next Level Blue (PA)')).toEqual({ club: 'next-pa', via: 'team', matched: 'next-pa' });
    expect(resolver.resolve('Mystery')).toEqual({ club: null, via: 'team', matched: null });
  });

  it('gives a member of a joint squad ranked together to the squad', () => {
    expect(resolver.resolve('RUSH')).toEqual({ club: 'rush-devils', via: 'prefix', matched: 'rush' });
    expect(resolver.resolve('VCRD').club).toBe('rush-devils');
    expect(resolver.resolve('Rush Devils (Liberty)').club).toBe('rush-devils');
  });
});

describe('sides', () => {
  it('make one championship side of a club across its regional and national entries', () => {
    const rcc = game('rcc-x', 'Rush Devils', 'Alpha', 1, 0, 'championship');
    const ncc = game('ncc-x', 'Rush Devils (Liberty)', 'Bravo', 1, 0, 'championship');
    expect(sideOf(rcc, 'Rush Devils', resolver).side).toBe(sideOf(ncc, 'Rush Devils (Liberty)', resolver).side);
  });

  it('keep every showcase team apart, and a team no club claims to itself', () => {
    const g = game('ss', 'Alpha U16 1', 'Alpha U16 2', 0, 0);
    expect(sideOf(g, 'Alpha U16 1', resolver).side).not.toBe(sideOf(g, 'Alpha U16 2', resolver).side);
    expect(sideOf(g, 'Alpha U16 1', resolver).club).toBe('alpha');
    expect(sideOf(game('ss', 'Mystery', 'Alpha', 0, 1), 'Mystery', resolver)).toMatchObject({ attached: false, club: 'team:ss:Mystery' });
  });
});

describe('the fit', () => {
  const chain = [game('e', 'Alpha', 'Bravo', 2, 0), game('e', 'Bravo', 'Charlie', 2, 0), game('e', 'Charlie', 'Delta', 2, 0)];

  it('orders a chain of wins', () => {
    const fit = fitRatings(chain, resolver);
    const order = [...fit.clubs.values()].sort((a, b) => b.rating - a.rating).map((c) => c.club);
    expect(order).toEqual(['alpha', 'bravo', 'charlie', 'delta']);
  });

  it('caps a margin at five goals', () => {
    const big = fitRatings([game('e', 'Alpha', 'Bravo', 12, 0)], resolver);
    const five = fitRatings([game('e', 'Alpha', 'Bravo', 5, 0)], resolver);
    expect(big.clubs.get('alpha')!.rating).toBeCloseTo(five.clubs.get('alpha')!.rating, 10);
  });

  it('reads a level score as a draw', () => {
    const fit = fitRatings([game('e', 'Alpha', 'Bravo', 1, 1)], resolver);
    expect(fit.clubs.get('alpha')!.rating).toBeCloseTo(fit.clubs.get('bravo')!.rating, 10);
  });

  it('rates a club by its best side, and keeps the weaker side apart', () => {
    const games = [game('ss', 'Alpha U16 1', 'Bravo', 0, 5), game('ss', 'Alpha U16 2', 'Bravo', 5, 0), game('ss', 'Charlie', 'Bravo', 0, 0)];
    const alpha = fitRatings(games, resolver).clubs.get('alpha')!;
    expect(alpha.sides.map((s) => s.teams[0])).toEqual(['Alpha U16 2', 'Alpha U16 1']);
    expect(alpha.rating).toBe(alpha.sides[0]!.strength);
    expect(alpha.sides[0]!.strength - alpha.sides[1]!.strength).toBeGreaterThan(2);
  });

  it('pulls a club toward its prior', () => {
    const even = [game('e', 'Alpha', 'Bravo', 0, 0)];
    const fit = fitRatings(even, resolver, new Map([['alpha', 2]]));
    expect(fit.clubs.get('alpha')!.rating).toBeGreaterThan(fit.clubs.get('bravo')!.rating);
  });

  it('solves a positive-definite system', () => {
    const x = solveSpd(new Float64Array([4, 2, 2, 3]), new Float64Array([2, 1]), 2);
    expect(x[0]).toBeCloseTo(0.5, 12);
    expect(x[1]).toBeCloseTo(0, 12);
  });
});

describe('the age-up prior', () => {
  const fitOf = (effects: Record<string, number>): Fit => ({
    clubs: new Map(
      Object.entries(effects).map(([c, effect]) => [c, { club: c, attached: true, effect, rating: effect, games: 5, events: ['e'], sides: [] }]),
    ),
  });

  it('builds U-16 from old U-16 and U-14, U-19 from old U-19 and U-16, U-14 from old U-14', () => {
    const p = { ...DEFAULT_PARAMS, priorShrink: { u14: 0.5, u16: 0.5, u19: 0.5 } };
    const prior = priorFrom({ u14: fitOf({ alpha: 2 }), u16: fitOf({ alpha: 4, bravo: 2 }), u19: fitOf({ bravo: 6 }) }, p);
    expect(prior.u14.get('alpha')).toBe(1);
    expect(prior.u16.get('alpha')).toBe(1.5);
    expect(prior.u16.get('bravo')).toBe(1);
    expect(prior.u19.get('alpha')).toBe(2);
    expect(prior.u19.get('bravo')).toBe(2);
  });
});

describe('resampling', () => {
  const games = [
    game('e', 'Alpha', 'Bravo', 3, 0),
    game('e', 'Bravo', 'Charlie', 1, 0),
    game('f', 'Charlie', 'Delta', 2, 1),
    game('f', 'Alpha', 'Delta', 4, 0),
  ];
  const rankable = new Set(['alpha', 'bravo', 'charlie', 'delta']);

  it('is the same for the same seed', () => {
    const a = resampleRanks(games, resolver, new Map(), rankable, 20, 7);
    const b = resampleRanks(games, resolver, new Map(), rankable, 20, 7);
    expect([...a.ranks]).toEqual([...b.ranks]);
    expect(a.ranks.get('alpha')!.length).toBeGreaterThan(0);
  });

  it('draws from a seeded generator and reads quantiles by nearest rank', () => {
    const r1 = seededRandom(1);
    const r2 = seededRandom(1);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
    expect(quantile([5, 1, 3, 2, 4], 0.1)).toBe(1);
    expect(quantile([5, 1, 3, 2, 4], 0.9)).toBe(5);
    expect(quantile([5, 1, 3, 2, 4], 0.5)).toBe(3);
  });
});

describe('seasons and the regional files', () => {
  it('runs a season from August 1 to July 31', () => {
    expect(seasonOf('2026-07-31')).toBe('2025-26');
    expect(seasonOf('2026-08-01')).toBe('2026-27');
    expect(seasonOf('2027-01-23')).toBe('2026-27');
    expect(previousSeason('2026-27')).toBe('2025-26');
    expect(previousSeason('2000-01')).toBe('1999-00');
  });

  it('reads a regional file’s age groups from its id', () => {
    expect(rccDivisions('rcc-region-3-u14-2026')).toEqual({ 'U-14 Girls': 'u14' });
    expect(rccDivisions('rcc-region-7-u14-u19-2026')).toEqual({ 'U-14 Girls': 'u14', 'U-19 Girls': 'u19' });
    expect(Object.values(rccDivisions('rcc-region-9-2026'))).toEqual(['u14', 'u16', 'u19']);
  });
});
