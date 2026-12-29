/**
 * The national club rating's model and identity rules (DESIGN §52, §53), on made-up games: what a side is, how a club's
 * rating is read, a club's depth (§60, §64.2, §66), an open team (§68.2), 7v7 and co-ed teams (§70), the margin cap, the program
 * shared across age groups, indoor and festival games, the predictor, the age-up prior, the rank draws (§64.3) and the win odds (§64.4) (src/ingest/club-rating/).
 */

import { describe, expect, it } from 'vitest';

import type { RatingIdentity } from '../../../src/ingest/club-rating/rating-schema';
import type { RatedGame } from '../../../src/ingest/club-rating/games';
import { makeResolver, matchText } from '../../../src/ingest/club-rating/identity';
import { DEFAULT_PARAMS, type RatingParams } from '../../../src/ingest/club-rating/params';
import { deepestFirst, depthOf, expectedBest, type Showing } from '../../../src/ingest/club-rating/depth';
import { drawRatings, quantile, ranksIn, seededRandom } from '../../../src/ingest/club-rating/rank-draws';
import { fitSeason, priorFrom, type Fit } from '../../../src/ingest/club-rating/fit';
import { forecastGames, gameOdds, predictStrength } from '../../../src/ingest/club-rating/forecast';
import { gameWeight, sideOf } from '../../../src/ingest/club-rating/sides';
import { solveNormal } from '../../../src/ingest/club-rating/solve-normal';
import { type SeasonPriors } from '../../../src/ingest/club-rating/equations';
import { previousSeason, rccDivisions, seasonOf } from '../../../src/domain/club-rating/rated-events';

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
    club('impact', ['impact'], { name: 'Impact FHC' }),
    club('wolves', ['impact wolves'], { programOf: 'impact' }),
  ],
  teams: [
    { name: 'Next Level Blue (PA)', club: 'next-pa' },
    { name: 'Mystery', club: null },
  ],
  events: {},
};
const resolver = makeResolver(identity);

function game(
  event: string,
  a: string,
  b: string,
  ga: number,
  gb: number,
  role: RatedGame['role'] = 'showcase',
  age: RatedGame['age'] = 'u16',
): RatedGame {
  return { event, role, season: '2025-26', age, date: '2025-12-01', teams: [a, b], score: [ga, gb] };
}

/** The model without what a team's name and a club's best team say (§76, club-rating-labels.test.ts), so a test sees its own term alone. */
const PLAIN: RatingParams = { ...DEFAULT_PARAMS, lambdaLabel: 0, lambdaMark: 0, bestTeam: 0, surplusCarry: 0 };
const noPriors: SeasonPriors = { u14: new Map(), u16: new Map(), u19: new Map() };
/** One age group's fit of made-up games. */
const fitRatings = (games: RatedGame[], priors: SeasonPriors = noPriors, p = DEFAULT_PARAMS): Fit => fitSeason(games, resolver, priors, p).u16;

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

  it('ties a name at one event alone where the registry says so, and rates its games there as that club’s', () => {
    const at = makeResolver({ ...identity, teams: [...identity.teams, { name: 'Gale', club: null, events: ['jam', 'cup'], clubAt: { jam: 'alpha' } }] });
    expect([at.resolve('Gale', 'jam').club, at.resolve('Gale', 'cup').club, at.resolve('Gale').club]).toEqual(['alpha', null, null]);
    const fit = fitSeason([game('jam', 'Gale', 'Bravo', 2, 0), game('cup', 'Gale', 'Bravo', 0, 2)], at);
    const alpha = fit.u16.clubs.get('alpha')!;
    expect([alpha.games, alpha.sides.map((s) => [s.event, s.teams])]).toEqual([1, [['jam', ['Gale']]]]);
  });

  it('gives a member of a joint squad ranked together to the squad', () => {
    expect(resolver.resolve('RUSH')).toEqual({ club: 'rush-devils', via: 'prefix', matched: 'rush' });
    expect(resolver.resolve('VCRD').club).toBe('rush-devils');
    expect(resolver.resolve('Rush Devils (Liberty)').club).toBe('rush-devils');
  });

  it('gives a program’s team to its parent club, and prints a club by its rating name', () => {
    expect(resolver.resolve('Impact Wolves U16')).toEqual({ club: 'impact', via: 'prefix', matched: 'impact', program: 'wolves' });
    expect(resolver.resolve('Impact U16')).toEqual({ club: 'impact', via: 'prefix', matched: 'impact' });
    expect(resolver.club('impact')).toEqual({ slug: 'impact', name: 'Impact FHC', state: 'PA' });
    expect(resolver.club('alpha').name).toBe('alpha');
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
    expect(sideOf(game('ss', 'Mystery', 'Alpha', 0, 1), 'Mystery', resolver)).toMatchObject({ attached: false, club: 'team:ss:u16:mystery' });
  });

  it('keep a club’s age groups apart, and an indoor team apart like a showcase one', () => {
    const u14 = game('rcc-x', 'Alpha', 'Bravo', 1, 0, 'championship', 'u14');
    const u16 = game('rcc-x', 'Alpha', 'Bravo', 1, 0, 'championship', 'u16');
    expect(sideOf(u14, 'Alpha', resolver).side).not.toBe(sideOf(u16, 'Alpha', resolver).side);
    expect(sideOf(game('nit', 'Alpha Blue', 'Bravo', 1, 0, 'indoor'), 'Alpha Blue', resolver)).toMatchObject({
      club: 'alpha',
      event: 'nit',
      side: 'alpha|u16|nit|alpha blue',
    });
  });

  it('keep a 7v7 or co-ed team apart from an eleven of its name, tied to a club or not (§70)', () => {
    const at = (role: RatedGame['role'], team: string) => sideOf(game('ss', team, 'Bravo', 1, 0, role), team, resolver);
    for (const team of ['Alpha U16', 'Mystery']) {
      const sides = (['showcase', 'small', 'coed'] as const).map((role) => at(role, team));
      expect(new Set(sides.map((s) => s.side)).size, team).toBe(3);
      expect(sides.map((s) => s.kind), team).toEqual([null, 'small', 'coed']);
    }
    expect(new Set((['showcase', 'indoor', 'small', 'coed'] as const).map((role) => at(role, 'Alpha U16').team)).size).toBe(4);
    // Where it played shows no depth.
    expect(at('small', 'Alpha U16').surface).toBeNull();
    expect(at('coed', 'Alpha U16').surface).toBeNull();
  });
});

