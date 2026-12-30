/**
 * The pages a build would take from an earlier one are the ones it draws itself (scripts/bundler/kept-pages.ts). Of two
 * builds with one ID and different results, the first left its pages in SCVAL_PAGE_CACHE and the second, in dist/, drew
 * every page. Each page the second could have taken must be the first's: the same bytes, or the same rows in another order.
 *
 * check-kept-pages.yml makes the two. Prints each page that differs as a `FAIL …` line and exits 1, or prints
 * `assert-kept-pages: ok`.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { changedSince, filesOf, keptPagesKey, pageOf, readKept, resultsOf, showsResults } from '../bundler/kept-pages';
import { runCliIfMain } from '../lib/cli';

const SHOWN = 20;

/**
 * The rows of a page's data (its .rsc file), by their ids, each once. React writes a row when it is ready, so a busy moment
 * can put two in the other order: the same page all the same. A row is `<id>:<…>` to the end of the line, or a text,
 * `<id>:T<length in bytes, in hexadecimal>,<…>`, with nothing after it.
 */
function rowsOf(data: Buffer): string[] {
  const rows: string[] = [];
  for (let at = 0; at < data.length; ) {
    const text = /^[0-9a-f]*:T([0-9a-f]+),/.exec(data.toString('latin1', at, at + 40));
    const line = data.indexOf(0x0a, at);
    const end = text ? at + text[0].length + parseInt(text[1]!, 16) : line < 0 ? data.length : line + 1;
    rows.push(data.toString('utf8', at, end));
    at = end;
  }
  return rows.sort();
}
/** The words of a page's HTML, whose data is a copy of the .rsc file's. */
const wordsOf = (html: Buffer): string[] => (html.toString('utf8').match(/[\p{L}\p{N}]+/gu) ?? []).sort();

/** Whether two files of one page, `.html` or `.rsc`, say the same. */
export function sayTheSame(file: string, one: Buffer, other: Buffer): boolean {
  if (one.equals(other)) return true;
  if (one.length !== other.length) return false;
  const parts = file.endsWith('.rsc') ? rowsOf : wordsOf;
  return JSON.stringify(parts(one)) === JSON.stringify(parts(other));
}

/** Compares the pages left in `folder` with the build in `root`, made at `builtAt` as the one that left them. */
export function compareKept(folder: string, root: string, builtAt: string): { changed: string[]; taken: number; drawn: number; wrong: string[] } {
  const server = path.join(root, 'dist', 'server');
  const kept = readKept(folder, keptPagesKey(root, readFileSync(path.join(server, 'BUILD_ID'), 'utf8').trim(), builtAt));
  if (!kept) throw new Error(`the pages in ${folder} are not from a build with this one's ID, day and public files`);
  const changed = changedSince(kept.results, resultsOf(root));
  if (changed.length === 0) throw new Error('the two builds have the same results, which shows nothing');

  const { routes } = JSON.parse(readFileSync(path.join(server, 'vinext-prerender.json'), 'utf8')) as { routes: typeof kept.pages };
  const drawn = new Map(routes.map((entry) => [pageOf(entry), JSON.stringify(entry)]));
  const taken = kept.pages.filter((entry) => !showsResults(entry.route, pageOf(entry), changed));
  if (taken.length === 0) throw new Error('no page would be taken, which shows nothing');
  const same = (entry: (typeof taken)[number]) =>
    drawn.get(pageOf(entry)) === JSON.stringify(entry) &&
    filesOf(pageOf(entry)).every((file) => sayTheSame(file, readFileSync(path.join(folder, file)), readFileSync(path.join(server, 'prerendered-routes', file))));
  return { changed, taken: taken.length, drawn: drawn.size, wrong: taken.filter((entry) => !same(entry)).map(pageOf) };
}

export function main(): number {
  const { SCVAL_PAGE_CACHE: folder, SCVAL_BUILD_AT: builtAt } = process.env;
  if (!folder || !builtAt) throw new Error('set SCVAL_PAGE_CACHE and SCVAL_BUILD_AT as both builds had them');
  const { changed, taken, drawn, wrong } = compareKept(folder, process.cwd(), builtAt);
  console.log(`changed: ${changed.join(', ')}; ${taken} pages would be taken, of ${drawn}`);
  for (const page of wrong.slice(0, SHOWN)) console.log(`FAIL ${page} is another page with the other results`);
  if (wrong.length > SHOWN) console.log(`FAIL and ${wrong.length - SHOWN} more`);
  if (wrong.length > 0) return 1;
  console.log('assert-kept-pages: ok');
  return 0;
}

runCliIfMain(import.meta.url, main);
