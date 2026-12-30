/**
 * The pages of an earlier build that a new one need not draw (docs/deployment.md, "What a deploy draws").
 *
 * A qualifier's new score is on some fifty of field hockey's 3,650 pages, and a build drew them all. Two builds with one
 * build ID differ only in the RESULTS files (build-id.ts), so of a build with the same ID as the last full one, only the
 * pages that can show results have to be drawn. The rest are the ones that build left behind.
 *
 * Which pages can show results:
 * - the pages of NO_RESULTS cannot: nothing they import reaches the results, and what the root layout shows of them is in
 *   the build ID. tests/operations/kept-pages.test.ts walks the imports. A route that is not in the list is drawn.
 * - a tournament edition's own pages show that edition's, so they are drawn when its results changed. The qualifiers'
 *   season shows every site's. What one event's file says on another's pages (sharedFacts) is in the key instead.
 *   No import says so: check-kept-pages.yml builds the site with two sets of real results every night, and compares.
 *
 * `SCVAL_PAGE_CACHE` names the folder the pages are left in; without it a build draws every page and leaves none.
 * Only deploy.yml and check-kept-pages.yml set it. vinext asks for each page before it draws it (patches/vinext@1.4.9.patch).
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { localDateKey } from '../../src/core/dates';
import { editionOfFestivalKey } from '../../src/domain/tournaments/editions';
import { SEASON } from './build-id';

/** The page routes, by folder under app/, from which no import reaches a tournament's results. */
export const NO_RESULTS: readonly string[] = [
  'freshman',
  'freshman/[league]',
  'freshman/game/[id]',
  'game/[id]',
  'history/[season]',
  'jv',
  'jv/[league]',
  'jv/game/[id]',
  'leaders',
  'playoffs',
  'playoffs/[league]',
  'schedule',
  'schedule/[league]',
  'scores/[date]',
  'standings',
  'standings/[league]',
  'teams',
  'teams/[slug]',
];

/** The routes of an edition's own pages. */
const EDITION = 'tournaments/[series]/[edition]';

/** A route as vinext names it, `/game/:id`, by its folder: `game/[id]`. */
const folderOf = (route: string): string => route.slice(1).replace(/:(\w+)/g, '[$1]');

/** Whether a page has to be drawn again when the results of the editions at `changed` (their addresses) are other ones. */
export function showsResults(route: string, page: string, changed: readonly string[]): boolean {
  const folder = folderOf(route);
  if (NO_RESULTS.includes(folder)) return false;
  if (folder === EDITION || folder.startsWith(`${EDITION}/`)) return changed.some((at) => page === at || page.startsWith(`${at}/`));
  return true;
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 20);

/** Field hockey's results files. */
export const RESULTS_FILES = ['festival', 'shootingstar', 'winterescape', 'nitq'].map((name) => `data/field-hockey/${name}.json`);

/** What is read here of an event; the rest is hashed whole. */
export interface EventFile {
  fetchedAt: string;
  teams: { id: string; name: string; slug: string; divisionKey: number }[];
}

