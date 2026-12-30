/**
 * Every route of a vinext build is prerendered, so the server answers from the build and renders nothing on demand: the
 * same exact page sets as assert-prerender.ts (lib/prerender/), and the prerendered sitemap lists exactly those pages.
 *
 *   pnpm build:vinext && pnpm assert:vinext                    # Node target
 *   pnpm build:cloudflare && pnpm assert:vinext --cloudflare   # Workers target
 *
 * Both targets record each route in dist/server/vinext-prerender.json and write its files under
 * dist/server/prerendered-routes. A route skipped, errored or with a revalidate lifetime would render on demand.
 *
 * `--cloudflare` also checks what the Worker ships, as a Worker has no filesystem to seed a cache from: every
 * prerendered file is packaged in Workers Static Assets and listed, and nothing else is there. Prints each problem as a
 * `FAIL …` line and exits 1, or prints `assert-vinext-prerender: ok`.
 */

import fs from 'node:fs';
import path from 'node:path';

import { getSnapshot } from '../../src/store/season/snapshot';
import { SEEDS_BY_SPORT } from '../../src/catalog/teams/all-sports-seeds';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { HAS_CLUB_LEAGUE, LISTS_PLAYERS } from '../../src/catalog/sports/features';
import { ncvaEvents } from '../../src/store/club-season/ncva';
import { LABEL_SHAPE } from '../../src/domain/club-season/bracket';
import { markedTeams, otherSportsTeamsIn } from '../bundler/fold-by-sport';
import { PLAIN_FILES } from '../bundler/plain-files';
import { strippedProblems } from '../bundler/worker-prerender-only';
import { imageRoutes, unrenderedImageProblems } from '../bundler/image-routes';
import { FIXED_PAGES, NOINDEX_PAGES, SKIPPED_ROUTES } from './lib/prerender/fixed-pages';
import { checkLeaguePages } from './lib/prerender/club-season-pages';
import { expectedFamilies } from './lib/prerender/expected-families';
import { makeFamilyChecker } from './lib/prerender/family-checker';
import { sample } from './lib/prerender/name-lists';

interface PrerenderRoute {
  route: string;
  /** The concrete URL when it differs from the route pattern. */
  path?: string;
  status: string;
  /** The stored HTTP status of a page render: 404 for a page whose prerender ended in notFound(). */
  responseStatus?: number;
  revalidate: number | false;
}
interface CacheEntry {
  kind: string;
  /** On a page's line: where its RSC payload starts in the one file of both (scripts/bundler/one-file-pages.ts). */
  dataAt?: number;
}

const cloudflare = process.argv.includes('--cloudflare');

const dir = 'dist/server/prerendered-routes';
const PRERENDER = 'dist/server/vinext-prerender.json';
/** public/'s folders of WebP tiles: the schools' logos (DESIGN §12.4) and the clubs' (§80), in every sport's build. */
const TILE_FOLDERS = ['mascots', 'club-logos'];
if (!fs.existsSync(PRERENDER)) {
  console.error(`assert-vinext-prerender: ${PRERENDER} does not exist; run \`pnpm build:vinext\` (or \`pnpm build:cloudflare\`) first`);
  process.exit(1);
}

const problems: string[] = [];
const fail = (msg: string) => problems.push(msg);

const { routes } = JSON.parse(fs.readFileSync(PRERENDER, 'utf8')) as { routes: PrerenderRoute[] };
const notRendered = routes.filter((r) => r.status !== 'rendered' && !SKIPPED_ROUTES.includes(r.route));
if (notRendered.length) fail('not rendered by the build: ' + notRendered.map((r) => `${r.route} (${r.status})`).join(', '));
const revalidating = routes.filter((r) => r.revalidate !== false && !SKIPPED_ROUTES.includes(r.route));
if (revalidating.length) fail('revalidates at runtime: ' + revalidating.map((r) => `${r.route} (${r.revalidate})`).join(', '));
const files = (fs.readdirSync(dir, { recursive: true }) as string[]).map((f) => f.split(path.sep).join('/'));
const fileSet = new Set(files);

// A raw contest id in a URL: a game is prerendered at its slug, never at `sblive:123` (src/domain/games/game-slug.ts).
const colon = files.filter((f) => f.includes(':'));
if (colon.length) fail(`prerendered paths contain ':' (raw contest id in a URL): ${colon.slice(0, 5).join(', ')}`);

