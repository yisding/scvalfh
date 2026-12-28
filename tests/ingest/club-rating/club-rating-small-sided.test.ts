/**
 * What the national club rating gains from 7v7 and co-ed games, from holding back a side beside its club's eleven, from
 * believing depth shown once by half, and from pulling strength-drawn pools toward level (DESIGN §66, §70, §72.2).
 */

import { describe, expect, it } from 'vitest';

import { poolChecks, scoreForecasts, seasonFits, seasonPriors, type CheckResult } from '../../../src/ingest/club-rating/build';
import { forecastGames, forecastMargins } from '../../../src/ingest/club-rating/forecast';
import { DEFAULT_PARAMS } from '../../../src/ingest/club-rating/params';
import { games, margins, resolver } from '../../support/club-rating-checks';

describe('the forward-chain test, with a kind of game or a rule and without (§53.1)', () => {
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

  it('knows U-14 better for its 7v7 and co-ed games, and the championships no worse (§70)', () => {
    const fresh = (g: (typeof games)[number]) => g.role === 'small' || g.role === 'coed';
    const without = games.filter((g) => !fresh(g));
    expect(games.length - without.length).toBeGreaterThan(500);
    const seasons = ['2024-25', '2025-26', '2026-27'];
    // Scored on the games both can forecast: girls' eleven a side and indoor.
    const [w, wo] = [games, without].map((gs) => seasons.flatMap((s) => margins(s, {}, gs)).filter((r) => r.role !== 'small' && r.role !== 'coed'));
    const u14 = (rs: CheckResult[]) => poolChecks(rs.filter((r) => r.age === 'u14'));
    expect(u14(wo!).games).toBeGreaterThan(1800);
    expect(u14(w!).games).toBeGreaterThan(u14(wo!).games + 40);
    expect(u14(w!).rmse).toBeLessThan(u14(wo!).rmse - 0.01);
    expect(poolChecks(w!).rmse).toBeLessThan(poolChecks(wo!).rmse);
    const [cw, cwo] = [poolChecks(w!, 'championship'), poolChecks(wo!, 'championship')];
    expect(cw.rmse).toBeLessThan(cwo.rmse);
    expect(cw.hit * cw.decisive).toBeGreaterThanOrEqual(cwo.hit * cwo.decisive);
  });

  it('forecasts 7v7 games better for knowing a side beside its club’s eleven is the reserve (§70.3)', () => {
    const small = (reserve: number) => poolChecks(['2024-25', '2025-26', '2026-27'].flatMap((s) => margins(s, { reserve })), 'small');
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
      // By 0.025 goals in 2025 and 0.010 in 2026.
      expect(pulled.rmse, season).toBeLessThan(not.rmse - 0.005);
      expect(pulled.odds!.logLoss, season).toBeLessThan(not.odds!.logLoss);
      // The favourites stay who they were.
      expect(pulled.hit, season).toBe(not.hit);
    }
  });
});
