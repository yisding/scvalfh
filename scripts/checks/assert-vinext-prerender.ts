/**
 * The vinext counterpart of CI's "Assert every route is static" (the `next build` check): every
 * route of a vinext build was prerendered, so the server answers from the build and never renders
 * a page, metadata route or Route Handler on demand. Collects every problem and prints each as a
 * `FAIL …` line before exiting 1, as scripts/checks/assert-prerender.ts does; prints
 * `assert-vinext-prerender: ok` otherwise.
 *
 * Run it from the repo root after a build:
 *
 *   pnpm build:vinext && pnpm assert:vinext                    # Node target
 *   pnpm build:cloudflare && pnpm assert:vinext --cloudflare   # Workers target
 *
 * Both targets record each route in dist/server/vinext-prerender.json and write the pages (.html,
 * .rsc) and the metadata routes and Route Handlers (.route) under dist/server/prerendered-routes:
 * `vinext start` seeds its cache from there, and the Workers build stages its prerender there
 * before packaging it. A skipped or errored route, or one with a revalidate lifetime, would be
 * rendered on demand by the server instead.
 *
 * The page families are EXACT, derived from the build's input, never from its output (the built
 * sitemap would make the check circular), by scripts/checks/lib/prerender-expectations.ts, which
 * scripts/checks/assert-prerender.ts uses too: the snapshot as src/store/season/snapshot.ts loads it (data/field-hockey/snapshot.json or
 * SCVAL_SNAPSHOT), cross-checked against src/catalog/leagues/leagues.ts and the team registry, gives
 * `standings/<id>` and `schedule/<id>` for each league, `playoffs/<id>` for each league
 * tournament, `game/<slug>` for every game (`Game.slug`, src/domain/games/game-slug.ts; an alias is no page,
 * next.config.ts and proxy.ts redirect it), `scores/<date>` for every distinct game
 * date and `teams/<slug>` for the registry's teams; data/field-hockey/clubs.json (DESIGN §17, SPEC §1.1j2,
 * through src/store/clubs/clubs.ts) gives `clubs/<slug>` for exactly its slugs, with no OG card (they take the
 * root one); `clubs` and `commits` (DESIGN §21) are fixed pages with the root card.
 * Every team page has its Roster and Player stats sections (`id="roster"`, `id="player-stats"`), or neither in a
 * build that lists no players, as scripts/checks/assert-prerender.ts checks the `next build`. No prerendered path may
 * contain ':'. Every family with an image has
 * OG/page parity BY NAME (`game/X.html` ⇔ `game/X/opengraph-image.route`, and the same for
 * standings, schedule, playoffs, teams, scores), never by count. The prerendered sitemap must list
 * exactly the prerendered pages, and never a redirected alias (SPEC §8.1, §12.3); the clubs pages are in it, so that check covers them too.
 *
 * `--cloudflare` also checks what the Worker actually ships, because a Worker has no filesystem to
 * seed a cache from: staticAssetsAdapter() (vite.config.ts) copies each prerendered file into the
 * Workers Static Assets output under /_vinext/static-cache/ and lists it in index.json, and the
 * Worker reads only what is listed. So every staged file must be listed, kind for kind (a Route
 * Handler body left out was rendered per request, see patches/@vinext__cloudflare@1.3.4.patch),
 * and every listed file must be there beside index.json, and nothing unlisted (a listed file that
 * is missing is a payload the Worker renders on request); `_headers` must hold a /_next/static/*
 * rule giving it the immutable Cache-Control (no Node server sets it on Workers); no .br/.gz/.zst
 * copy may ship, since precompress is the Node target's option and those files would be public
 * assets with no Content-Type; and nothing else may sit at the top level of the upload, where
 * Static Assets serves it before the Worker runs: only `_headers`, `_next/`, `_vinext/` and
 * `mascots/` (Vite's copy of public/mascots/, the self-hosted mascot tiles, DESIGN §12.4: exactly
 * the repo's .webp files and nothing else), plus what `.assetsignore` keeps out (vinext lists
 * `.vite` and its client-entry manifest there). And the Worker bundle ships next/og as the
 * prerender-only stub, with none of its WebAssembly (scripts/bundler/worker-prerender-only.ts): the
 * listing above is what lets it, since every image the Worker answers is a listed `.route` body.
 */

import fs from 'node:fs';
import path from 'node:path';

import { getSnapshot } from '../../src/store/season/snapshot';
import { SEEDS_BY_SPORT } from '../../src/catalog/teams/all-sports-seeds';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { HAS_CLUB_LEAGUE, LISTS_PLAYERS } from '../../src/catalog/sports/features';
import { ncvaEvents } from '../../src/store/club-season/ncva';
import { LABEL_SHAPE } from '../../src/domain/club-season/club-season';
import { markedTeams, otherSportsTeamsIn } from '../bundler/fold-by-sport';
import { imageRoutes, strippedProblems, unrenderedImageProblems } from '../bundler/worker-prerender-only';
import { FIXED_PAGES, NOINDEX_PAGES, checkLeaguePages, expectedFamilies, makeFamilyChecker, sample, SKIPPED_ROUTES } from './lib/prerender-expectations';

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
}