const metadata = ['icon', 'apple-icon', 'icon-192', 'icon-512', 'opengraph-image', 'standings/opengraph-image',
  'manifest.webmanifest', 'sitemap.xml', 'robots.txt'];
const missing = [
  ...FIXED_PAGES.map((p) => `${p}.html`).filter((f) => !fileSet.has(f)),
  ...metadata.map((m) => `${m}.route`).filter((f) => !fileSet.has(f)),
];
if (missing.length) fail('not prerendered: ' + missing.join(', '));
// Every image the app draws was drawn here: the Worker serves them from the static cache and cannot draw one
// (scripts/bundler/worker-prerender-only.ts).
const images = imageRoutes('app');
for (const p of unrenderedImageProblems(images, routes, SKIPPED_ROUTES)) fail(p);
console.log(`image routes drawn by the prerender: ${images.length} (app/**/{opengraph-image,twitter-image,icon,apple-icon}, and the Route Handlers that draw one)`);

const expected = expectedFamilies(getSnapshot(), fail);
const { gameParams, redirectParams } = expected;
const { allFamilies, counts } = makeFamilyChecker(files, { cardSuffix: '/opengraph-image.route', fail });
allFamilies(expected);
// The NCVA league's pages hold their data (DESIGN §41.5): an empty loader fails here, not on the site.
const leagueChecked = checkLeaguePages(
  HAS_CLUB_LEAGUE ? ncvaEvents() : [],
  (page) => (fileSet.has(`${page}.html`) ? fs.readFileSync(path.join(dir, `${page}.html`), 'utf8') : null),
  fail,
);
if (HAS_CLUB_LEAGUE) console.log(`league pages holding their data: ${leagueChecked}`);
// Roster and Player stats on every team page, as scripts/checks/assert-prerender.ts holds the `next build` to (the
// sport builds other than field hockey are checked only here, on their Worker): or neither, in a build that lists no
// players.
const noSections: string[] = [];
for (const slug of expected.slugs) {
  if (!fileSet.has(`teams/${slug}.html`)) continue; // already reported by the teams family
  const html = fs.readFileSync(path.join(dir, `teams/${slug}.html`), 'utf8');
  for (const id of ['roster', 'player-stats']) {
    if (html.includes(`id="${id}"`) !== LISTS_PLAYERS) noSections.push(`${slug} (#${id})`);
  }
}
if (noSections.length) {
  fail(`teams/: ${noSections.length} team page section(s) ${LISTS_PLAYERS ? 'missing' : 'present in a build that lists no players'}: ${sample(noSections)}`);
}
console.log(`prerendered: ${routes.length} routes; ${counts.join('; ')} ` +
  `(game = ${gameParams.length} games; ${redirectParams.length} aliases redirected)`);

