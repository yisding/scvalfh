/**
 * Teams level in the table, one of which has played none of the others: a stage read from the games among them has
 * nothing to say about that team, so every such stage is skipped (LeagueRules.h2hUnmet 'skip'; docs/LEAGUE-RULES.md,
 * "How the engine reads a tie"). Each case sets its own sport before importing the engine. Synthetic games only.
 */
import { afterAll, describe, expect, it, vi } from 'vitest';

import type { Standing } from '../../../src/model/standings';

type Spec = [home: string, away: string, hs: number, as: number];

/** The rows of `division` under `sport`, over finals played on successive days from `from`. */
async function table(sport: string, division: string, from: string, specs: readonly Spec[]): Promise<Map<string, Standing>> {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const { computeStandings } = await import('../../../src/domain/standings/engine');
  const { game } = await import('../../support/game-builder');
  const games = specs.map(([home, away, hs, as], i) => {
    const date = new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
    return game({ home, away, hs, as, date });
  });
  return new Map(computeStandings(games).filter((r) => r.division === division).map((r) => [r.slug, r]));
}

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('a tied team that has played none of its tie-mates', () => {
  it('VAL soccer: no goal differential is read for it, so the four share the place', async () => {
    const rows = await table('val-soccer', 'val', '2026-12-14', [
      ['sunnyvale-ms', 'lawson', 3, 0], ['lawson', 'columbia', 1, 0],
      ['columbia', 'hyde', 2, 0], ['miller', 'crittenden', 2, 0],
    ]);
    const level = ['columbia', 'lawson', 'miller', 'sunnyvale-ms'];
    for (const slug of level) {
      const r = rows.get(slug)!;
      expect(r.computed.pts, slug).toBe(3);
      expect(r.computed.place, slug).toBe(1);
      expect(r.tiebreak, slug).toMatchObject({ resolvedBy: 'no-rule', shared: true });
    }
  });

  it('VAL soccer: three that have all met are separated by the goal differential among them', async () => {
    const rows = await table('val-soccer', 'val', '2026-12-14', [
      ['sunnyvale-ms', 'lawson', 3, 0], ['lawson', 'columbia', 1, 0], ['columbia', 'sunnyvale-ms', 1, 0],
    ]);
    expect(['sunnyvale-ms', 'columbia', 'lawson'].map((slug) => rows.get(slug)!.computed.place)).toEqual([1, 2, 3]);
    expect(rows.get('columbia')!.tiebreak).toMatchObject({ resolvedBy: 'h2h-goal-diff', shared: false });
  });

  it('SCVAL volleyball: no set ratio is read for it, so the three share the place', async () => {
    // Homestead beat Los Altos; Los Gatos has met neither. Each is 1-1.
    const rows = await table('volleyball', 'de-anza', '2026-09-15', [
      ['homestead', 'los-altos', 3, 0], ['los-altos', 'palo-alto', 3, 0], ['cupertino', 'homestead', 3, 0],
      ['los-gatos', 'palo-alto', 3, 0], ['cupertino', 'los-gatos', 3, 0],
    ]);
    for (const slug of ['homestead', 'los-altos', 'los-gatos']) {
      const r = rows.get(slug)!;
      expect(r.computed.winPct, slug).toBe(0.5);
      expect(r.computed.place, slug).toBe(2);
      expect(r.tiebreak, slug).toMatchObject({ resolvedBy: 'set-points', shared: true });
    }
  });
});
