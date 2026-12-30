/**
 * scripts/bundler/kept-pages.ts: which pages a build of field hockey may take from an earlier one, and that it takes them
 * whole, from a build it shares everything but results with, and from no other.
 */
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildId, RESULTS } from '../../scripts/bundler/build-id';
import { keptPagesKey, NO_RESULTS, resultsOf, showsResults, withKeptPages } from '../../scripts/bundler/kept-pages';
import { main as nameThePages } from '../../scripts/deploy/kept-pages-key';
import { FESTIVAL_EVENTS, nitqSiteEvent } from '../../src/domain/tournaments/live-events';
import { nitqSites } from '../../src/store/tournaments/live-event-files';
import { REPO } from '../support/helpers';
import { bannedChain, modulesUnder, repoPath, resolveFile, runtimeImports, specifierBase, SRC_ROOTS, type Target } from '../support/import-graph';
import { commitAll, gitInit, put, scratchDir, textOf } from '../support/shell';

const isResults = (file: string) => RESULTS.some(([pattern]) => pattern.test(file));

/** Stops at a module that imports a results file of field hockey's. */
function toResults(spec: string, from: string): Target {
  const base = specifierBase(spec, from, REPO);
  if (base === null) return { kind: 'external' };
  const file = repoPath(base, REPO);
  if (file.startsWith('data/field-hockey/') && isResults(file)) return { kind: 'banned', name: file };
  const found = resolveFile(base);
  return found ? { kind: 'file', file: found } : { kind: 'external' };
}
const pageFile = (folder: string) => path.join(REPO, 'app', folder, 'page.tsx');
const chain = (folder: string) => bannedChain(pageFile(folder), REPO, toResults);

describe('the pages with no results on them', () => {
  it.each(NO_RESULTS)('%s reaches none through its imports', (folder) => {
    expect(existsSync(pageFile(folder))).toBe(true);
    expect(chain(folder), 'take it out of NO_RESULTS, or the change out of its imports').toBeNull();
  });

  it('are found by a walk that does find the results where they are', () => {
    for (const folder of ['', 'clubs/[slug]', 'national-clubs/[club]', 'tournaments', 'tournaments/[series]/[edition]/schedule']) expect(chain(folder), folder).not.toBeNull();
  });

  it('are found by imports alone: no module reads a results file by its path', () => {
    const readers = modulesUnder(SRC_ROOTS).filter((f) => runtimeImports(readFileSync(f, 'utf8')).some((spec) => isResults(repoPath(specifierBase(spec, f, REPO) ?? '', REPO))));
    expect(readers.map((f) => repoPath(f, REPO)).filter((f) => !f.startsWith('src/ingest/'))).toEqual(expect.arrayContaining(['src/store/tournaments/live-event-files.ts']));
    const byPath = modulesUnder(SRC_ROOTS).filter((f) => /(?:readBuildJson|readFileSync|jsonNamesIn)\([^)]*(?:festival|shootingstar|winterescape|nitq)\b/.test(readFileSync(f, 'utf8')));
    expect(byPath.map((f) => repoPath(f, REPO)).filter((f) => !f.startsWith('src/ingest/'))).toEqual([]);
  });
});

describe('scripts/deploy/kept-pages-key.ts', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('hands the build the moment its name was made from, so a deploy over midnight files its pages under their own day', () => {
    const dir = scratchDir();
    const [output, env] = [path.join(dir, 'output'), path.join(dir, 'env')];
    vi.stubEnv('SITE_URL', 'https://ncfh.net');
    vi.stubEnv('GITHUB_OUTPUT', output);
    vi.stubEnv('GITHUB_ENV', env);
    vi.stubEnv('RUNNER_TEMP', '/runner');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    // A second before midnight, Pacific.
    const at = '2027-01-03T07:59:59.000Z';
    vi.useFakeTimers({ now: new Date(at), toFake: ['Date'] });
    expect(nameThePages()).toBe(0);
    // No ID, and an empty name, where something here is not committed: the build then draws every page and leaves none.
    const id = buildId(REPO, 'field-hockey', 'https://ncfh.net', at);
    expect(readFileSync(output, 'utf8')).toBe(`key=${id === null ? '' : keptPagesKey(REPO, id, at)}\n`);
    expect(textOf(env)).toBe(id === null ? null : `SCVAL_BUILD_AT=${at}\nSCVAL_PAGE_CACHE=/runner/pages\n`);
  });
});

