/**
 * What a team's label, a club's best named team and last season's surplus add to the national club rating's forecasts
 * (DESIGN §76), against the model without them. 2023-24 chose nothing: it was captured to judge the first two (§76.5), and
 * with no season before it, it has no surplus to carry.
 */

import { describe, expect, it } from 'vitest';

import { poolChecks } from '../../../src/ingest/club-rating/build';
import { margins } from '../../support/club-rating-checks';

const without = { labels: { lambdaLabel: 0, lambdaMark: 0 }, best: { bestTeam: 0 }, surplus: { surplusCarry: 0 } };

describe('the forward-chain test, with a club’s names for its teams and without (§76)', () => {
  it('picks more winners and closer margins in every season with all three', () => {
    for (const season of ['2023-24', '2024-25', '2025-26', '2026-27']) {
      const [w, wo] = [{}, { ...without.labels, ...without.best, ...without.surplus }].map((change) => poolChecks(margins(season, change)));
      expect(w!.games, season).toBe(wo!.games);
      expect(w!.hit, season).toBeGreaterThan(wo!.hit + 0.01);
      expect(w!.rmse, season).toBeLessThan(wo!.rmse - 0.04);
    }
  });

  it('forecasts every kind of game closer for knowing what a label, a number and a colour mean, in every season (§76.2)', () => {
    for (const season of ['2023-24', '2024-25', '2025-26', '2026-27'])
      for (const role of ['showcase', 'indoor'] as const)
        expect(poolChecks(margins(season), role).rmse, `${season} ${role}`).toBeLessThan(poolChecks(margins(season, without.labels), role).rmse - 0.03);
  });

  it('forecasts the championships closer for a club’s best named team, and for last season’s championships (§76.3, §76.4)', () => {
    const champs = (season: string, change = {}) => poolChecks(margins(season, change), 'championship').rmse;
    for (const season of ['2023-24', '2024-25', '2025-26']) expect(champs(season), season).toBeLessThan(champs(season, without.best) - 0.02);
    for (const season of ['2024-25', '2025-26']) expect(champs(season), season).toBeLessThan(champs(season, without.surplus) - 0.04);
  });
});
