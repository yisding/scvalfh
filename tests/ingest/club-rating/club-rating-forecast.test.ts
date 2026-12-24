/**
 * How well the national club rating predicts (DESIGN §53.1, §64, §65): every event from the games before it well enough to
 * publish, its win odds better than a coin flip and as sure as they say, and its rank ranges holding where the clubs
 * turn out to have stood as often as they say.
 */

import { describe, expect, it } from 'vitest';

import { checkRanges, checkRating, DEFAULT_BUILD, poolChecks, scoreForecasts, seasonFits, seasonPriors, type CheckResult } from '../../../src/ingest/club-rating/build';
import { readRatedGames } from '../../../src/ingest/club-rating/games';
import { makeResolver, readIdentity } from '../../../src/ingest/club-rating/identity';
import { DEFAULT_PARAMS } from '../../../src/ingest/club-rating/params';
import { forecastGames, forecastMargins } from '../../../src/ingest/club-rating/forecast';
import { REPO } from '../../support/helpers';

const games = readRatedGames(REPO);
const identity = readIdentity(REPO);
const resolver = makeResolver(identity);
const fitOf = (season: string) => seasonFits(games, resolver, season).fits;

const checked = new Map<string, CheckResult[]>();
/** A season's whole check, odds included, run once. */
const checks = (season: string) => {
  if (!checked.has(season)) checked.set(season, checkRating(games, identity, season));
  return checked.get(season)!;
};
const marginsOf = new WeakMap<typeof games, Map<string, CheckResult[]>>();
/** A season's check of the margins alone, for comparing choices; each list of games and choice run once. */
const margins = (gs: typeof games, season: string, p = DEFAULT_PARAMS) => {
  if (!marginsOf.has(gs)) marginsOf.set(gs, new Map());
  const runs = marginsOf.get(gs)!;
  const key = `${season} ${JSON.stringify(p)}`;
  if (!runs.has(key)) runs.set(key, checkRating(gs, identity, season, p, false));
  return runs.get(key)!;
};