describe('showsResults', () => {
  const edition = '/tournaments/:series/:edition';
  const changed = ['/tournaments/nitq-york/2027'];

  it('is false for a school’s pages and for the other editions’, and true for the edition that changed', () => {
    expect(showsResults('/game/:id', '/game/x', changed)).toBe(false);
    expect(showsResults('/teams/:slug', '/teams/x', changed)).toBe(false);
    expect(showsResults(edition, '/tournaments/festival/2026', changed)).toBe(false);
    expect(showsResults(`${edition}/teams/:team`, '/tournaments/festival/2026/teams/a', changed)).toBe(false);
    expect(showsResults(edition, '/tournaments/nitq-york/2027', changed)).toBe(true);
    expect(showsResults(`${edition}/:division`, '/tournaments/nitq-york/2027/u14', changed)).toBe(true);
    // An address that only begins the same.
    expect(showsResults(edition, '/tournaments/nitq-york/2027-fall', changed)).toBe(false);
  });

  it('is true for every other route, one it has never heard of among them', () => {
    for (const route of ['/', '/about', '/clubs/:slug', '/national-clubs/:club', '/tournaments', '/tournaments/:series', '/a-new-page', '/404']) expect(showsResults(route, route, []), route).toBe(true);
  });
});

describe('resultsOf', () => {
  it('has a hash for each edition with a results file, and for the qualifiers’ season, by the address of its pages', () => {
    const now = resultsOf(REPO);
    // The registry's `nitq` is the season, whose pages show every site's results.
    const events = [...Object.values(FESTIVAL_EVENTS), ...nitqSites().map((s) => nitqSiteEvent(s.site, s.file.tournament))];
    expect(Object.keys(now).sort()).toEqual(events.map((e) => e.base).sort());
    expect(new Set(Object.values(now)).size).toBe(events.length);
    // One hash for every results file the build ID leaves out.
    const files = readdirSync(path.join(REPO, 'data/field-hockey')).filter((f) => isResults(`data/field-hockey/${f}`));
    expect(files.sort()).toEqual(['festival.json', 'nitq.json', 'shootingstar.json', 'winterescape.json']);
  });
});