// The prerendered sitemap lists exactly the prerendered pages (every page but the 404 and the
// pages whose prerender ended in notFound()), one for one: a page left out of either is one a crawler
// never finds or one the server renders on request. vinext 1.4.9 stores a notFound() page with its
// 404 and serves it from the build (a page this sport's build does not have: src/catalog/sports/features.ts
// HAS_CLUB_CALENDAR, HAS_CLUB_HUB, HAS_RECRUITING); such a page is no sitemap entry.
const sitemapPaths = fileSet.has('sitemap.xml.route')
  ? [...fs.readFileSync(`${dir}/sitemap.xml.route`, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname)
  : [];
const redirectFiles = new Set(redirectParams.map((p) => `game/${p}.html`));
const notFoundFiles = new Set(
  routes.filter((r) => r.status === 'rendered' && r.responseStatus === 404).map((r) => (r.path ?? r.route).slice(1) + '.html'),
);
const pageFiles = new Set(files.filter((f) => f.endsWith('.html') && f !== '404.html' && !notFoundFiles.has(f)));
const sitemapFiles = sitemapPaths.map((p) => (p === '/' ? 'index' : p.slice(1)) + '.html');
const noindexFiles = [...NOINDEX_PAGES, ...expected.emptyFreshmanLeagueIds.map((id) => `freshman/${id}.html`)];
const unlisted = [...pageFiles].filter((f) => !sitemapFiles.includes(f) && !noindexFiles.includes(f));
const unrendered = sitemapFiles.filter((f) => !pageFiles.has(f));
console.log(`sitemap: ${sitemapPaths.length} URLs; prerendered pages: ${pageFiles.size}` +
  `${notFoundFiles.size ? ` (+ ${notFoundFiles.size} prerendered 404s)` : ''}`);
const listedNotFound = sitemapFiles.filter((f) => notFoundFiles.has(f));
if (listedNotFound.length) fail('in the sitemap but prerendered as a 404: ' + sample(listedNotFound));
if (unrendered.length) fail('in the sitemap but not prerendered: ' + sample(unrendered));
if (unlisted.length) fail('prerendered but not in the sitemap: ' + sample(unlisted));
const listedNoindex = sitemapFiles.filter((f) => noindexFiles.includes(f));
if (listedNoindex.length) fail('a noindex page is in the sitemap: ' + sample(listedNoindex));
for (const f of noindexFiles) {
  if (pageFiles.has(f) && !/<meta name="robots" content="noindex/.test(fs.readFileSync(path.join(dir, f), 'utf8'))) fail(`${f} is not marked noindex`);
}
if (new Set(sitemapFiles).size !== sitemapFiles.length) fail('the sitemap lists a URL twice');
const listedRedirects = sitemapFiles.filter((f) => redirectFiles.has(f));
if (listedRedirects.length) fail('redirected aliases listed in the sitemap: ' + sample(listedRedirects));

if (cloudflare) checkCloudflare();

if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log('assert-vinext-prerender: ok');

/** What the Worker ships (see the header): each check is independent and reports on its own. */
function checkCloudflare(): void {
  if (!fs.existsSync('.cloudflare/output')) {
    fail('.cloudflare/output does not exist; run `pnpm build:cloudflare` first');
    return;
  }
  // The Worker's Static Assets directory, wherever this build-output version puts it: the one
  // holding the static cache's index.
  const index = '_vinext/static-cache/index.json';
  const found = (fs.readdirSync('.cloudflare/output', { recursive: true }) as string[])
    .map((f) => f.split(path.sep).join('/')).filter((f) => f === index || f.endsWith(`/${index}`));
  if (found.length !== 1) {
    fail(`expected one ${index} under .cloudflare/output, found ${found.length}`);
    return;
  }
  const assets = path.join('.cloudflare/output', found[0].slice(0, -index.length));
  const indexed = JSON.parse(fs.readFileSync(path.join(assets, index), 'utf8')) as Record<string, CacheEntry>;
  const listed = Object.values(indexed);
  const kinds = ['html', 'rsc', 'route'];
  const packaged = Object.fromEntries(kinds.map((k) => [k, listed.filter((e) => e.kind === k || (k === 'rsc' && e.dataAt !== undefined)).length]));
  const staged = Object.fromEntries(kinds.map((k) => [k, files.filter((f) => f.endsWith(`.${k}`)).length]));
  console.log(`static cache: ${listed.length} entries (${kinds.map((k) => `${k} ${packaged[k]}`).join(', ')}); ` +
    `staged: ${kinds.map((k) => `${k} ${staged[k]}`).join(', ')}`);
  const short = kinds.filter((k) => packaged[k] !== staged[k]);
  if (short.length) fail('static cache does not match the prerender: ' + short.map((k) => `${k} ${packaged[k]} of ${staged[k]}`).join(', '));
  // Each index entry is the file <key>.<kind> beside index.json (static-assets-adapter.build.js), or a page's <key>.page.
  const cacheDir = path.join(assets, path.dirname(index));
  const listedFiles = new Set(Object.entries(indexed).map(([key, entry]) => `${key}.${entry.dataAt === undefined ? entry.kind : 'page'}`));
  const absent = [...listedFiles].filter((f) => !fs.existsSync(path.join(cacheDir, f)));
  if (absent.length) fail(`${absent.length} files listed in ${index} are missing: ${absent.slice(0, 5).join(', ')}`);
  const strays = fs.readdirSync(cacheDir).filter((f) => f !== 'index.json' && !listedFiles.has(f));
  if (strays.length) fail(`${strays.length} files in ${path.dirname(index)} are not in its index: ${strays.slice(0, 5).join(', ')}`);
  // _headers is a list of rules: an unindented URL pattern, then its indented `Name: value` lines.
  const headersPath = path.join(assets, '_headers');
  if (!fs.existsSync(headersPath)) {
    fail(`${headersPath} is missing`);
  } else {
    const rules = new Map<string, Record<string, string>>();
    let rule: string | undefined;
    for (const line of fs.readFileSync(headersPath, 'utf8').split('\n')) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      if (!/^\s/.test(line)) rules.set((rule = line.trim()), rules.get(line.trim()) ?? {});
      else if (rule && line.includes(':')) rules.get(rule)![line.slice(0, line.indexOf(':')).trim().toLowerCase()] = line.slice(line.indexOf(':') + 1).trim();
    }
    if (rules.get('/_next/static/*')?.['cache-control'] !== 'public, max-age=31536000, immutable') {
      fail(`${headersPath} has no 'public, max-age=31536000, immutable' Cache-Control rule for /_next/static/*`);
    }
  }
  const compressed = (fs.readdirSync(assets, { recursive: true }) as string[]).filter((f) => /\.(br|gz|zst)$/.test(f));
  if (compressed.length) fail(`precompressed copies would ship as assets: ${compressed.slice(0, 5).map((f) => path.join(assets, f)).join(', ')}`);
  // Top-level names .assetsignore keeps out of the upload (gitignore syntax; vinext writes bare
  // names, and the file itself is never uploaded).
  const ignorePath = path.join(assets, '.assetsignore');
  const ignored = new Set(['.assetsignore', ...(fs.existsSync(ignorePath) ? fs.readFileSync(ignorePath, 'utf8').split(/\r?\n/) : [])
    .map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.replace(/^\/|\/$/g, ''))]);
  const shipped = fs.readdirSync(assets).filter((f) => !ignored.has(f) && !['_headers', '_next', '_vinext', 'maps', ...TILE_FOLDERS, ...PLAIN_FILES.map((p) => p.split('/')[1])].includes(f));
  if (shipped.length) fail(`would be served publicly from the top level of ${assets}: ${shipped.join(', ')}`);
  // The routes served as files of their own (scripts/bundler/plain-files.ts), at the top level or in a folder there: each
  // its prerendered body, and nothing beside.
  const plain = [...new Set(PLAIN_FILES.map((p) => p.split('/')[1]!))].flatMap((top) => {
    const at = path.join(assets, top);
    if (!fs.existsSync(at)) return [];
    if (fs.statSync(at).isFile()) return [`/${top}`];
    return fs.readdirSync(at, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `/${path.relative(assets, path.join(f.parentPath, f.name))}`);
  });
  if ([...plain].sort().join() !== [...PLAIN_FILES].sort().join()) fail(`plain files in ${assets}: ${plain.join(', ') || 'none'}, expected ${PLAIN_FILES.join(', ')}`);
  for (const file of PLAIN_FILES) {
    if (plain.includes(file) && !fs.readFileSync(path.join(assets, file)).equals(fs.readFileSync(path.join(dir, `${file}.route`)))) fail(`${file} is not the body the build prerendered`);
  }
  // Each is its folder in public/ copied as is: the same .webp tiles, no subfolder, nothing extra.
  for (const folder of TILE_FOLDERS) {
    const out = path.join(assets, folder);
    const tiles = (fs.readdirSync(path.join('public', folder)) as string[]).filter((f) => f.endsWith('.webp')).sort();
    const shippedTiles = fs.existsSync(out) ? (fs.readdirSync(out) as string[]).sort() : [];
    const extra = shippedTiles.filter((f) => !tiles.includes(f));
    const missing = tiles.filter((f) => !shippedTiles.includes(f));
    if (extra.length) fail(`${out} holds files that are not tiles in public/${folder}: ${extra.slice(0, 5).join(', ')}`);
    if (missing.length) fail(`${missing.length} tiles are missing from ${out}: ${missing.slice(0, 5).join(', ')}`);
  }
  console.log(`assets: top level ${fs.readdirSync(assets).filter((f) => !ignored.has(f)).join(', ')}; kept out by .assetsignore: ${[...ignored].join(', ')}`);
  if (HAS_CLUB_LEAGUE) checkWorkerHoldsNoEventFile();
  checkWorkerHoldsNoImageRenderer();
  checkWorkerHoldsOwnRegistryOnly();
}