describe('the forward-chain test (§53.1): each event predicted from the season’s games before it', () => {
  const results = [...checks('2025-26'), ...checks('2026-27')];
  const of = checks;

  it('picks most championship winners, at every age, and their margins within 2.25 goals', () => {
    const championships = of('2025-26').filter((r) => r.role === 'championship');
    expect(championships.map((r) => r.age)).toEqual(['u14', 'u16', 'u19']);
    for (const r of championships) {
      expect(r.decisive, r.age).toBeGreaterThan(150);
      expect(r.hit, r.age).toBeGreaterThan(0.7);
    }
    const pooled = poolChecks(of('2025-26'), 'championship');
    expect(pooled.hit).toBeGreaterThan(0.75);
    expect(pooled.rmse).toBeLessThan(2.25);
  });

  it('counts a level forecast as a miss, and in no band of favourites', () => {
    const made = (event: string, date: string, score: [number, number]): (typeof games)[number] => ({ event, role: 'championship', season: '2024-25', age: 'u16', date, teams: ['WC Eagles', 'Windy City'], score });
    // The clubs' only earlier game is level, so the next event's forecasts are; each club then wins one.
    const own = [made('first', '2025-01-01', [0, 0]), made('second', '2025-02-01', [1, 0]), made('second', '2025-02-01', [0, 1])];
    const [r] = checkRating(own, identity, '2024-25');
    expect(r).toMatchObject({ games: 2, decisive: 2, hit: 0 });
    expect(r!.odds!.bands.every((b) => b.games === 0)).toBe(true);
  });

  it('predicts the championships better with a club’s depth than without it, in both seasons (§60)', () => {
    const champs = (season: string, depthSpread: number) =>
      poolChecks(margins(games, season, { ...DEFAULT_PARAMS, depthSpread }), 'championship');
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(season, DEFAULT_PARAMS.depthSpread), champs(season, 0)];
      expect(w.hit, season).toBeGreaterThan(wo.hit);
      expect(w.rmse, season).toBeLessThan(wo.rmse - 0.1);
    }
  });

  it('predicts them better with depth as it is counted now than with either rule before it, in both seasons (§66)', () => {
    const champs = (season: string, p: Partial<typeof DEFAULT_PARAMS>) => poolChecks(margins(games, season, { ...DEFAULT_PARAMS, ...p }), 'championship').rmse;
    for (const season of ['2024-25', '2025-26']) {
      const now = champs(season, {});
      // §60: the most teams at any one event. §64.2: the same, an indoor team counting 0.6.
      expect(now, season).toBeLessThan(champs(season, { secondEvent: 0, indoorTeam: 1, depthSpread: 2 }) - 0.02);
      expect(now, season).toBeLessThan(champs(season, { secondEvent: 0, indoorTeam: 0.6, depthSpread: 3 }) - 0.005);
    }
  });

  it('does not overrate a club for depth it has shown once (§66)', () => {
    /** How far clubs of several teams at one event, their only one by the day, beat the rating at the championships, in goals. */
    const beat = (secondEvent: number) => {
      const p = { ...DEFAULT_PARAMS, secondEvent };
      const misses: number[] = [];
      for (const [season, days] of [
        ['2024-25', ['2024-12-22', '2025-01-20', '2025-02-10', '2025-03-15']],
        ['2025-26', ['2025-12-22', '2026-01-20', '2026-02-10', '2026-03-15']],
      ] as const)
        for (const day of days) {
          const { fits, priors } = seasonFits(games, resolver, season, p, day);
          const championships = games.filter((g) => g.season === season && g.role === 'championship');
          for (const { game, margin } of forecastMargins(fits, priors ?? { u14: new Map(), u16: new Map(), u19: new Map() }, championships, resolver)) {
            const cap = (x: number) => Math.max(-p.cap, Math.min(p.cap, x));
            const miss = cap(game.score[0] - game.score[1]) - cap(margin);
            const { age } = game;
            if (age === 'open') throw new Error('no championship is an open division');
            game.teams.forEach((t, i) => {
              const showings = fits[age].clubs.get(resolver.resolve(t).club!)?.showings;
              if (showings?.length === 1 && showings[0]!.teams > 1) misses.push(i === 0 ? miss : -miss);
            });
          }
        }
      expect(misses.length).toBeGreaterThan(900);
      return misses.reduce((s, x) => s + x, 0) / misses.length;
    };
    expect(Math.abs(beat(DEFAULT_PARAMS.secondEvent))).toBeLessThan(0.1);
    expect(beat(0)).toBeLessThan(-0.25);
  });

  it('picks most showcase and indoor winners, from last season alone at this season’s first showcases', () => {
    expect(poolChecks(of('2025-26'), 'showcase').hit).toBeGreaterThan(0.57);
    expect(poolChecks(of('2026-27'), 'showcase').hit).toBeGreaterThan(0.64);
    expect(poolChecks(results, 'indoor').hit).toBeGreaterThan(0.63);
  });

  it('predicts indoor games better for knowing a named team from its earlier events (§61)', () => {
    const all = (lambdaTeam: number) =>
      ['2024-25', '2025-26', '2026-27'].flatMap((season) => margins(games, season, { ...DEFAULT_PARAMS, lambdaTeam }));
    const [w, wo] = [all(DEFAULT_PARAMS.lambdaTeam), all(0)];
    expect(poolChecks(w, 'indoor').hit).toBeGreaterThan(poolChecks(wo, 'indoor').hit + 0.02);
    expect(poolChecks(w, 'indoor').rmse).toBeLessThan(poolChecks(wo, 'indoor').rmse - 0.05);
    expect(poolChecks(w, 'championship').rmse).toBeLessThan(poolChecks(wo, 'championship').rmse);
  });

  it('weighs the National Indoor Festivals so they cost the championships next to nothing (§55.3)', () => {
    const without = games.filter((g) => g.role !== 'festival');
    expect(without.length).toBeLessThan(games.length);
    const champs = (gs: typeof games, season: string) => poolChecks(margins(gs, season), 'championship');
    // Winners over both seasons' 1,283 decided games: in one season half a point is three games, which chance alone moves
    // either way (§68.5). The margin error, steadier, is held in each.
    const won = { with: 0, without: 0, of: 0 };
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(games, season), champs(without, season)];
      won.with += w.hit * w.decisive;
      won.without += wo.hit * wo.decisive;
      won.of += w.decisive;
      expect(w.decisive, season).toBe(wo.decisive);
      expect(w.rmse, season).toBeLessThan(wo.rmse + 0.01);
    }
    expect(won.with / won.of).toBeGreaterThan(won.without / won.of - 0.005);
  });

  it('knows U-14 better for its 7v7 and co-ed games, and the championships no worse (§70)', () => {
    const fresh = (g: (typeof games)[number]) => g.role === 'small' || g.role === 'coed';
    const without = games.filter((g) => !fresh(g));
    expect(games.length - without.length).toBeGreaterThan(500);
    const seasons = ['2024-25', '2025-26', '2026-27'];
    // Scored on the games both can forecast: girls' eleven a side and indoor.
    const [w, wo] = [games, without].map((gs) => seasons.flatMap((s) => margins(gs, s)).filter((r) => r.role !== 'small' && r.role !== 'coed'));
    const u14 = (rs: CheckResult[]) => poolChecks(rs.filter((r) => r.age === 'u14'));
    expect(u14(wo!).games).toBeGreaterThan(1800);
    expect(u14(w!).games).toBeGreaterThan(u14(wo!).games + 50);
    expect(u14(w!).rmse).toBeLessThan(u14(wo!).rmse - 0.01);
    expect(poolChecks(w!).rmse).toBeLessThan(poolChecks(wo!).rmse);
    const [cw, cwo] = [poolChecks(w!, 'championship'), poolChecks(wo!, 'championship')];
    expect(cw.rmse).toBeLessThan(cwo.rmse);
    expect(cw.hit * cw.decisive).toBeGreaterThanOrEqual(cwo.hit * cwo.decisive);
  });

  it('forecasts 7v7 games better for knowing a side beside its club’s eleven is the reserve (§70.3)', () => {
    const small = (reserve: number) => poolChecks(['2024-25', '2025-26', '2026-27'].flatMap((s) => margins(games, s, { ...DEFAULT_PARAMS, reserve })), 'small');
    const [held, not] = [small(DEFAULT_PARAMS.reserve), small(0)];
    expect(held.games).toBeGreaterThan(200);
    expect(held.rmse).toBeLessThan(not.rmse - 0.05);
  });

  it('forecasts events whose pools were drawn by strength better for pulling them toward level, in both seasons (§72.2)', () => {
    for (const season of ['2025-26', '2026-27']) {
      const seeded = games.filter((g) => g.season === season && g.seeded && g.role === 'showcase');
      expect(seeded.length, season).toBeGreaterThan(700);
      const priors = seasonPriors(games, resolver, season)!;
      const start = seeded.reduce((m, g) => (g.date < m ? g.date : m), seeded[0]!.date);
      const soFar = games.filter((g) => g.season === season && g.date < start);
      const run = (seededMargin: number) => poolChecks(scoreForecasts(forecastGames(soFar, seeded, resolver, priors, { ...DEFAULT_PARAMS, seededMargin }), season));
      const [pulled, not] = [run(DEFAULT_PARAMS.seededMargin), run(1)];
      expect(pulled.rmse, season).toBeLessThan(not.rmse - 0.03);
      expect(pulled.odds!.logLoss, season).toBeLessThan(not.odds!.logLoss - 0.005);
      // The favourites stay who they were.
      expect(pulled.hit, season).toBe(not.hit);
    }
  });

  it('never predicts a game from itself or a later one: an event’s first day bounds what is fit', () => {
    const nit = games.filter((g) => g.event === 'nit-u16-2026');
    const first = nit.reduce((m, g) => (g.date < m ? g.date : m), nit[0]!.date);
    const before = seasonFits(games, resolver, '2025-26', DEFAULT_BUILD.params, first).fits.u16;
    expect([...before.clubs.values()].some((c) => c.events.includes('nit-u16-2026'))).toBe(false);
    expect([...fitOf('2025-26').u16.clubs.values()].some((c) => c.events.includes('nit-u16-2026'))).toBe(true);
  });
});

