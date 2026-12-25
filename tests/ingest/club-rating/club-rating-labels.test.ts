/**
 * What a club calls a team, and what is expected of its championship side (DESIGN §76), on made-up games: a label's level and a
 * number's or colour's (labels.ts), the club's best named team, and last season's surplus carried over (src/ingest/club-rating/).
 */

import { describe, expect, it } from 'vitest';

import type { RatingIdentity } from '../../../src/ingest/club-rating/rating-schema';
import type { RatedGame } from '../../../src/ingest/club-rating/games';
import { makeResolver } from '../../../src/ingest/club-rating/identity';
import { labelOfRest, labelReader } from '../../../src/ingest/club-rating/labels';
import { DEFAULT_PARAMS, type RatingParams } from '../../../src/ingest/club-rating/params';
import { fitSeason, priorFrom } from '../../../src/ingest/club-rating/fit';
import { forecastGames, predictStrength } from '../../../src/ingest/club-rating/forecast';
import type { SeasonPriors } from '../../../src/ingest/club-rating/equations';

const club = (slug: string) => ({ slug, name: slug, state: 'PA', match: [slug], usafh: [] });
const identity: RatingIdentity = {
  checkedOn: '2026-12-19',
  sources: [{ url: 'https://example.com/', what: 'test' }],
  clubs: ['alpha', 'bravo', 'charlie', 'delta'].map(club),
  teams: [],
  events: {},
};
const resolver = makeResolver(identity);
/** The model without the three terms, each of which a test then adds alone. */
const PLAIN: RatingParams = { ...DEFAULT_PARAMS, lambdaLabel: 0, lambdaMark: 0, bestTeam: 0, surplusCarry: 0 };
const none: SeasonPriors = { u14: new Map(), u16: new Map(), u19: new Map() };

const game = (event: string, a: string, b: string, ga: number, gb: number, extra: Partial<RatedGame> = {}): RatedGame => ({
  event,
  role: 'showcase',
  season: '2025-26',
  age: 'u16',
  date: '2025-12-01',
  teams: [a, b],
  score: [ga, gb],
  ...extra,
});

describe('labels', () => {
  it('keeps what is left of a name without its age group and filler', () => {
    expect(labelOfRest(' fhc u16 elite 1')).toEqual({ own: 'elite 1', mark: '1' });
    expect(labelOfRest(' 14u grey')).toEqual({ own: 'gray', mark: 'gray' });
    expect(labelOfRest(' fhc_b')).toEqual({ own: 'b', mark: '2' });
    expect(labelOfRest(' red ii (u-16 division 2)')).toEqual({ own: 'red 2', mark: '2' });
    expect(labelOfRest(' field hockey club')).toEqual({ own: '', mark: '' });
  });

  it('takes the longest prefix off a name', () => {
    expect(labelReader(['next level', 'next level pa'])('Next Level PA U16 Maize')).toEqual({ own: 'maize', mark: '' });
  });

  it('carries what a label meant to another age group and to the next season, and only when asked', () => {
    const p: RatingParams = { ...PLAIN, lambdaLabel: 2, lambdaMark: 10 };
    const soFar = [game('a', 'Alpha Ruby', 'Bravo', 4, 0), game('a', 'Alpha Onyx', 'Bravo', 0, 4)];
    const strength = (params: RatingParams, team: string, age: RatedGame['age'], next = false) => {
      const fit = fitSeason(soFar, resolver, none, params);
      const priors = next ? priorFrom(fit, params) : { ...none, [age]: new Map([['alpha', 0]]) };
      return predictStrength(next ? fitSeason([], resolver, priors, params) : fit, priors, game('b', team, 'Bravo', 0, 0, { age }), team, resolver)!;
    };
    expect(strength(p, 'Alpha U14 Ruby', 'u14')).toBeGreaterThan(strength(p, 'Alpha U14 Onyx', 'u14'));
    expect(strength(p, 'Alpha Ruby', 'u16', true)).toBeGreaterThan(strength(p, 'Alpha Onyx', 'u16', true));
    expect(strength(PLAIN, 'Alpha Ruby', 'u16', true)).toBe(strength(PLAIN, 'Alpha Onyx', 'u16', true));
  });

  it('reads a "1" of a club it has not met from the other clubs\'', () => {
    const p: RatingParams = { ...PLAIN, lambdaLabel: 2, lambdaMark: 10 };
    const soFar = [game('a', 'Alpha 1', 'Alpha 2', 0, 0), game('a', 'Alpha 1', 'Bravo 2', 4, 0), game('a', 'Bravo 1', 'Alpha 2', 4, 0)];
    const priors = { ...none, u16: new Map([['charlie', 0], ['delta', 0]]) };
    expect(forecastGames(soFar, [game('b', 'Charlie 1', 'Delta 2', 0, 0)], resolver, priors, p)[0]!.margin).toBeGreaterThan(0);
  });
});

describe('a championship side', () => {
  it('is expected higher the further its best named team stands above the club', () => {
    const soFar = [game('a', 'Alpha Ruby', 'Bravo', 5, 0), game('a', 'Alpha Onyx', 'Bravo', 0, 5), game('a', 'Charlie Ruby', 'Bravo', 1, 1), game('a', 'Charlie Onyx', 'Bravo', 0, 0)];
    const over = (bestTeam: number, slug: string) => {
      const c = fitSeason(soFar, resolver, none, { ...PLAIN, bestTeam }).u16.clubs.get(slug)!;
      return c.rating - c.effect;
    };
    expect(over(0, 'alpha')).toBeCloseTo(over(0, 'charlie'));
    expect(over(0.4, 'alpha') - over(0, 'alpha')).toBeGreaterThan(over(0.4, 'charlie') - over(0, 'charlie') + 0.1);
  });

  it('is expected higher the season after it stood above what was expected of it', () => {
    const rcc = { role: 'championship' } as const;
    const last = fitSeason([game('a', 'Alpha', 'Bravo', 0, 0), game('r', 'Alpha', 'Bravo', 5, 0, rcc)], resolver, none, PLAIN);
    const p: RatingParams = { ...PLAIN, surplusCarry: 0.4 };
    const surplus = priorFrom(last, p).surplus!;
    expect(surplus.get('alpha')!).toBeCloseTo(0.4 * last.u16.clubs.get('alpha')!.surplus!);
    expect(surplus.get('alpha')!).toBeGreaterThan(surplus.get('bravo')!);
    expect(priorFrom(last, PLAIN)).not.toHaveProperty('surplus');
    const margin = (params: RatingParams) => forecastGames([game('b', 'Alpha', 'Bravo', 0, 0)], [game('r', 'Alpha', 'Bravo', 0, 0, rcc)], resolver, priorFrom(last, params), params)[0]!.margin;
    expect(margin(p) - margin(PLAIN)).toBeCloseTo(surplus.get('alpha')! - surplus.get('bravo')!);
  });
});
