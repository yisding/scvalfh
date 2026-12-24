/**
 * Every old game URL arrives, in the committed snapshot of each sport this run checks (./sport.ts; DESIGN §15.2):
 * proxy.ts, next.config.ts `redirects()` and src/store/redirects/games.ts against the games as src/store/season/snapshot.ts reads them.
 *
 * A segment is followed the way the servers answer it (`redirects` run before the proxy,
 * node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md "Execution order"): a
 * next.config rule first, else proxy.ts called with a real NextRequest, until it is a page or nothing answers.
 * The proxy reads the file as stored and the pages read it through src/store/season/snapshot.ts, so this is also the check that
 * the two agree on every game: each of a game's aliases must end at that game's slug. In a snapshot written before
 * slugs that includes every game's id, the URL it was published at; a game first listed since has no alias, and
 * its id was never a URL. The pure rules of src/store/redirects/games.ts are in tests/store/redirects/game-aliases.test.ts.
 */

import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { gameIdToParam } from '../../src/domain/games/game-id';
import type { SportId } from '../../src/catalog/sports/current';
import { REFRESH_SPORTS } from './sport';
import { importSeason } from '../support/season';

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const data = await importSeason();
  const aliases = await import('../../src/store/redirects/games');
  const urls = await import('../../src/domain/games/game-urls');
  const { duplicates } = (await import('../../src/domain/corrections/ledger')).LEDGER_VIEW;
  const { proxy } = await import('../../proxy');
  const { default: config } = await import('../../next.config');
  const games = data.getGames();
  const pages = new Set(games.map((g) => g.slug!));
  const rules = new Map((await config.redirects!()).map((r) => [r.source, r]));
  /** One answer of the servers for `/game/<path>`: the path it redirects to, or undefined when nothing does. */
  const hop = async (path: string): Promise<string | undefined> => {
    const rule = rules.get(`/game/${path}`);
    if (rule) {
      expect(rule.permanent, `next.config.ts ${rule.source}`).toBe(true);
      return rule.destination.slice('/game/'.length);
    }
    const res = await proxy(new NextRequest(`https://example.test/game/${path}`));
    const location = res.headers.get('location');
    if (location === null) return undefined;
    expect(res.status, `proxy.ts /game/${path}`).toBe(308);
    return new URL(location).pathname.slice('/game/'.length);
  };
  const follow = async (path: string): Promise<{ end: string | undefined; hops: number }> => {
    for (let hops = 0, at = path; hops <= 3; hops++) {
      if (pages.has(at.replace(/\/opengraph-image$/, '')) && hops > 0) return { end: at, hops };
      const next = await hop(at);
      if (next === undefined) return { end: undefined, hops };
      at = next;
    }
    return { end: undefined, hops: 4 };
  };
  return { data, aliases, urls, duplicates, games, pages, rules, hop, follow, proxy };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(REFRESH_SPORTS)('%s: every old game URL leads to its game', (sport) => {
  it('each game has one slug, each id and alias ends at it, and nothing shadows a page', async () => {
    const m = await load(sport);
    expect(m.games.length, 'src/store/season/games.ts getGames').toBeGreaterThan(0);
    expect(m.games.filter((g) => !g.slug).map((g) => g.contestId), 'src/store/season/snapshot.ts: games with no slug').toEqual([]);
    expect(m.pages.size, 'src/store/season/snapshot.ts: slugs are unique').toBe(m.games.length);

    // No redirect source is a page: a rule (or the proxy) answers before a page is looked for.
    const shadowed = [...m.rules.keys()].filter((source) => m.pages.has(source.slice('/game/'.length)));
    expect(shadowed, 'next.config.ts redirects a live page').toEqual([]);
    expect(m.games.filter((g) => m.urls.isLegacyGameParam(g.slug!)).map((g) => g.slug), 'a slug proxy.ts would take').toEqual([]);
    expect(m.rules.size, 'next.config.ts: under the 1,024 redirects Vercel allows').toBeLessThan(1024);

    const wrong: string[] = [];
    let twoHops = 0;
    for (const game of m.games) {
      // Its aliases; and for a schedule-only game (not stored, so nothing can list an alias for it) its id as a
      // URL segment, which proxy.ts sends to the same segment without the prefix: the game's slug, unless a
      // stored game had that slug first (src/domain/results/fixture-games.ts), in which case it never was at that URL.
      const official = game.contestId === `official:${game.slug}` ? [gameIdToParam(game.contestId)] : [];
      for (const segment of new Set([...official, ...(game.aliases ?? [])])) {
        if (segment === game.slug) continue;
        for (const suffix of ['', '/opengraph-image']) {
          const { end, hops } = await m.follow(`${segment}${suffix}`);
          if (end !== `${game.slug}${suffix}`) wrong.push(`/game/${segment}${suffix} → ${end} (expected ${game.slug}${suffix})`);
          if (hops > 2) wrong.push(`/game/${segment}${suffix} takes ${hops} redirects`);
          if (hops === 2 && suffix === '') twoHops++;
        }
      }
    }
    expect(wrong.slice(0, 8), `${wrong.length} old URLs do not arrive`).toEqual([]);
    // Two redirects only for an `official-` id of a game whose slug says `vs` (src/store/redirects/games.ts
    // legacyGameTarget), and for the id of a stored row the load drops as a second one of a game (proxy.ts reads the file
    // as stored, so it answers with the slug that row had).
    const official = m.games.filter((g) => g.contestId.startsWith('official:') && g.site === 'neutral').length;
    const seconds = Object.keys(m.duplicates).filter((id) => m.aliases.storedGameAliases().has(gameIdToParam(id))).length;
    expect(twoHops, 'old URLs that take two redirects').toBeLessThanOrEqual(official + seconds);
  }, 120_000);

  it('proxy.ts leaves everything else alone', async () => {
    const m = await load(sport);
    const passes = async (path: string) => (await m.proxy(new NextRequest(`https://example.test${path}`))).headers.get('location') === null;
    const game = m.games.find((g) => (g.aliases ?? []).some((a) => m.urls.isLegacyGameParam(a)));
    // A snapshot none of whose games was published before slugs has no old id URL to try.
    if (!game) return;
    const alias = game.aliases!.find((a) => m.urls.isLegacyGameParam(a))!;
    // An id that never was a game here, a slug (the matcher never sends one, but the function must not care),
    // and anything deeper than the page and its card.
    for (const path of [
      '/game/00000000-0000-4000-8000-000000000000',
      '/game/sblive-0',
      '/game/cifsds-nobody-at-nowhere',
      `/game/${game.slug}`,
      `/game/${alias}/opengraph-image/extra`,
      `/game/${alias}/twitter-image`,
      '/game',
    ]) {
      expect(await passes(path), path).toBe(true);
    }
    // The query string survives, and a GUID is found in either case.
    const res = await m.proxy(new NextRequest(`https://example.test/game/${alias}?utm_source=share&x=1`));
    expect(res.status).toBe(308);
    expect(new URL(res.headers.get('location')!).pathname + new URL(res.headers.get('location')!).search).toBe(`/game/${game.slug}?utm_source=share&x=1`);
    const guid = m.games.find((g) => (g.aliases ?? []).includes(g.contestId) && /^[0-9a-f-]{36}$/.test(g.contestId));
    if (guid) expect(m.aliases.legacyGameTarget(guid.contestId.toUpperCase()), 'src/store/redirects/games.ts: an upper-case GUID').toBe(guid.slug);
  }, 120_000);
});
