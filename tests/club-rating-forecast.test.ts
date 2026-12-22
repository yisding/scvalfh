/**
 * How well the national club rating predicts (DESIGN §53.1, §64, §65): every event from the games before it well enough to
 * publish, its win odds better than a coin flip and as sure as they say, and its rank ranges holding where the clubs
 * turn out to have stood as often as they say.
 */

import { describe, expect, it } from 'vitest';

import { checkRanges, checkRating, DEFAULT_BUILD, poolChecks, seasonFits, type CheckResult } from '../scripts/lib/club-rating/build';
import { readRatedGames } from '../scripts/lib/club-rating/games';
import { makeResolver, readIdentity } from '../scripts/lib/club-rating/identity';
import { DEFAULT_PARAMS } from '../scripts/lib/club-rating/model';
import { REPO } from './helpers';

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
/** A season's check of the margins alone, for comparing choices. */
const margins = (gs: typeof games, season: string, p = DEFAULT_PARAMS) => checkRating(gs, identity, season, p, false);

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

  it('predicts the championships better with a club’s depth than without it, in both seasons (§60)', () => {
    const champs = (season: string, depthSpread: number) =>
      poolChecks(margins(games, season, { ...DEFAULT_PARAMS, depthSpread }), 'championship');
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(season, DEFAULT_PARAMS.depthSpread), champs(season, 0)];
      expect(w.hit, season).toBeGreaterThan(wo.hit);
      expect(w.rmse, season).toBeLessThan(wo.rmse - 0.1);
    }
  });

  it('predicts them better with an indoor team counting for less than an outdoor one, in both seasons (§64.2)', () => {
    const champs = (season: string, indoorTeam: number) => poolChecks(margins(games, season, { ...DEFAULT_PARAMS, indoorTeam }), 'championship');
    for (const season of ['2024-25', '2025-26']) expect(champs(season, DEFAULT_PARAMS.indoorTeam).rmse, season).toBeLessThan(champs(season, 1).rmse);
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
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(games, season), champs(without, season)];
      expect(w.hit, season).toBeGreaterThan(wo.hit - 0.005);
      expect(w.rmse, season).toBeLessThan(wo.rmse + 0.01);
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