describe('the fit', () => {
  const chain = [game('e', 'Alpha', 'Bravo', 2, 0), game('e', 'Bravo', 'Charlie', 2, 0), game('e', 'Charlie', 'Delta', 2, 0)];

  it('orders a chain of wins', () => {
    const fit = fitRatings(chain);
    const order = [...fit.clubs.values()].sort((a, b) => b.rating - a.rating).map((c) => c.club);
    expect(order).toEqual(['alpha', 'bravo', 'charlie', 'delta']);
  });

  it('caps a margin at five goals', () => {
    const big = fitRatings([game('e', 'Alpha', 'Bravo', 12, 0)]);
    const five = fitRatings([game('e', 'Alpha', 'Bravo', 5, 0)]);
    expect(big.clubs.get('alpha')!.rating).toBeCloseTo(five.clubs.get('alpha')!.rating, 10);
  });

  it('reads a level score as a draw', () => {
    const fit = fitRatings([game('e', 'Alpha', 'Bravo', 1, 1)]);
    expect(fit.clubs.get('alpha')!.rating).toBeCloseTo(fit.clubs.get('bravo')!.rating, 10);
  });

  it('keeps a weaker side apart, and rates the club by what its depth expects of its best (§60)', () => {
    const games = [game('ss', 'Alpha U16 1', 'Bravo', 0, 5), game('ss', 'Alpha U16 2', 'Bravo', 5, 0), game('ss', 'Charlie', 'Bravo', 0, 0)];
    const alpha = fitRatings(games, noPriors, PLAIN).clubs.get('alpha')!;
    expect(alpha.sides.map((s) => s.teams[0])).toEqual(['Alpha U16 2', 'Alpha U16 1']);
    expect(alpha.sides[0]!.strength - alpha.sides[1]!.strength).toBeGreaterThan(2);
    // Two teams at one event, not yet shown at a second (§66): a depth of one and a half.
    expect(alpha.depth).toBe(1.5);
    expect(alpha.rating).toBeCloseTo(alpha.effect + DEFAULT_PARAMS.depthSpread * expectedBest(1.5), 10);
    // One lucky side does not make the rating: it sits below that side, above the club's level.
    expect(alpha.rating).toBeLessThan(alpha.sides[0]!.strength);
    expect(alpha.rating).toBeGreaterThan(alpha.effect);
  });

  it('counts depth as teams at one event, never events attended (§60)', () => {
    const one = [game('ss', 'Alpha Red', 'Bravo', 1, 0), game('fest', 'Alpha Red', 'Bravo', 1, 0), game('nit', 'Alpha Red', 'Bravo', 1, 0, 'indoor')];
    const alpha = fitRatings(one, noPriors, PLAIN).clubs.get('alpha')!;
    expect(alpha.sides).toHaveLength(3);
    expect(alpha.depth).toBe(1);
    expect(alpha.rating).toBe(alpha.effect);
  });

  it('counts an indoor team for less than an outdoor one (§64.2)', () => {
    const k = DEFAULT_PARAMS.indoorTeam;
    expect(k).toBeLessThan(1);
    const twice = (surface: Showing['surface'], teams: number): Showing[] => [{ event: 'a', surface, teams }, { event: 'b', surface, teams }];
    expect(depthOf(twice('outdoor', 5), DEFAULT_PARAMS)).toBe(5);
    expect(depthOf(twice('indoor', 5), DEFAULT_PARAMS)).toBeCloseTo(5 * k, 10);
    // One indoor team is still a team, and a club with none counted is one team.
    expect(depthOf(twice('indoor', 1), DEFAULT_PARAMS)).toBe(1);
    expect(depthOf(undefined, DEFAULT_PARAMS)).toBe(1);

    const teams = ['Alpha Red', 'Alpha Blue', 'Alpha Gold', 'Alpha White', 'Alpha Black'];
    const at = (role: 'showcase' | 'indoor') => fitRatings(teams.map((t) => game('e', t, 'Bravo', 1, 1, role))).clubs.get('alpha')!;
    expect(at('showcase')).toMatchObject({ depth: 3, showings: [{ event: 'e', surface: 'outdoor', teams: 5 }] });
    expect(at('indoor').depth).toBeCloseTo((5 * k + 1) / 2, 10);
    // A depth between two whole numbers lifts between them.
    expect(expectedBest(2.5)).toBeCloseTo((expectedBest(2) + expectedBest(3)) / 2, 10);
    expect(expectedBest(1)).toBe(0);
    expect(expectedBest(99)).toBe(expectedBest(12));
  });

  it('reads no depth from an indoor event a club or a company runs, and counts its games in full (§81.2)', () => {
    const teams = ['Alpha Red', 'Alpha Blue', 'Alpha Gold', 'Alpha White'];
    const day = teams.map((t) => game('day', t, 'Bravo', 2, 0, 'indoor'));
    const fit = (noDepth: boolean) => fitRatings(day.map((g) => (noDepth ? { ...g, noDepth: true as const } : g))).clubs.get('alpha')!;
    expect(fit(false).depth).toBeGreaterThan(1);
    expect(fit(true)).toMatchObject({ depth: 1, showings: [], effect: fit(false).effect });
    expect(fit(true).sides).toEqual(fit(false).sides);
    // The club's rating is its level as the games give it, and no more for having brought four teams.
    expect(fit(true).rating).toBeLessThan(fit(false).rating);
  });

  it('believes depth shown once by half, and never pays for an event by itself (§66)', () => {
    const shown = (...teams: number[]): Showing[] => teams.map((n, i) => ({ event: `e${i}`, surface: 'outdoor', teams: n }));
    const depth = (...teams: number[]) => depthOf(shown(...teams), DEFAULT_PARAMS);
    expect(depth(4)).toBe(2.5);
    // Going again with one team changes nothing, however often; showing the depth again does.
    expect(depth(4, 1)).toBe(depth(4));
    expect(depth(1, 1, 1, 1, 1, 1)).toBe(1);
    expect(depth(4, 1, 1, 1)).toBe(depth(4));
    expect(depth(4, 4)).toBe(4);
    // Two events settle it: a third of the same size adds nothing, and the order they came in does not matter.
    expect(depth(4, 4, 4)).toBe(4);
    expect(depth(1, 4, 3)).toBe(depth(4, 3));
    // An outdoor event is deeper than an indoor one of as many teams.
    const mixed: Showing[] = [{ event: 'in', surface: 'indoor', teams: 3 }, { event: 'out', surface: 'outdoor', teams: 3 }];
    expect(deepestFirst(mixed, DEFAULT_PARAMS).map((s) => s.event)).toEqual(['out', 'in']);
  });

  it('rates a club by its championship side once it has played, lifted by the club’s depth (§60)', () => {
    const showcase = [game('ss', 'Alpha U16 1', 'Bravo', 1, 0), game('ss', 'Alpha U16 2', 'Bravo', 0, 1), game('ss', 'Alpha U16 3', 'Charlie', 0, 0)];
    const championship = game('rcc', 'Alpha', 'Charlie', 0, 0, 'championship');
    const deep = fitRatings([...showcase, championship]).clubs.get('alpha')!;
    const champ = deep.sides.find((s) => s.event === null)!;
    expect(deep.depth).toBe(2);
    expect(deep.rating).toBe(champ.strength);
    // A drawn championship game against an average club still leaves the side above the club's level: the prior it
    // is pulled toward is the best of its teams, not the average of them.
    expect(champ.strength).toBeGreaterThan(deep.effect);
    const flat = fitRatings([...showcase, championship], noPriors, { ...DEFAULT_PARAMS, depthSpread: 0 }).clubs.get('alpha')!;
    expect(deep.rating).toBeGreaterThan(flat.rating);
  });

  it('carries a named team’s level from one event to its next, on the same surface only (§61)', () => {
    const games = [
      game('q1', 'Alpha Red', 'Bravo', 4, 0, 'indoor'),
      game('q1', 'Alpha Red', 'Charlie', 4, 0, 'indoor'),
      game('q1', 'Alpha Blue', 'Bravo', 0, 4, 'indoor'),
      game('q1', 'Alpha Blue', 'Charlie', 0, 4, 'indoor'),
    ];
    const fit = fitSeason(games, resolver, noPriors, PLAIN);
    const alpha = fit.u16.clubs.get('alpha')!;
    const at = (g: RatedGame, team: string) => predictStrength(fit, noPriors, g, team, resolver)!;
    const next = (team: string, role: RatedGame['role']) => at(game('q2', team, 'Delta', 0, 0, role), team);
    // The same name at a later indoor event: Red starts above the club's level, Blue below it.
    expect(next('Alpha Red', 'indoor')).toBeGreaterThan(alpha.effect + 0.5);
    expect(next('Alpha Blue', 'indoor')).toBeLessThan(alpha.effect - 0.5);
    // A name not seen, and the same name outdoors (another team), start at the club's level.
    expect(next('Alpha Green', 'indoor')).toBe(alpha.effect);
    expect(next('Alpha Red', 'showcase')).toBe(alpha.effect);
    // Each event's outing is still a side of its own (§51.4): one name, two events, two sides.
    const two = fitRatings([...games, game('q2', 'Alpha Red', 'Bravo', 1, 0, 'indoor')]).clubs.get('alpha')!;
    expect(two.sides.filter((s) => s.teams[0] === 'Alpha Red')).toHaveLength(2);
    // With no such term a later outing starts at the club's level, as before §61.
    const off = { ...PLAIN, lambdaTeam: 0 };
    const flat = fitSeason(games, resolver, noPriors, off);
    expect(predictStrength(flat, noPriors, game('q2', 'Alpha Red', 'Delta', 0, 0, 'indoor'), 'Alpha Red', resolver)).toBe(flat.u16.clubs.get('alpha')!.effect);
  });

  it('expects more of the best of more teams, by less each time', () => {
    expect(expectedBest(1)).toBe(0);
    expect(expectedBest(2)).toBeCloseTo(1 / Math.sqrt(Math.PI), 3);
    const steps = [2, 3, 4, 5, 6].map((k) => expectedBest(k) - expectedBest(k - 1));
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeLessThan(steps[i - 1]!);
    expect(expectedBest(40)).toBe(expectedBest(12));
  });

  it('fields one side for a team an event prints in two letter cases, under both names', () => {
    const games = [game('nit', 'Elite U16 Black', 'Bravo', 2, 0, 'indoor'), game('nit', 'ELITE U16 Black', 'Charlie', 1, 0, 'indoor')];
    // No club claims 'Elite' here, so the team is a club of its own, keyed by its case-folded name.
    const sides = fitRatings(games).clubs.get('team:nit:u16:elite u16 black')!.sides;
    expect(sides).toHaveLength(1);
    expect([...sides[0]!.teams].sort()).toEqual(['ELITE U16 Black', 'Elite U16 Black']);
  });

  it('counts a game between two of a club’s teams once among the club’s games', () => {
    const games = [game('nit', 'Alpha A', 'Alpha B', 2, 1, 'indoor'), game('nit', 'Alpha A', 'Bravo', 1, 0, 'indoor')];
    const alpha = fitRatings(games).clubs.get('alpha')!;
    expect(alpha.games).toBe(2);
    expect(alpha.sides.map((x) => x.games).sort()).toEqual([1, 2]);
  });

  it('pulls a club toward its prior', () => {
    const even = [game('e', 'Alpha', 'Bravo', 0, 0)];
    const fit = fitRatings(even, { ...noPriors, u16: new Map([['alpha', 2]]) });
    expect(fit.clubs.get('alpha')!.rating).toBeGreaterThan(fit.clubs.get('bravo')!.rating);
  });

  it('carries a club’s strength across its age groups through its program, and not without it', () => {
    // Alpha beats Bravo at U-14; at U-16 the two never meet, each only drawing Charlie's and Delta's teams.
    const games = [
      game('e', 'Alpha', 'Bravo', 4, 0, 'showcase', 'u14'),
      game('e', 'Alpha', 'Charlie', 0, 0, 'showcase', 'u16'),
      game('e', 'Bravo', 'Charlie', 0, 0, 'showcase', 'u16'),
    ];
    const withProgram = fitSeason(games, resolver).u16.clubs;
    expect(withProgram.get('alpha')!.program).toBeGreaterThan(0);
    expect(withProgram.get('alpha')!.rating).toBeGreaterThan(withProgram.get('bravo')!.rating + 0.2);
    const without = fitSeason(games, resolver, noPriors, { ...DEFAULT_PARAMS, lambdaProgram: 1e12 }).u16.clubs;
    expect(without.get('alpha')!.rating).toBeCloseTo(without.get('bravo')!.rating, 6);
  });

  it('weighs an indoor game by indoorWeight, so 0 leaves it out', () => {
    const games = [game('nit', 'Alpha', 'Bravo', 3, 0, 'indoor')];
    const out = fitRatings(games, noPriors, { ...DEFAULT_PARAMS, indoorWeight: 0 });
    expect(out.clubs.get('alpha')!.rating).toBeCloseTo(0, 10);
    const half = fitRatings(games, noPriors, { ...DEFAULT_PARAMS, indoorWeight: 0.5 });
    const full = fitRatings(games, noPriors, { ...DEFAULT_PARAMS, indoorWeight: 1 });
    expect(full.clubs.get('alpha')!.rating).toBeGreaterThan(half.clubs.get('alpha')!.rating);
    expect(half.clubs.get('alpha')!.rating).toBeGreaterThan(0);
  });

  it('ranks clubs in draws when a kind of game weighs nothing', () => {
    const games = [game('ss', 'Alpha', 'Bravo', 2, 0), game('nit', 'Alpha', 'Bravo', 0, 5, 'indoor')];
    const rankable = { u14: new Set<string>(), u16: new Set(['alpha', 'bravo']), u19: new Set<string>() };
    const ranks = ranksIn(drawRatings(games, resolver, noPriors, rankable, 50, 7, { ...DEFAULT_PARAMS, indoorWeight: 0 })).u16;
    expect(ranks.get('alpha')).toHaveLength(50);
    // The indoor loss is left out, so the club that won outdoors is first in most draws.
    expect(ranks.get('alpha')!.filter((r) => r === 1).length).toBeGreaterThan(25);
  });

  it('weighs a festival game by festivalWeight, apart from indoor games (§55.3)', () => {
    expect(gameWeight(game('nif', 'Alpha', 'Bravo', 3, 0, 'festival'), DEFAULT_PARAMS)).toBe(DEFAULT_PARAMS.festivalWeight);
    expect(gameWeight(game('nit', 'Alpha', 'Bravo', 3, 0, 'indoor'), DEFAULT_PARAMS)).toBe(DEFAULT_PARAMS.indoorWeight);
    expect(gameWeight(game('rcc', 'Alpha', 'Bravo', 3, 0, 'championship'), DEFAULT_PARAMS)).toBe(1);
    expect(DEFAULT_PARAMS.festivalWeight).toBeLessThan(DEFAULT_PARAMS.indoorWeight);
    const games = [game('nif', 'Alpha', 'Bravo', 3, 0, 'festival')];
    const out = fitRatings(games, noPriors, { ...DEFAULT_PARAMS, festivalWeight: 0, indoorWeight: 1 });
    expect(out.clubs.get('alpha')!.rating).toBeCloseTo(0, 10);
    const festival = fitRatings(games, noPriors).clubs.get('alpha')!.rating;
    const indoor = fitRatings([game('nit', 'Alpha', 'Bravo', 3, 0, 'indoor')]).clubs.get('alpha')!.rating;
    expect(festival).toBeGreaterThan(0);
    expect(indoor).toBeGreaterThan(festival);
  });

  it('solves a positive-definite system by conjugate gradients', () => {
    const a = [4, 2, 2, 3];
    const apply = (x: Float64Array, out: Float64Array) => {
      out[0] = a[0]! * x[0]! + a[1]! * x[1]!;
      out[1] = a[2]! * x[0]! + a[3]! * x[1]!;
    };
    const x = solveNormal(apply, new Float64Array([4, 3]), new Float64Array([2, 1]));
    expect(x[0]).toBeCloseTo(0.5, 10);
    expect(x[1]).toBeCloseTo(0, 10);
    expect([...solveNormal(apply, new Float64Array([4, 3]), new Float64Array([0, 0]))]).toEqual([0, 0]);
  });
});