/**
 * next/og is prerender-only (scripts/bundler/worker-prerender-only.ts): every image is a `.route` body above, listed in
 * the static cache and present, and the Worker ships a stub in place of the renderer and none of its WebAssembly.
 */
function checkWorkerHoldsNoImageRenderer(): void {
  const bundle = '.cloudflare/output/v0/workers/default/bundle';
  if (!fs.existsSync(bundle)) {
    fail(`${bundle} does not exist; run \`pnpm build:cloudflare\` first`);
    return;
  }
  const problems = strippedProblems(bundle, path.join(path.dirname(bundle), 'worker.config.json'));
  for (const p of problems) fail(`worker bundle: ${p}`);
  if (!problems.length) console.log('worker bundle: next/og is the prerender-only stub, and no .wasm module ships');
}

/**
 * Each sport's Worker carries its own sport's registry and league configs, not the other four sports'
 * (scripts/bundler/fold-by-sport.ts): no other sport's team is named in the bundle, as far as its si.com slug tells
 * (volleyball's and the VAL's teams have none of their own; the size budgets, scripts/checks/assert-budgets.ts, are the
 * other guard).
 */
function checkWorkerHoldsOwnRegistryOnly(): void {
  const bundle = '.cloudflare/output/v0/workers/default/bundle';
  if (!fs.existsSync(bundle)) return; // reported by checkWorkerHoldsNoImageRenderer
  const text = (fs.readdirSync(bundle, { recursive: true }) as string[])
    .filter((rel) => rel.endsWith('.js'))
    .map((rel) => fs.readFileSync(path.join(bundle, rel), 'utf8'))
    .join('\n');
  const found = otherSportsTeamsIn(text, SPORT_ID, SEEDS_BY_SPORT);
  if (found.length) fail(`the Worker bundle holds ${found.length} other sports' registry teams: ${sample(found)}`);
  else console.log(`worker bundle: none of the ${markedTeams(SPORT_ID, SEEDS_BY_SPORT).size} other sports' registry teams with an si.com slug of their own`);
}