/** Each event of a results file, by its key (src/domain/tournaments/event-keys.ts): one, or the qualifiers' one a site. */
export function eventsOf(file: string, json: unknown): [key: string, event: EventFile][] {
  const name = path.basename(file, '.json');
  return name === 'nitq' ? Object.entries((json as { sites: Record<string, EventFile> }).sites).map(([site, event]) => [`nitq/${site}`, event]) : [[name, json as EventFile]];
}
const eventsIn = (root: string) => RESULTS_FILES.flatMap((name) => eventsOf(name, JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'))));

/**
 * What an event's file says on the pages of other events too: the newest day any was read, Pacific, which decides what a
 * team has ahead of it (src/store/tournaments/data-day.ts), and who the teams are, which ties a club's together
 * (src/store/tournaments/national-club-directory.ts). Neither moves with a score.
 */
export const sharedFacts = (events: readonly [key: string, event: EventFile][]): string =>
  JSON.stringify([events.map(([, e]) => localDateKey(e.fetchedAt)).sort().at(-1), events.map(([key, e]) => [key, e.teams.map((t) => [t.id, t.name, t.slug, t.divisionKey])])]);

/** The results a build of field hockey has: a hash for each edition that shows some, by the edition's address. */
export function resultsOf(root: string): Record<string, string> {
  const shown = new Map<string, string[]>();
  for (const [key, file] of eventsIn(root)) {
    const { path: own, parentPath } = editionOfFestivalKey(key);
    for (const at of parentPath ? [own, parentPath] : [own]) shown.set(at, [...(shown.get(at) ?? []), JSON.stringify(file)]);
  }
  return Object.fromEntries([...shown].map(([at, texts]) => [at, sha(texts.join('\n'))]));
}

/**
 * What two builds must share for one to take the other's pages: the build ID; the files in public/ and the season's
 * (build-id.ts SEASON), which are not in it, or not whole; the day, Pacific, that they are built on, since a game page says when it was updated on the day of its game; and what one
 * event's file says on another's pages.
 */
export function keptPagesKey(root: string, buildId: string, builtAt: string): string {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const season = git('ls-tree', 'HEAD', 'data/field-hockey/').split('\n').filter((line) => SEASON.some(([file]) => file.test(line.slice(line.indexOf('\t') + 1))));
  const files = [git('rev-parse', 'HEAD:public'), ...season].join('\n');
  return sha([buildId, files, localDateKey(builtAt), sharedFacts(eventsIn(root))].join('\n'));
}

/** A page's entry in dist/server/vinext-prerender.json, all of what vinext needs to know of a page it did not draw. */
interface PageEntry {
  route: string;
  path?: string;
  status: string;
  router?: string;
}
interface KeptPages {
  key: string;
  results: Record<string, string>;
  pages: PageEntry[];
}

const LIST = 'pages.json';
export const pageOf = (entry: PageEntry): string => entry.path ?? entry.route;
export const filesOf = (page: string): string[] => ['html', 'rsc'].map((extension) => `${page.slice(1)}.${extension}`);
/**
 * Puts a file in a second place without writing it again: field hockey's are 900 MB. A build removes its last output
 * before it writes, and keepPages() what it replaces, so neither writes into a file the other has.
 */
function share(from: string, to: string): void {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try {
    fs.linkSync(from, to);
  } catch {
    // Another disk, or one without links.
    fs.copyFileSync(from, to);
  }
}

/** The pages kept in `folder` under `key`, or null: none there, another build's, or a list that cannot be read. */
export function readKept(folder: string, key: string): KeptPages | null {
  try {
    const kept = JSON.parse(fs.readFileSync(path.join(folder, LIST), 'utf8')) as KeptPages;
    return kept.key === key ? kept : null;
  } catch {
    return null;
  }
}

/** The editions, by address, whose results are not the same in both. */
export const changedSince = (before: Record<string, string>, now: Record<string, string>): string[] =>
  [...new Set([...Object.keys(before), ...Object.keys(now)])].filter((at) => before[at] !== now[at]);

/** What vinext asks with, and what it takes for a page it need not draw: the entry, and the files now in `outDir`. */
type KeptPage = (url: { urlPath: string; routePattern: string }, outDir: string) => (PageEntry & { outputFiles: string[] }) | undefined;

/** The pages of `folder` that a build with these results can take, put in its output as vinext asks for them. */
export function keptPage(folder: string, key: string, results: Record<string, string>): KeptPage {
  const kept = readKept(folder, key);
  const changed = kept ? changedSince(kept.results, results) : [];
  const pages = new Map(kept?.pages.map((entry) => [pageOf(entry), entry]));
  return ({ urlPath, routePattern }, outDir) => {
    const entry = pages.get(urlPath);
    if (!entry || entry.route !== routePattern || showsResults(routePattern, urlPath, changed)) return undefined;
    const outputFiles = filesOf(urlPath);
    for (const file of outputFiles) share(path.join(folder, file), path.join(outDir, file));
    return { ...entry, outputFiles };
  };
}

/** Leaves a build's pages in `folder` for the next ones, in place of what is there. */
export function keepPages(folder: string, key: string, results: Record<string, string>, serverDir: string): number {
  const { routes } = JSON.parse(fs.readFileSync(path.join(serverDir, 'vinext-prerender.json'), 'utf8')) as { routes: PageEntry[] };
  const pages = routes.filter((entry) => entry.router === 'app' && entry.status === 'rendered' && !showsResults(entry.route, pageOf(entry), []));
  fs.rmSync(folder, { recursive: true, force: true });
  for (const file of pages.flatMap((entry) => filesOf(pageOf(entry)))) share(path.join(serverDir, 'prerendered-routes', file), path.join(folder, file));
  // Last, so a folder that was not finished has no list and is not used.
  const kept: KeptPages = { key, results, pages };
  fs.writeFileSync(path.join(folder, LIST), JSON.stringify(kept));
  return pages.length;
}

interface PrerenderOutput {
  root: string;
  clientOutDir: string;
}

/**
 * Wraps a vinext cache adapter (vite.config.ts), as stripAfterPrerender() and withPlainFiles() do, so that a build takes
 * the pages it can from `folder`, and a build that could take none leaves its own there.
 */
export function withKeptPages<A extends { output: { finalizePrerenderOutput: (output: PrerenderOutput) => void | Promise<void> } }>(
  adapter: A,
  { folder, root, builtAt }: { folder: string | undefined; root: string; builtAt: string },
): A {
  if (!folder) return adapter;
  const server = path.join(root, 'dist', 'server');
  // The ID the pages carry: vinext has written it by the time it asks.
  const key = () => keptPagesKey(root, fs.readFileSync(path.join(server, 'BUILD_ID'), 'utf8').trim(), builtAt);
  let take: KeptPage | undefined;
  let taken = 0;
  (globalThis as Record<symbol, unknown>)[Symbol.for('scvalfh.keptPage')] = ((url, outDir) => {
    take ??= keptPage(folder, key(), resultsOf(root));
    const page = take(url, outDir);
    if (page) taken += 1;
    return page;
  }) satisfies KeptPage;
  const finalize = adapter.output.finalizePrerenderOutput;
  return {
    ...adapter,
    output: {
      ...adapter.output,
      async finalizePrerenderOutput(output: PrerenderOutput) {
        await finalize.call(adapter.output, output);
        console.log(taken > 0 ? `  Kept pages: took ${taken} an earlier build drew` : `  Kept pages: none to take, left ${keepPages(folder, key(), resultsOf(root), server)} for the next build`);
      },
    },
  };
}