describe('an open division’s team (§68.2): half its club’s U-16, half its U-19', () => {
  const open = (a: string, b: string, ga: number, gb: number) => game('wes', a, b, ga, gb, 'showcase', 'open');
  /** What an age group's fit says of a club it holds. */
  const club = (fit: ReturnType<typeof fitSeason>, age: 'u16' | 'u19', slug: string) => fit[age].clubs.get(slug)!;

  it('is one side whose strength is the mean of the two effects, its team’s level and its own', () => {
    // The two age groups pull the club apart: strong at U-16, weak at U-19.
    const games = [game('a', 'Alpha', 'Bravo', 4, 0), game('a', 'Alpha', 'Bravo', 0, 4, 'showcase', 'u19'), open('Alpha', 'Charlie', 2, 0)];
    const fit = fitSeason(games, resolver);
    const [u16, u19] = [club(fit, 'u16', 'alpha'), club(fit, 'u19', 'alpha')];
    expect(u16.effect).toBeGreaterThan(u19.effect);
    const side = u16.sides.find((s) => s.event === 'wes')!;
    expect(u19.sides.find((s) => s.event === 'wes')).toEqual(side);
    const level = u16.teams.get('alpha|open|outdoor|alpha')!;
    expect(u19.teams.get('alpha|open|outdoor|alpha')).toBe(level);
    // Its own deviation is the rest, small and with the result.
    const own = side.strength - (u16.effect + u19.effect) / 2 - level;
    expect(own).toBeGreaterThan(0);
    expect(own).toBeLessThan(1);
  });

  it('tells of both age groups, each less than a game of its own would', () => {
    const at = (age: RatedGame['age']) => fitSeason([game('wes', 'Alpha', 'Bravo', 3, 0, 'showcase', age)], resolver);
    const rise = (fit: ReturnType<typeof fitSeason>, age: 'u16' | 'u19') => (fit[age].clubs.get('alpha')?.effect ?? 0) - (fit[age].clubs.get('alpha')?.program ?? 0);
    const half = at('open');
    expect(rise(half, 'u16')).toBeGreaterThan(0);
    expect(rise(half, 'u16')).toBeCloseTo(rise(half, 'u19'), 10);
    expect(rise(half, 'u16')).toBeLessThan(rise(at('u16'), 'u16'));
    expect(half.u14.clubs.size).toBe(0);
  });

  it('shows no depth and is no game of either age group, so its games alone rank no club', () => {
    const fit = fitSeason([open('Alpha 1', 'Bravo', 2, 0), open('Alpha 2', 'Bravo', 1, 0), open('Alpha 1', 'Charlie', 1, 0), game('a', 'Alpha', 'Bravo', 1, 0)], resolver);
    const alpha = club(fit, 'u16', 'alpha');
    expect([alpha.games, alpha.openGames]).toEqual([1, 3]);
    expect(alpha.showings).toEqual([{ event: 'a', surface: 'outdoor', teams: 1 }]);
    expect([club(fit, 'u19', 'alpha').games, club(fit, 'u19', 'alpha').openGames]).toEqual([0, 3]);
    expect(club(fit, 'u19', 'alpha').showings).toEqual([]);
  });

  it('counts its 7v7 games as open ones, and as no 7v7 games of either age group', () => {
    const fit = fitSeason([game('jam', 'Alpha HS', 'Bravo', 2, 0, 'small', 'open'), open('Alpha', 'Charlie', 1, 0), game('jam', 'Alpha', 'Bravo', 1, 0, 'small', 'u14')], resolver);
    for (const age of ['u16', 'u19'] as const) expect(club(fit, age, 'alpha'), age).toMatchObject({ games: 0, openGames: 2, smallGames: 0 });
    expect(fit.u14.clubs.get('alpha')).toMatchObject({ games: 0, openGames: 0, smallGames: 1 });
  });

  it('is in no age group’s fit when no club claims it, though its opponents are rated from the game', () => {
    const fit = fitSeason([open('Mystery', 'Bravo', 0, 3)], resolver);
    expect([...fit.u16.clubs.keys()]).toEqual(['bravo']);
    expect(club(fit, 'u16', 'bravo').effect).toBeGreaterThan(0);
  });

  it('is predicted from the mean of the two age groups, or the one that is known', () => {
    const fit = fitSeason([game('a', 'Alpha', 'Bravo', 4, 0), game('a', 'Alpha', 'Bravo', 0, 1, 'showcase', 'u19')], resolver);
    const priors: SeasonPriors = { ...noPriors, u19: new Map([['delta', 1.25]]) };
    const at = (team: string) => predictStrength(fit, priors, open(team, 'Bravo', 0, 0), team, resolver);
    expect(at('Alpha')).toBeCloseTo((club(fit, 'u16', 'alpha').effect + club(fit, 'u19', 'alpha').effect) / 2, 10);
    expect(at('Delta')).toBe(1.25);
    expect(at('Mystery')).toBeUndefined();
    const soFar = [game('a', 'Alpha', 'Bravo', 4, 0), game('a', 'Alpha', 'Bravo', 0, 1, 'showcase', 'u19')];
    const [f] = forecastGames(soFar, [open('Alpha', 'Bravo', 0, 0)], resolver, noPriors);
    expect(f!.margin).toBeCloseTo(at('Alpha')! - at('Bravo')!, 8);
    // Its two effects are half each, so their errors count a quarter each: surer than two clubs never seen at either.
    expect(f!.variance).toBeGreaterThan(0);
    expect(f!.variance).toBeLessThan(forecastGames(soFar, [open('Charlie', 'Delta', 0, 0)], resolver, { ...noPriors, u16: new Map([['charlie', 0], ['delta', 0]]) })[0]!.variance);
  });
});