/**
 * The NCVA event files stay out of the Worker (src/store/club-season/ncva.ts; DESIGN §41.5): its pages are prerendered
 * from them and the Worker serves those pages, so no byte of a file may be in its code. Every match label, the read's
 * time and the source address of every file are looked for in every file of the Worker bundle; a static or dynamic
 * import of a file would put all of them there.
 */
function checkWorkerHoldsNoEventFile(): void {
  const bundle = '.cloudflare/output/v0/workers/default/bundle';
  if (!fs.existsSync(bundle)) {
    fail(`${bundle} does not exist; run \`pnpm build:cloudflare\` first`);
    return;
  }
  const entries = ncvaEvents();
  const strings = entries.flatMap(({ file }) => [file.fetchedAt, file.source]);
  // A label is read off the text by its shape (LABEL_SHAPE: '16R1G1P1M1', '13R1G3X1M1', '1817R4G1BA') and looked up,
  // one pass per file. A run of capitals or digits after a label could lengthen the match, so each of its prefixes is
  // looked up too. Only the labels the shape can find are counted as searched.
  const all = new Set(entries.flatMap(({ file }) => [...file.matches.map((m) => m.label), ...file.pools.map((p) => p.label)]));
  const whole = new RegExp(`^${LABEL_SHAPE.source}$`);
  const labels = new Set([...all].filter((l) => whole.test(l)));
  if (labels.size !== all.size) fail(`${all.size - labels.size} NCVA labels do not have the shape the Worker scan reads (src/domain/club-season/bracket.ts LABEL_SHAPE)`);
  const found: string[] = [];
  let files = 0;
  for (const rel of fs.readdirSync(bundle, { recursive: true }) as string[]) {
    const p = path.join(bundle, rel);
    if (!fs.statSync(p).isFile()) continue;
    files += 1;
    const text = fs.readFileSync(p, 'latin1');
    for (const str of strings) if (text.includes(str)) found.push(`${str} in ${rel}`);
    for (const [run] of text.matchAll(LABEL_SHAPE)) {
      for (let n = run.length; n >= 6; n--) if (labels.has(run.slice(0, n))) found.push(`${run.slice(0, n)} in ${rel}`);
    }
  }
  if (found.length) fail(`the Worker bundle holds NCVA event file content: ${sample(found)}`);
  console.log(`worker bundle: ${files} files, none holding the read time, the source address or any of the ${labels.size} match and pool labels of the NCVA event files`);
}
