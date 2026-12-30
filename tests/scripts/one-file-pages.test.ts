/**
 * scripts/bundler/one-file-pages.ts and its reader in the Worker: a page is one file where vinext packs two, and what the
 * Worker gets for every key is what vinext's own packing and reader give.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { staticAssetsAdapter } from '@vinext/cloudflare/cache/static-assets-adapter';
import createStockAdapter from '@vinext/cloudflare/cache/static-assets-adapter.runtime';
import { appIsrCacheKey } from 'vinext/internal/server/isr-cache';
import { describe, expect, it } from 'vitest';

import { withOneFilePages } from '../../scripts/bundler/one-file-pages';
import createOneFilePages from '../../scripts/bundler/one-file-pages-worker';
import { put, scratchDir } from '../support/shell';

const LONG = `/tournaments/${'a-long-name-'.repeat(20)}`;
const FILES: Record<string, string> = {
  'index.html': '<p>Home</p>',
  'index.rsc': '0:["home"]',
  // More bytes than characters, on both sides of the cut.
  'teams/a.html': '<p>José’s team — “A”</p>',
  'teams/a.rsc': '0:["José’s team — “A”"]',
  [`${LONG.slice(1)}.html`]: '<p>Long</p>',
  [`${LONG.slice(1)}.rsc`]: '0:["long"]',
  'old.html': '',
  'old.rsc': '0:["moved"]',
  '404.html': '<p>Not found</p>',
  'icon.route': 'PNG',
};
const page = (at: string, more: object = {}) => ({ route: at, status: 'rendered', revalidate: false, router: 'app', ...more });
const ROUTES = [
  page('/'),
  page('/teams/:slug', { path: '/teams/a', headers: { 'x-a': '1' } }),
  page('/tournaments/:series', { path: LONG }),
  page('/old', { responseStatus: 308, headers: { location: '/new', 'x-b': '2' } }),
  page('/404', { responseStatus: 404 }),
  { route: '/icon', status: 'rendered', revalidate: false, router: 'metadata', headers: { 'content-type': 'image/png' } },
];

/** A prerender of these files, packed by an adapter: the folder of its assets. */
async function packedBy(adapter: Pick<ReturnType<typeof staticAssetsAdapter>, 'output'>, files = FILES): Promise<string> {
  const root = scratchDir();
  put(root, 'dist/server/vinext-prerender.json', JSON.stringify({ buildId: 'b1', trailingSlash: false, routes: ROUTES }));
  for (const [file, text] of Object.entries(files)) put(root, `dist/server/prerendered-routes/${file}`, text);
  const clientOutDir = path.join(root, 'client');
  await adapter.output.finalizePrerenderOutput({ root, clientOutDir });
  return clientOutDir;
}
const cacheOf = (assets: string) => path.join(assets, '_vinext/static-cache');

/** The Static Assets binding over a folder. */
const binding = (assets: string, asked: string[] = []) => ({
  fetch: async (url: string) => {
    const { pathname } = new URL(url);
    asked.push(pathname);
    try {
      return new Response(new Uint8Array(readFileSync(path.join(assets, pathname))));
    } catch {
      return new Response(null, { status: 404 });
    }
  },
});

/** What a reader has for a key, its bytes as text and without the time, which is the file's own. */
async function got(adapter: ReturnType<typeof createStockAdapter>, key: string) {
  const entry = await adapter.get(key);
  if (!entry) return null;
  const { lastModified, ...rest } = entry as { lastModified: number; value: Record<string, unknown> };
  expect(lastModified).toBeGreaterThan(0);
  const text = (value: unknown) => (value instanceof ArrayBuffer ? new TextDecoder().decode(value) : value);
  return { ...rest, value: Object.fromEntries(Object.entries(rest.value).map(([name, value]) => [name, text(value)])) };
}

describe('one file a page', () => {
  it('answers every key as vinext’s own packing does, from fewer files', async () => {
    const [theirs, ours] = [await packedBy(staticAssetsAdapter()), await packedBy(withOneFilePages(staticAssetsAdapter()))];
    const [stock, one] = [createStockAdapter({ env: { ASSETS: binding(theirs) } }), createOneFilePages({ env: { ASSETS: binding(ours) } })];
    let found = 0;
    for (const at of ['/', '/teams/a', LONG, '/old', '/404', '/icon', '/none']) {
      for (const kind of ['html', 'rsc', 'route', 'rsc:slots:abc']) {
        const key = appIsrCacheKey(at, kind, 'b1');
        const expected = await got(stock, key);
        expect(await got(one, key), key).toEqual(expected);
        if (expected) found += 1;
      }
    }
    // Four pages twice, the 404's HTML and the icon.
    expect(found).toBe(10);
    const kinds = (assets: string) => readdirSync(cacheOf(assets)).map((file) => path.extname(file)).sort();
    expect(kinds(theirs)).toEqual(['.html', '.html', '.html', '.html', '.html', '.json', '.route', '.rsc', '.rsc', '.rsc', '.rsc']);
    expect(kinds(ours)).toEqual(['.html', '.json', '.page', '.page', '.page', '.page', '.route']);
  });

  it('reads the index once and one file for each page asked for', async () => {
    const assets = await packedBy(withOneFilePages(staticAssetsAdapter()));
    const asked: string[] = [];
    const one = createOneFilePages({ env: { ASSETS: binding(assets, asked) } });
    for (const kind of ['html', 'rsc']) await one.get(appIsrCacheKey('/teams/a', kind, 'b1'));
    expect(asked.map((file) => path.extname(file))).toEqual(['.json', '.page', '.page']);
  });

  it('stops a build with half a page, or none', async () => {
    const without = (...gone: string[]) => Object.fromEntries(Object.entries(FILES).filter(([file]) => !gone.includes(file)));
    const build = (files: Record<string, string>) => packedBy(withOneFilePages(staticAssetsAdapter()), files);
    await expect(build(without('teams/a.rsc'))).rejects.toThrow('/teams/a has no data');
    await expect(build(without('teams/a.html'))).rejects.toThrow('/teams/a has no HTML');
    await expect(build({ 'icon.route': 'PNG' })).rejects.toThrow('no page in the static cache');
  });

  it('is the adapter the build runs in, and the Worker', () => {
    const { adapter } = withOneFilePages(staticAssetsAdapter());
    expect(path.basename(adapter)).toBe('one-file-pages-worker.ts');
    expect(() => createOneFilePages({ env: {} })).toThrow('ASSETS');
  });
});