describe('the predictor', () => {
  const games = [
    game('ss', 'Alpha U16 1', 'Bravo', 4, 0),
    game('ss', 'Alpha U16 2', 'Bravo', 0, 2),
    game('rcc', 'Charlie', 'Bravo', 1, 0, 'championship'),
  ];
  const fit = fitSeason(games, resolver);
  const priors: SeasonPriors = { ...noPriors, u16: new Map([['delta', 1.25]]) };
  const at = (g: RatedGame, team: string) => predictStrength(fit, priors, g, team, resolver);

  it('reads a championship side where it has played, else what the club’s depth expects of it, at a championship', () => {
    const alpha = fit.u16.clubs.get('alpha')!;
    expect(at(game('ncc', 'Alpha', 'Charlie', 0, 0, 'championship'), 'Alpha')).toBe(alpha.rating);
    expect(at(game('ncc', 'Alpha', 'Charlie', 0, 0, 'championship'), 'Charlie')).toBe(fit.u16.clubs.get('charlie')!.sides[0]!.strength);
  });

  it('reads the club’s effect at a showcase or indoor event, the prior for a club not yet seen, nothing for an unknown', () => {
    const alpha = fit.u16.clubs.get('alpha')!;
    expect(alpha.effect).toBeLessThan(alpha.rating);
    expect(at(game('fest', 'Alpha U16 3', 'Delta', 0, 0), 'Alpha U16 3')).toBe(alpha.effect);
    expect(at(game('nit', 'Alpha Blue', 'Delta', 0, 0, 'indoor'), 'Alpha Blue')).toBe(alpha.effect);
    expect(at(game('fest', 'Alpha U16 3', 'Delta', 0, 0), 'Delta')).toBe(1.25);
    expect(at(game('fest', 'Echo', 'Delta', 0, 0), 'Echo')).toBeUndefined();
    expect(at(game('fest', 'Mystery', 'Delta', 0, 0), 'Mystery')).toBeUndefined();
  });
});

