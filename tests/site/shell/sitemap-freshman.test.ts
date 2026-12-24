/**
 * The sitemap's freshman addresses (src/site/shell/sitemap-entries.ts) are the ones the /freshman hub links: a league
 * page for each league with a listed freshman game, and none for a league without one, whose page is empty. Over the
 * soccer build with a built freshman file: one game between two SCVAL schools and one between a WCAL and an SCVAL
 * school.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../support/home-build';

describe('the sitemap’s freshman pages', () => {
  let listed: string[];

  beforeAll(async () => {
    stubBuild('soccer');
    const { getTeamBySlug } = await import('../../../src/catalog/teams/teams');
    const side = (slug: string) => ({ slug, teamId: getTeamBySlug(slug)!.id });
    const games = [
      { contestId: 'one', home: side('los-altos'), away: side('mountain-view') },
      { contestId: 'two', home: side('mitty'), away: side('palo-alto') },
    ];
    vi.doMock('../../../src/store/levels/freshman', async (original) => ({
      ...(await original<typeof import('../../../src/store/levels/freshman')>()),
      hasFreshmanLevel: () => true,
      getFreshmanGames: () => games,
      getFreshmanFetchedAt: () => '2026-12-20T15:00:00.000Z',
      freshmanGameHref: (game: { contestId: string }) => `/freshman/game/${game.contestId}`,
    }));
    const sitemap = (await import('../../../app/sitemap')).default;
    listed = (await sitemap()).map((e) => new URL(e.url).pathname);
  }, 120_000);

  afterAll(() => {
    vi.doUnmock('../../../src/store/levels/freshman');
    restoreBuild();
  });

  it('list the hub and the leagues with a game, and no league without one', () => {
    expect(listed.filter((p) => /^\/freshman(\/[a-z-]+)?$/.test(p)).sort()).toEqual(['/freshman', '/freshman/scval', '/freshman/wcal']);
  });

  it('are fewer than the JV ones, which every league has', async () => {
    const { LEAGUE_IDS } = await import('../../../src/catalog/leagues/leagues');
    expect(listed.filter((p) => /^\/jv\/[a-z-]+$/.test(p)).sort()).toEqual(LEAGUE_IDS.map((id) => `/jv/${id}`).sort());
  });
});
