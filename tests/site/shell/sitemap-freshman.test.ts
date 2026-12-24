/**
 * The sitemap's freshman addresses (src/site/shell/sitemap-entries.ts) are the ones the /freshman hub links: a league
 * page for each league with a listed freshman game, and none for a league without one, whose page is empty and marked
 * `noindex`; scripts/checks/assert-vinext-prerender.ts holds a build to both. Over the soccer build with a built
 * freshman file: one game between two SCVAL schools and one between a WCAL and an SCVAL school.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../support/home-build';

describe('the sitemap’s freshman pages', () => {
  let listed: string[];

  beforeAll(async () => {
    stubBuild('soccer');
    const { game } = await import('../../support/game-builder');
    const games = [
      game({ home: 'los-altos', away: 'mountain-view', date: '2026-12-16' }),
      game({ home: 'mitty', away: 'palo-alto', date: '2026-12-17', league: false }),
    ];
    vi.doMock('../../../src/store/levels/freshman', async (original) => ({
      ...(await original<typeof import('../../../src/store/levels/freshman')>()),
      hasFreshmanLevel: () => true,
      getFreshmanGames: () => games,
      getFreshmanGameSlugs: () => games.map((g) => g.contestId),
      getFreshmanFetchedAt: () => '2026-12-20T15:00:00.000Z',
      freshmanGameHref: (g: { contestId: string }) => `/freshman/game/${g.contestId}`,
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

  it('leaves out exactly the pages the prerender check expects to be noindex, and those say so', async () => {
    const { LEAGUE_IDS } = await import('../../../src/catalog/leagues/leagues');
    const { emptyFreshmanLeagues } = await import('../../../scripts/checks/lib/prerender/expected-families');
    const { generateMetadata } = await import('../../../app/freshman/[league]/page');
    const empty = emptyFreshmanLeagues();
    expect(empty).toEqual(LEAGUE_IDS.filter((id) => !listed.includes(`/freshman/${id}`)));
    expect(empty).not.toHaveLength(0);
    for (const league of LEAGUE_IDS) {
      const { robots } = await generateMetadata({ params: Promise.resolve({ league }), searchParams: Promise.resolve({}) });
      expect(robots, league).toEqual(empty.includes(league) ? { index: false, follow: false } : undefined);
    }
  });

  it('are fewer than the JV ones, which every league has', async () => {
    const { LEAGUE_IDS } = await import('../../../src/catalog/leagues/leagues');
    expect(listed.filter((p) => /^\/jv\/[a-z-]+$/.test(p)).sort()).toEqual(LEAGUE_IDS.map((id) => `/jv/${id}`).sort());
  });
});