describe('a build that keeps its pages', () => {
  const ENTRIES = [
    { route: '/', status: 'rendered', router: 'app', revalidate: false },
    { route: '/game/:id', path: '/game/a', status: 'rendered', router: 'app', revalidate: false, tags: ['t'], headers: { link: '</x.css>' } },
    { route: '/game/[id]/opengraph-image', path: '/game/a/opengraph-image', status: 'rendered', router: 'metadata', revalidate: false },
    { route: '/tournaments/:series/:edition', path: '/tournaments/festival/2026', status: 'rendered', router: 'app', revalidate: false },
    { route: '/tournaments/:series/:edition', path: '/tournaments/nitq-ithaca/2027', status: 'rendered', router: 'app', revalidate: false },
    { route: '/tournaments/:series/:edition', path: '/tournaments/nitq/2026-27', status: 'rendered', router: 'app', revalidate: false },
    { route: '/freshman/:league', path: '/freshman/x', status: 'skipped', reason: 'dynamic' },
  ];
  const DAY = '2027-01-02T20:00:00Z';
  const EVENT = { fetchedAt: '2027-01-02T18:00:00Z', teams: [{ id: 'h1', name: 'A', slug: 'a', divisionKey: 1 }], games: [] as number[] };
  const nitq = (over: object = {}) => JSON.stringify({ sites: { ithaca: { ...EVENT, ...over } } });
  type Entry = (typeof ENTRIES)[number];
  type Hook = (url: { urlPath: string; routePattern: string }, outDir: string) => object | undefined;

  function site() {
    const root = path.join(scratchDir(), 'site');
    gitInit(root);
    put(root, '.gitignore', 'dist/\n');
    put(root, 'public/logo.webp', '1');
    for (const name of ['festival', 'shootingstar', 'winterescape']) put(root, `data/field-hockey/${name}.json`, JSON.stringify(EVENT));
    put(root, 'data/field-hockey/nitq.json', nitq());
    put(root, 'data/field-hockey/jv.json', '1');
    put(root, 'data/field-hockey/clubs.json', '1');
    commitAll(root, 'first');
    return { root, folder: path.join(root, '..', 'kept') };
  }

  /** What vinext does with the hook: asks for each page, draws those it is not given, and has the output packed. */
  async function build({ root, folder }: ReturnType<typeof site>, words: string, { id = 'one', builtAt = DAY } = {}) {
    const dist = path.join(root, 'dist/server');
    rmSync(dist, { recursive: true, force: true });
    put(dist, 'BUILD_ID', id);
    const packed: string[] = [];
    const pack = (output: { root: string; clientOutDir: string }) => void packed.push(output.clientOutDir);
    const adapter = withKeptPages({ output: { finalizePrerenderOutput: pack } }, { folder, root, builtAt });
    const hook = (globalThis as Record<symbol, unknown>)[Symbol.for('scvalfh.keptPage')] as Hook;
    const out = path.join(dist, 'prerendered-routes');
    const drawn: string[] = [];
    const routes = ENTRIES.map((entry) => {
      const page = entry.path ?? entry.route;
      const kept = hook({ urlPath: page, routePattern: entry.route }, out) as (Entry & { outputFiles: string[] }) | undefined;
      if (kept) {
        const { outputFiles, ...rest } = kept;
        expect(outputFiles).toEqual([`${page.slice(1)}.html`, `${page.slice(1)}.rsc`]);
        return rest;
      }
      drawn.push(page);
      if (entry.router === 'app') for (const extension of ['html', 'rsc']) put(out, `${page === '/' ? 'index' : page.slice(1)}.${extension}`, `${page} ${extension} ${words}`);
      return entry;
    });
    put(dist, 'vinext-prerender.json', JSON.stringify({ routes }));
    await adapter.output.finalizePrerenderOutput({ root, clientOutDir: 'assets' });
    expect(packed).toEqual(['assets']);
    expect(routes).toEqual(ENTRIES);
    return { drawn, text: (file: string) => readFileSync(path.join(out, file), 'utf8') };
  }
  const EVERY = ENTRIES.map((e) => e.path ?? e.route);
  const without = (...pages: string[]) => EVERY.filter((p) => !pages.includes(p));

  it('draws all of them once, then only what can show results, with the others’ files and entries as they were', async () => {
    const at = site();
    expect((await build(at, 'first')).drawn).toEqual(EVERY);
    const next = await build(at, 'second');
    expect(next.drawn).toEqual(without('/game/a', '/tournaments/festival/2026', '/tournaments/nitq-ithaca/2027', '/tournaments/nitq/2026-27'));
    expect(next.text('game/a.rsc')).toBe('/game/a rsc first');
    expect(next.text('index.html')).toBe('/ html second');
  });

  it('draws an edition’s pages, and the season’s it is one of, from the time its results differ from the kept build’s', async () => {
    const at = site();
    await build(at, 'first');
    put(at.root, 'data/field-hockey/nitq.json', nitq({ games: [1], fetchedAt: '2027-01-02T18:30:00Z' }));
    commitAll(at.root, 'a score');
    for (const words of ['second', 'third']) {
      const next = await build(at, words);
      expect(next.drawn).toEqual(without('/game/a', '/tournaments/festival/2026'));
      expect(next.text('tournaments/nitq-ithaca/2027.html')).toContain(words);
    }
  });

  it('draws all of them for another build ID, another day or another file in public/, and keeps those instead', async () => {
    const at = site();
    await build(at, 'first');
    expect((await build(at, 'second', { id: 'two' })).drawn).toEqual(EVERY);
    expect((await build(at, 'third', { id: 'two' })).text('game/a.html')).toContain('second');
    // 23:59 and 00:01 of the next day, Pacific.
    expect((await build(at, 'x', { id: 'two', builtAt: '2027-01-03T07:59:00Z' })).drawn).not.toEqual(EVERY);
    expect((await build(at, 'x', { id: 'two', builtAt: '2027-01-03T08:01:00Z' })).drawn).toEqual(EVERY);
    put(at.root, 'public/logo.webp', '2');
    commitAll(at.root, 'a logo');
    expect((await build(at, 'x', { id: 'two', builtAt: '2027-01-03T08:01:00Z' })).drawn).toEqual(EVERY);
  });

  it('draws all of them when an event’s file says something new on the others’ pages: a later day, or who its teams are', async () => {
    const at = site();
    await build(at, 'first');
    // The other events' team cards say what is ahead by the newest day any file was read (data-day.ts).
    for (const over of [{ fetchedAt: '2027-01-03T18:00:00Z' }, { teams: [{ ...EVENT.teams[0], id: 'h2' }] }, { teams: [{ ...EVENT.teams[0], name: 'B' }] }]) {
      put(at.root, 'data/field-hockey/nitq.json', nitq(over));
      commitAll(at.root, 'a refresh');
      expect((await build(at, 'x')).drawn, JSON.stringify(over)).toEqual(EVERY);
    }
    // A team's record is a result like any other.
    put(at.root, 'data/field-hockey/nitq.json', nitq({ teams: [{ ...EVENT.teams[0], name: 'B', record: { w: 1 } }] }));
    commitAll(at.root, 'a score');
    expect((await build(at, 'x')).drawn).not.toEqual(EVERY);
  });

  it('draws all of them after a refresh of the season, which leaves the build ID as it was', async () => {
    const at = site();
    await build(at, 'first');
    put(at.root, 'data/field-hockey/jv.json', '2');
    commitAll(at.root, 'a refresh');
    expect((await build(at, 'x')).drawn).toEqual(EVERY);
  });

  it('draws all of them when what was kept was not finished', async () => {
    const at = site();
    await build(at, 'first');
    rmSync(path.join(at.folder, 'pages.json'));
    expect((await build(at, 'second')).drawn).toEqual(EVERY);
  });

  it('is asked by the patched vinext, which has no such question of its own', () => {
    expect(readFileSync(path.join(REPO, 'node_modules/vinext/dist/build/prerender.js'), 'utf8')).toContain('globalThis[Symbol.for("scvalfh.keptPage")]');
  });

  it('asks and keeps nothing where no folder is named', () => {
    const adapter = { output: { finalizePrerenderOutput: () => {} } };
    expect(withKeptPages(adapter, { folder: undefined, root: REPO, builtAt: DAY })).toBe(adapter);
  });
});