describe('the win odds (§64.4)', () => {
  const all = () => ['2024-25', '2025-26', '2026-27'].flatMap(checks);

  it('beat a coin flip at every championship, showcase and indoor season', () => {
    for (const season of ['2024-25', '2025-26', '2026-27'])
      for (const role of ['championship', 'showcase', 'indoor'] as const) {
        const { games: n, odds } = poolChecks(checks(season), role);
        if (n > 0) expect(odds!.logLoss, `${season} ${role}`).toBeLessThan(odds!.coinLoss - 0.03);
      }
    const championships = poolChecks(all(), 'championship').odds!;
    expect(championships.logLoss).toBeLessThan(championships.coinLoss - 0.15);
  });

  it('are as sure as they say: favourites win about as often as the chance they were given', () => {
    const { bands } = poolChecks(all()).odds!;
    expect(bands.map((b) => b.from)).toEqual([0.5, 0.6, 0.7, 0.8, 0.9]);
    for (const b of bands) {
      expect(b.games, `${b.from}`).toBeGreaterThan(200);
      expect(Math.abs(b.won - b.said), `${b.from}`).toBeLessThan(0.04);
    }
  });
});

describe('the rank ranges (§64.3, §65)', () => {
  it('hold four in five of the ranks the whole season says the clubs had that day', () => {
    for (const season of ['2024-25', '2025-26']) {
      const r = checkRanges(games, identity, season)!;
      expect(r.clubs, season).toBeGreaterThan(300);
      expect(r.held, season).toBeGreaterThan(0.77);
      expect(r.held, season).toBeLessThan(0.9);
      expect(r.topWidth, season).toBeLessThan(r.width);
    }
    expect(checkRanges(games, identity, '2026-27')).toBeNull();
  });
});
