/**
 * The pages a build would take from an earlier one are the ones it draws itself (scripts/bundler/kept-pages.ts). Of two
 * builds with one ID and different results, the first left its pages in SCVAL_PAGE_CACHE and the second, in dist/, drew
 * every page. Each page the second could have taken must be the first's, to the byte.
 *
 * check-kept-pages.yml makes the two. Prints each page that differs as a `FAIL …` line and exits 1, or prints
 * `assert-kept-pages: ok`.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { changedSince, filesOf, keptPagesKey, pageOf, readKept, resultsOf, showsResults } from '../bundler/kept-pages';

const SHOWN = 20;

function main(): void {
  const { SCVAL_PAGE_CACHE: folder, SCVAL_BUILD_AT: builtAt } = process.env;
  if (!folder || !builtAt) throw new Error('set SCVAL_PAGE_CACHE and SCVAL_BUILD_AT as both builds had them');
  const root = process.cwd();
  const server = path.join(root, 'dist', 'server');
  const kept = readKept(folder, keptPagesKey(root, readFileSync(path.join(server, 'BUILD_ID'), 'utf8').trim(), builtAt));
  if (!kept) throw new Error(`the pages in ${folder} are not from a build with this one's ID, day and public files`);
  const changed = changedSince(kept.results, resultsOf(root));
  if (changed.length === 0) throw new Error('the two builds have the same results, which shows nothing');

  const { routes } = JSON.parse(readFileSync(path.join(server, 'vinext-prerender.json'), 'utf8')) as { routes: typeof kept.pages };
  const drawn = new Map(routes.map((entry) => [pageOf(entry), entry]));
  const taken = kept.pages.filter((entry) => !showsResults(entry.route, pageOf(entry), changed));
  const same = (page: string, entry: object) =>
    JSON.stringify(drawn.get(page)) === JSON.stringify(entry) &&
    filesOf(page).every((file) => readFileSync(path.join(folder, file)).equals(readFileSync(path.join(server, 'prerendered-routes', file))));
  const wrong = taken.filter((entry) => !same(pageOf(entry), entry)).map(pageOf);

  console.log(`changed: ${changed.join(', ')}; ${taken.length} pages would be taken, of ${drawn.size}`);
  for (const page of wrong.slice(0, SHOWN)) console.log(`FAIL ${page} is another page with the other results`);
  if (wrong.length > SHOWN) console.log(`FAIL and ${wrong.length - SHOWN} more`);
  if (wrong.length > 0) process.exitCode = 1;
  else console.log('assert-kept-pages: ok');
}

main();