describe('7v7 and co-ed teams (§70)', () => {
  it('weigh a 7v7 game as an 11v11 one and a co-ed indoor game as a festival’s', () => {
    const w = (role: RatedGame['role']) => gameWeight(game('e', 'Alpha', 'Bravo', 1, 0, role), DEFAULT_PARAMS);
    expect(w('small')).toBe(w('showcase'));
    expect(w('coed')).toBe(w('festival'));
    expect(w('coed')).toBeLessThan(w('small'));
  });

  it('tell about the club’s level, and add neither to its depth nor to the games that rank it', () => {
    const eleven = [game('e', 'Alpha U16', 'Bravo', 1, 0), game('e', 'Bravo', 'Charlie', 1, 0)];
    const more = [game('f', 'Alpha Red', 'Bravo', 4, 0, 'small'), game('f', 'Alpha Blue', 'Charlie', 4, 0, 'small'), game('g', 'Alpha Red', 'Bravo', 4, 0, 'coed')];
    const [before, after] = [fitRatings(eleven), fitRatings([...eleven, ...more])].map((f) => f.clubs.get('alpha')!);
    expect(after!.effect).toBeGreaterThan(before!.effect);
    expect(after!.depth).toBe(before!.depth);
    expect(after!.showings).toEqual(before!.showings);
    expect([after!.games, after!.smallGames, after!.coedGames]).toEqual([1, 2, 1]);
    expect(after!.sides.map((s) => s.kind).sort()).toEqual(['coed', null, 'small', 'small'].sort());
  });

  it('expect a 7v7 side `reserve` goals below its club’s level where the club has an eleven at the event, and there alone (§70.3)', () => {
    const soFar = [game('e', 'Alpha', 'Bravo', 2, 0), game('e', 'Bravo', 'Charlie', 1, 0)];
    const small = game('f', 'Alpha Red', 'Charlie', 0, 0, 'small');
    const margin = (upcoming: RatedGame[], reserve: number) =>
      forecastGames(soFar, upcoming, resolver, noPriors, { ...DEFAULT_PARAMS, reserve }).find((x) => x.game === small)!.margin;
    const beside = [small, game('f', 'Alpha U16', 'Bravo', 0, 0)];
    expect(margin(beside, 1.5)).toBeCloseTo(margin(beside, 0) - 1.5, 10);
    // No eleven there, or one at another age group: nothing is held back.
    expect(margin([small], 1.5)).toBeCloseTo(margin([small], 0), 10);
    expect(margin([small, game('f', 'Alpha U19', 'Bravo', 0, 0, 'showcase', 'u19')], 1.5)).toBeCloseTo(margin([small], 0), 10);
    // Once played, a reserve side's level result speaks better of its club than the same result without an eleven there.
    const played = (g: RatedGame[]) => fitRatings([...soFar, small, ...g]).clubs.get('alpha')!.effect;
    const zero = (g: RatedGame[]) => fitRatings([...soFar, small, ...g], noPriors, { ...DEFAULT_PARAMS, reserve: 0 }).clubs.get('alpha')!.effect;
    expect(played(beside.slice(1))).toBeGreaterThan(zero(beside.slice(1)));
    expect(played([])).toBeCloseTo(zero([]), 10);
  });

  it('expect a team in a lower flight `lowerFlight` goals below its club’s level where the club has one in the top flight, and there alone (§81.8)', () => {
    const soFar = [game('e', 'Alpha', 'Bravo', 2, 0), game('e', 'Bravo', 'Charlie', 1, 0)];
    const lower = { ...game('f', 'Alpha (Second)', 'Charlie', 0, 0), flight: 'lower' as const };
    const top = { ...game('f', 'Alpha (First)', 'Bravo', 0, 0), flight: 'top' as const };
    const margin = (of: RatedGame, upcoming: RatedGame[], lowerFlight: number) =>
      forecastGames(soFar, upcoming, resolver, noPriors, { ...DEFAULT_PARAMS, lowerFlight }).find((x) => x.game === of)!.margin;
    expect(margin(lower, [lower, top], 1.5)).toBeCloseTo(margin(lower, [lower, top], 0) - 1.5, 10);
    expect(margin(top, [lower, top], 1.5)).toBeCloseTo(margin(top, [lower, top], 0), 10);
    // A club with no team in the top flight, or one at another age group's, sent the lower flight its best: nothing is held back.
    expect(margin(lower, [lower], 1.5)).toBeCloseTo(margin(lower, [lower], 0), 10);
    expect(margin(lower, [lower, { ...top, age: 'u19' }], 1.5)).toBeCloseTo(margin(lower, [lower], 0), 10);
    const effect = (g: RatedGame[], lowerFlight: number) => fitRatings([...soFar, ...g], noPriors, { ...DEFAULT_PARAMS, lowerFlight }).clubs.get('alpha')!.effect;
    expect(effect([lower, top], 1.5)).toBeGreaterThan(effect([lower, top], 0));
    expect(effect([lower], 1.5)).toBeCloseTo(effect([lower], 0), 10);
  });

  it('are less sure of a 7v7 winner than of an 11v11 one, and as unsure of a co-ed indoor one as of a festival’s', () => {
    expect(gameOdds(2, 1, 'small').win).toBeLessThan(gameOdds(2, 1, 'showcase').win);
    expect(gameOdds(2, 1, 'coed')).toEqual(gameOdds(2, 1, 'festival'));
  });
});

