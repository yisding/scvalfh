/**
 * The description of a scheduled league game (src/site/features/game/game-sentences.ts) in every single-table league of
 * the basketball build, over its fixture snapshot with a game of each league set by the test: the article before the
 * league's short name is the one its first letter is read with.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../../src/model/snapshot';

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('the description of a scheduled league game (basketball)', () => {
  it('says "an SCCAL league game" and "a WCAL league game"', async () => {
    vi.stubEnv('SCVAL_SPORT', 'basketball');
    vi.resetModules();
    const { game, withGames } = await import('../../../support/game-builder');
    const { REPO, writeTempSnapshot } = await import('../../../support/helpers');
    const { teamsInLeague } = await import('../../../../src/catalog/teams/teams');
    const games = (['sccal', 'wcal', 'wbal'] as const).map((league) => {
      const [home, away] = teamsInLeague(league);
      return game({ home: home.slug, away: away.slug, status: 'scheduled', date: '2027-01-15' });
    });
    const base = JSON.parse(readFileSync(path.join(REPO, 'tests/fixtures/basketball/snapshot.json'), 'utf8')) as Snapshot;
    const staged = withGames(base, [...base.games, ...games], { fetchedAt: '2027-01-10T20:00:00.000Z' });
    vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(staged, 'league-game-articles'));
    vi.resetModules();
    const { buildGameViewOf } = await import('../../../../src/site/features/game/game-view');
    const { gameDescription } = await import('../../../../src/site/features/game/game-sentences');
    const said = games.map((g) => gameDescription(buildGameViewOf(g.contestId)!).match(/ — (an? \S+ league game) in /)?.[1]);
    expect(said).toEqual(['an SCCAL league game', 'a WCAL league game', 'a WBAL league game']);
  });
});
