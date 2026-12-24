/**
 * src/store/redirects/jv-games.ts over the JV and freshman games given another host (src/domain/levels/level-hosts.ts),
 * the JV rows left out as second copies (src/domain/levels/level-rows.ts) and the renamed ones: every old address leads to a page and none is a page, in each sport's build. Each build is
 * imported with its own SCVAL_SPORT.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../../src/catalog/sports/current';
import { renamedFreshmanGameRedirects, renamedJvGameRedirects } from '../../../src/store/redirects/jv-games';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(['field-hockey', 'soccer', 'basketball', 'volleyball'] as const satisfies readonly SportId[])('the %s build', (sport) => {
  it('leads each old address of a JV and a freshman game to its page now, once', async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const aliases = await import('../../../src/store/redirects/jv-games');
    const jv = await import('../../../src/store/levels/jv');
    const freshman = await import('../../../src/store/levels/freshman');
    const levels = [
      { path: '/jv/game/', bySlug: jv.getJvGameBySlug, rehosted: jv.getJvRehostedSlugs(), copies: jv.getJvCopySlugs(), redirects: aliases.renamedJvGameRedirects },
      { path: '/freshman/game/', bySlug: freshman.getFreshmanGameBySlug, rehosted: freshman.getFreshmanRehostedSlugs(), copies: {}, redirects: aliases.renamedFreshmanGameRedirects },
    ];
    for (const { path, bySlug, rehosted, copies, redirects } of levels) {
      const isGame = (slug: string) => bySlug(slug) !== undefined;
      const pages = redirects(isGame, rehosted, copies).filter((r) => !r.source.endsWith('/opengraph-image'));
      expect(new Set(pages.map((r) => r.source)).size).toBe(pages.length);
      for (const { source, destination } of pages) {
        expect(isGame(destination.slice(path.length)), destination).toBe(true);
        expect(isGame(source.slice(path.length)), source).toBe(false);
      }
      // The two schools change places, and nothing else of the address does.
      for (const [old, slug] of Object.entries(rehosted)) {
        expect(old.slice(0, 11), old).toBe(slug.slice(0, 11));
        expect(old.slice(11).split(/-at-|-vs-/)[1].replace(/-\d+$/, ''), old).toBe(slug.slice(11).split(/-at-|-vs-/)[0]);
      }
      // A second copy keeps its day and the school that entered it.
      for (const [old, slug] of Object.entries(copies)) {
        expect(old.slice(0, 11), old).toBe(slug.slice(0, 11));
        const own = old.slice(11).split(/-at-|-vs-/).filter((side) => side !== 'non-jv-team');
        expect(own, old).toHaveLength(1);
        expect(slug.slice(11).split(/-at-|-vs-/), old).toContain(own[0]);
      }
    }
  });
});

describe('the redirects of a level', () => {
  const rehosted = { '2026-09-15-alpha-at-beta': '2026-09-15-beta-at-alpha' };
  const isGame = (slug: string) => slug === '2026-09-15-beta-at-alpha';

  it('carry a game’s page and its card from the address with the other host', () => {
    expect(renamedJvGameRedirects(isGame, rehosted)).toEqual([
      { source: '/jv/game/2026-09-15-alpha-at-beta', destination: '/jv/game/2026-09-15-beta-at-alpha', permanent: true },
      { source: '/jv/game/2026-09-15-alpha-at-beta/opengraph-image', destination: '/jv/game/2026-09-15-beta-at-alpha/opengraph-image', permanent: true },
    ]);
    expect(renamedFreshmanGameRedirects(isGame, rehosted).map((r) => r.source)).toEqual([
      '/freshman/game/2026-09-15-alpha-at-beta',
      '/freshman/game/2026-09-15-alpha-at-beta/opengraph-image',
    ]);
  });

  it('never lead from an address that is a game’s page, or to one that is not', () => {
    expect(renamedJvGameRedirects(() => true, rehosted)).toEqual([]);
    expect(renamedJvGameRedirects(() => false, rehosted)).toEqual([]);
  });
});