describe('a club not yet seen at an age group (§70.1)', () => {
  it('starts from last season there and what its other age groups say of its program, as the fit itself would', () => {
    const soFar = [game('e', 'Alpha', 'Bravo', 4, 0, 'showcase', 'u16'), game('e', 'Bravo', 'Charlie', 1, 0, 'showcase', 'u16')];
    const priors: SeasonPriors = { ...noPriors, u14: new Map([['alpha', 0.5], ['delta', 1.25]]) };
    const fit = fitSeason(soFar, resolver, priors);
    const at = (team: string) => predictStrength(fit, priors, game('f', team, 'Bravo', 0, 0, 'showcase', 'u14'), team, resolver);
    const { program } = fit.u16.clubs.get('alpha')!;
    expect(program).toBeGreaterThan(0);
    expect(at('Alpha')).toBeCloseTo(0.5 + program, 10);
    // One game of no weight at the age group puts the club in its fit, and changes nothing of what is known.
    const seen = fitSeason([...soFar, game('e', 'Alpha', 'Bravo', 0, 0, 'festival', 'u14')], resolver, priors, { ...DEFAULT_PARAMS, festivalWeight: 0 });
    expect(seen.u14.clubs.get('alpha')!.effect).toBeCloseTo(0.5 + program, 8);
    // A club this season has not seen at all is last season's; one last season did not see at the age has no forecast.
    expect(at('Delta')).toBe(1.25);
    expect(at('Charlie')).toBeUndefined();
  });
});

