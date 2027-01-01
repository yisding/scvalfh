/**
 * The season series on a game's page (src/site/features/game/season-series.ts): every meeting of the same two schools,
 * and no other.
 */
import { afterAll, describe, expect, it, vi } from 'vitest';

import { snapshot } from '../../../../src/store/season/snapshot';
import { game, withGames } from '../../../support/game-builder';
import { writeTempSnapshot } from '../../../support/helpers';

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('the season series against an outside school', () => {
  it('leaves out another school of the same name', async () => {
    const against = (teamId: string, name: string, date: string) => {
      const g = game({ home: 'fremont', away: 'cupertino', hs: 2, as: 1, date, league: false });
      return { ...g, away: { ...g.away, slug: null, teamId, name } };
    };
    const first = against('one', 'Centennial', '2026-09-09');
    const again = against('one', 'Centennial (Corona)', '2026-09-16');
    const namesake = against('two', 'Centennial', '2026-09-23');
    vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(withGames(snapshot, [first, again, namesake]), 'season-series'));
    vi.resetModules();
    const { seriesGames, seriesSummary } = await import('../../../../src/site/features/game/season-series');
    const ids = (games: { contestId: string }[]) => games.map((g) => g.contestId);
    expect(ids(seriesGames(first))).toEqual(ids([first, again]));
    expect(ids(seriesGames(namesake))).toEqual(ids([namesake]));
    expect(seriesSummary(namesake, seriesGames(namesake), 'Fremont', 'Centennial')).toContain('1-0');
  });
});
