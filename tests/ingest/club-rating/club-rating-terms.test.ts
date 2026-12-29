/**
 * What each term of the national club rating adds to its forecasts, against the model without it (DESIGN §55.3, §60, §61,
 * §66): a club's depth and how it is counted, a named team's own level, and the festivals' small weight.
 */

import { describe, expect, it } from 'vitest';

import { poolChecks } from '../../../src/ingest/club-rating/build';
import { DEFAULT_PARAMS, type RatingParams } from '../../../src/ingest/club-rating/params';
import { games, margins } from '../../support/club-rating-checks';

describe('the forward-chain test, with a term and without (§53.1)', () => {
  it('predicts the championships better with a club’s depth than without it, in both seasons (§60)', () => {
    const seasons = ['2024-25', '2025-26'];
    const champs = (of: readonly string[], depthSpread: number) =>
      poolChecks(of.flatMap((season) => margins(season, { depthSpread })), 'championship');
    // The winners picked, over both seasons' 1,308 games together: 1,039 against 1,035. In 2025-26 alone it is 541 against 542 (§81.7).
    expect(champs(seasons, DEFAULT_PARAMS.depthSpread).hit).toBeGreaterThan(champs(seasons, 0).hit);
    for (const season of seasons) {
      const [w, wo] = [champs([season], DEFAULT_PARAMS.depthSpread), champs([season], 0)];
      // .155 and .075. The second was .086 while RUSH's and VCRD's Cal Cup teams counted as RUSH Devils' depth (§52.2).
      expect(w.rmse, season).toBeLessThan(wo.rmse - 0.07);
    }
  });

  it('predicts them better with depth as it is counted now than with either rule before it, in both seasons (§66)', () => {
    const champs = (season: string, p: Partial<RatingParams>) => poolChecks(margins(season, { ...p }), 'championship').rmse;
    for (const season of ['2024-25', '2025-26']) {
      const now = champs(season, {});
      // §60: the most teams at any one event. §64.2: the same, an indoor team counting 0.6.
      expect(now, season).toBeLessThan(champs(season, { secondEvent: 0, indoorTeam: 1, depthSpread: 2 }) - 0.02);
      expect(now, season).toBeLessThan(champs(season, { secondEvent: 0, indoorTeam: 0.6, depthSpread: 3 }) - 0.005);
    }
  });

  it('predicts indoor games better for knowing a named team from its earlier events (§61)', () => {
    // By less than §61 found alone: a team's label says part of it from the first event (§76.2).
    const all = (lambdaTeam: number) =>
      ['2024-25', '2025-26', '2026-27'].flatMap((season) => margins(season, { lambdaTeam }));
    const [w, wo] = [all(DEFAULT_PARAMS.lambdaTeam), all(0)];
    expect(poolChecks(w, 'indoor').hit).toBeGreaterThan(poolChecks(wo, 'indoor').hit);
    expect(poolChecks(w, 'indoor').rmse).toBeLessThan(poolChecks(wo, 'indoor').rmse - 0.02);
    expect(poolChecks(w, 'championship').rmse).toBeLessThan(poolChecks(wo, 'championship').rmse);
    // Six checks of a season, the most of any test here: on a busy machine they pass a minute.
  }, 120_000);

  it('weighs the National Indoor Festivals so they cost the championships next to nothing (§55.3)', () => {
    const without = games.filter((g) => g.role !== 'festival');
    expect(without.length).toBeLessThan(games.length);
    const champs = (gs: typeof games, season: string) => poolChecks(margins(season, {}, gs), 'championship');
    // Winners over both seasons' decided games: in one season half a point is three games, which chance alone moves
    // either way (§68.5). The margin error, steadier, is held in each.
    const won = { with: 0, without: 0, of: 0 };
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(games, season), champs(without, season)];
      won.with += w.hit * w.decisive;
      won.without += wo.hit * wo.decisive;
      won.of += w.decisive;
      expect(w.decisive, season).toBe(wo.decisive);
      expect(w.rmse, season).toBeLessThan(wo.rmse + 0.02);
    }
    expect(won.with / won.of).toBeGreaterThan(won.without / won.of - 0.005);
  });
});