describe('the age-up prior', () => {
  const fitOf = (effects: Record<string, number>): Fit => ({
    clubs: new Map(
      Object.entries(effects).map(([c, effect]) => [
        c,
        { club: c, attached: true, program: 0, effect, rating: effect, depth: 1, showings: [], teams: new Map(), games: 5, openGames: 0, smallGames: 0, coedGames: 0, events: ['e'], sides: [] },
      ]),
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

describe('the rank draws and the win odds', () => {
  const games = [
    game('e', 'Alpha', 'Bravo', 3, 0),
    game('e', 'Bravo', 'Charlie', 1, 0),
    game('f', 'Charlie', 'Delta', 2, 1),
    game('f', 'Alpha', 'Delta', 4, 0),
  ];
  const all = new Set(['alpha', 'bravo', 'charlie', 'delta']);
  const rankable = { u14: new Set<string>(), u16: all, u19: new Set<string>() };
  const next = (a: string, b: string, role: RatedGame['role'] = 'championship') => game('ncc', a, b, 0, 0, role);

  it('are the same for the same seed, and rank every club in every draw', () => {
    const a = ranksIn(drawRatings(games, resolver, noPriors, rankable, 20, 7));
    const b = ranksIn(drawRatings(games, resolver, noPriors, rankable, 20, 7));
    expect([...a.u16]).toEqual([...b.u16]);
    expect([...a.u16.keys()].sort()).toEqual([...all]);
    for (const ranks of a.u16.values()) expect(ranks).toHaveLength(20);
    expect(a.u14.size).toBe(0);
  });

  it('agree: the share of draws a club ranks above another is the chance its margin’s variance gives it (§64.3)', () => {
    const pair = { ...rankable, u16: new Set(['alpha', 'charlie']) };
    const priors: SeasonPriors = { ...noPriors, u16: new Map([['alpha', -0.5]]) };
    for (const [soFar, unsure] of [
      [games, 'no championship side yet'],
      [[...games, game('rcc', 'Alpha', 'Delta', 1, 0, 'championship'), game('rcc', 'Charlie', 'Delta', 1, 0, 'championship')], 'both have played'],
    ] as const) {
      const [f] = forecastGames(soFar, [next('Alpha', 'Charlie')], resolver, priors);
      const ranks = ranksIn(drawRatings(soFar, resolver, priors, pair, 4000, 3)).u16.get('alpha')!;
      const above = ranks.filter((r) => r === 1).length / ranks.length;
      // With no luck of its own and no draws, a game's odds are the chance one strength is above the other.
      const strengthOnly = { ...DEFAULT_PARAMS, gameVar: { outdoor: 0, indoor: 0, festival: 0, small: 0 }, drawMargin: 0 };
      // A championship side still to play is in the odds and not in the ranks, which are about today (§65).
      const toCome = (soFar as readonly RatedGame[]).some((g) => g.role === 'championship') ? 0 : 2 * (DEFAULT_PARAMS.strengthVar / DEFAULT_PARAMS.lambdaSide);
      const { win } = gameOdds(f!.margin, f!.variance - toCome, 'championship', strengthOnly);
      expect(win, unsure).toBeGreaterThan(0.6);
      expect(win, unsure).toBeLessThan(0.95);
      expect(Math.abs(above - win), unsure).toBeLessThan(0.03);
    }
  });

  it('are less sure of a club seen less: more games narrow a margin, a club known from last season alone widens it', () => {
    const priors: SeasonPriors = { ...noPriors, u16: new Map([['rush-devils', 1]]) };
    const variance = (soFar: RatedGame[], b: string) => forecastGames(soFar, [next('Alpha', b)], resolver, priors)[0]!.variance;
    const more = [1, 2, 3, 4].flatMap((i) => games.map((g) => ({ ...g, event: `${g.event}${i}` })));
    expect(variance([...games, ...more], 'Bravo')).toBeLessThan(variance(games, 'Bravo'));
    expect(variance(games, 'Rush Devils')).toBeGreaterThan(variance(games, 'Bravo'));
  });

  it('forecast what predictStrength predicts, and leave out a game with no forecast', () => {
    const fit = fitSeason(games, resolver, noPriors);
    const upcoming = [next('Alpha', 'Delta', 'indoor'), next('Alpha', 'Mystery'), next('Alpha', 'Echo'), next('Alpha Red', 'Alpha Blue', 'showcase')];
    const forecasts = forecastGames(games, upcoming, resolver, noPriors);
    expect(forecasts.map((f) => f.game)).toEqual([upcoming[0]]);
    const at = (t: string) => predictStrength(fit, noPriors, upcoming[0]!, t, resolver)!;
    expect(forecasts[0]!.margin).toBeCloseTo(at('Alpha') - at('Delta'), 5);
  });

  it('give odds that sum to one, even for a level game, surer with a bigger margin and a surer one', () => {
    const level = gameOdds(0, 1, 'championship');
    expect(level.win).toBeCloseTo(level.loss, 6);
    expect(level.win + level.draw + level.loss).toBeCloseTo(1, 10);
    expect(level.draw).toBeGreaterThan(0);
    expect(gameOdds(2, 1, 'championship').win).toBeGreaterThan(gameOdds(1, 1, 'championship').win);
    expect(gameOdds(2, 1, 'championship').win).toBeGreaterThan(gameOdds(2, 4, 'championship').win);
    expect(gameOdds(2, 1, 'championship').win).toBeCloseTo(gameOdds(-2, 1, 'championship').loss, 6);
    // Indoor games are more a matter of luck, and a festival's scores more still.
    expect(gameOdds(2, 1, 'showcase').win).toBeGreaterThan(gameOdds(2, 1, 'indoor').win);
    expect(gameOdds(2, 1, 'indoor').win).toBeGreaterThan(gameOdds(2, 1, 'festival').win);
  });

  it('draw from a seeded generator and read quantiles by nearest rank', () => {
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