const cloudflare = process.argv.includes('--cloudflare');

const dir = 'dist/server/prerendered-routes';
const PRERENDER = 'dist/server/vinext-prerender.json';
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
// Roster and Player stats on every team page, as scripts/checks/assert-prerender.ts holds the `next build` to (the sport
// builds other than field hockey are checked only here, on their Worker): or neither, in a build that lists no players.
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
// never finds or one the server renders on request. vinext 1.4.5 stores a notFound() page with its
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
const unlisted = [...pageFiles].filter((f) => !sitemapFiles.includes(f) && !NOINDEX_PAGES.includes(f));
const unrendered = sitemapFiles.filter((f) => !pageFiles.has(f));
console.log(`sitemap: ${sitemapPaths.length} URLs; prerendered pages: ${pageFiles.size}` +
  `${notFoundFiles.size ? ` (+ ${notFoundFiles.size} prerendered 404s)` : ''}`);
const listedNotFound = sitemapFiles.filter((f) => notFoundFiles.has(f));
if (listedNotFound.length) fail('in the sitemap but prerendered as a 404: ' + sample(listedNotFound));
if (unrendered.length) fail('in the sitemap but not prerendered: ' + sample(unrendered));
if (unlisted.length) fail('prerendered but not in the sitemap: ' + sample(unlisted));
const listedNoindex = sitemapFiles.filter((f) => NOINDEX_PAGES.includes(f));
if (listedNoindex.length) fail('a noindex page is in the sitemap: ' + sample(listedNoindex));
for (const f of NOINDEX_PAGES) {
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
  const packaged = Object.fromEntries(kinds.map((k) => [k, listed.filter((e) => e.kind === k).length]));
  const staged = Object.fromEntries(kinds.map((k) => [k, files.filter((f) => f.endsWith(`.${k}`)).length]));
  console.log(`static cache: ${listed.length} entries (${kinds.map((k) => `${k} ${packaged[k]}`).join(', ')}); ` +
    `staged: ${kinds.map((k) => `${k} ${staged[k]}`).join(', ')}`);
  const short = kinds.filter((k) => packaged[k] !== staged[k]);
  if (short.length) fail('static cache does not match the prerender: ' + short.map((k) => `${k} ${packaged[k]} of ${staged[k]}`).join(', '));
  // Each index entry is the file <key>.<kind> beside index.json (static-assets-adapter.build.js).
  const cacheDir = path.join(assets, path.dirname(index));
  const listedFiles = new Set(Object.entries(indexed).map(([key, entry]) => `${key}.${entry.kind}`));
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
  const shipped = fs.readdirSync(assets).filter((f) => !ignored.has(f) && !['_headers', '_next', '_vinext', 'mascots'].includes(f));
  if (shipped.length) fail(`would be served publicly from the top level of ${assets}: ${shipped.join(', ')}`);
  // mascots/ is public/mascots/ copied as is: the same .webp tiles, no subfolder, nothing extra.
  const mascotsOut = path.join(assets, 'mascots');
  const mascotsSrc = (fs.readdirSync('public/mascots') as string[]).filter((f) => f.endsWith('.webp')).sort();
  const mascotsShipped = fs.existsSync(mascotsOut) ? (fs.readdirSync(mascotsOut) as string[]).sort() : [];
  const mascotsExtra = mascotsShipped.filter((f) => !mascotsSrc.includes(f));
  const mascotsMissing = mascotsSrc.filter((f) => !mascotsShipped.includes(f));
  if (mascotsExtra.length) fail(`${mascotsOut} holds files that are not mascot tiles in public/mascots: ${mascotsExtra.slice(0, 5).join(', ')}`);
  if (mascotsMissing.length) fail(`${mascotsMissing.length} mascot tiles are missing from ${mascotsOut}: ${mascotsMissing.slice(0, 5).join(', ')}`);
  console.log(`assets: top level ${fs.readdirSync(assets).filter((f) => !ignored.has(f)).join(', ')}; kept out by .assetsignore: ${[...ignored].join(', ')}`);
  if (HAS_CLUB_LEAGUE) checkWorkerHoldsNoEventFile();
  checkWorkerHoldsNoImageRenderer();
  checkWorkerHoldsOwnRegistryOnly();
}

/**
 * next/og is prerender-only (scripts/bundler/worker-prerender-only.ts): every image is a `.route` body above, listed in the
 * static cache and present, and the Worker ships a stub in place of the renderer and none of its WebAssembly.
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
 * (volleyball's and the VAL's teams have none of their own; the size budgets, scripts/checks/assert-budgets.ts, are the other
 * guard).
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
 * The NCVA event files stay out of the Worker (src/store/club-season/ncva.ts; DESIGN §41.5): its pages are prerendered from them and
 * the Worker serves those pages, so no byte of a file may be in its code. Every match label, the read's time and the
 * source address of every file are looked for in every file of the Worker bundle; a static or dynamic import of a file
 * would put all of them there.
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
  if (labels.size !== all.size) fail(`${all.size - labels.size} NCVA labels do not have the shape the Worker scan reads (src/domain/club-season/club-season.ts LABEL_SHAPE)`);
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
