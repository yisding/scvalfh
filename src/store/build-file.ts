/**
 * The data files a build reads and never bundles: the NCVA event files, the club league's rosters, the archived
 * tournament editions and their like. Every other data file a page shows is a static JSON import (src/store/bundled/),
 * which puts it in the Cloudflare Worker, since a Worker has no project filesystem. These are megabytes, or people the
 * site shows on prerendered pages alone, so node:fs reads them from the project folder while the pages are prerendered:
 * `next build` and vinext's prerender both render in Node with the project root as the working directory. The Worker
 * then holds the reader's code and no byte of the file (docs/MULTI-SPORT.md, item 3, has the build that showed it).
 *
 * The rules, for a module with such a file and for the pages that call it:
 *
 *   - Read inside a page's render, `generateStaticParams`, `generateMetadata` or the sitemap, never at a module's top
 *     level: the Worker loads every route module when it starts, and there the read would throw.
 *   - The route is wholly static: `generateStaticParams` lists every path it serves and `dynamicParams` is false. The
 *     Worker serves those paths' prerendered HTML and flight data from its static cache and renders none of them.
 *   - On the Worker the module gives its empty value instead of reading. vinext's Worker calls a route's
 *     `generateStaticParams` on a request for a path it did not prerender, to answer `dynamicParams = false` with a 404,
 *     and a read that threw there answered 500. So a page calls `notFound()` when what it was asked for is not there,
 *     and never renders an empty page.
 *   - Anywhere else (the prerender, `next start`, a script, a test) a file that cannot be read throws.
 *   - Never `import` such a file, statically or not.
 *   - The module keeps its own literal `process.env.SCVAL_SPORT` test around the call. Both build configs replace the
 *     literal with the sport's name, so another sport's build folds the branch away and never reads.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { onWorker } from '../core/on-worker';

/** Who reads, as an error names it: the module, and what its files are with their verb ('The league rosters are'). */
export interface BuildFileReader {
  readonly module: string;
  readonly what: string;
}

/** The error for a file or folder that cannot be read: most often a page rendered somewhere other than the prerender. */
export function cannotRead({ module, what }: BuildFileReader, rel: string, why: string): Error {
  return new Error(
    `${module}: cannot read ${rel} (${why}). ${what} read at build time only, from the project folder: a page must not be rendered on a request (src/store/build-file.ts).`,
  );
}

/** The parsed JSON of `rel` under `root` (the project folder), for the caller to check. */
export function readBuildJson(reader: BuildFileReader, root: string, rel: string): unknown {
  let text: string;
  try {
    text = readFileSync(path.join(root, rel), 'utf8');
  } catch (err) {
    throw cannotRead(reader, rel, (err as Error).message);
  }
  return JSON.parse(text) as unknown;
}

/** The names of the JSON files in `dir` under `root`, sorted, or null when there is no such folder. */
export function jsonNamesIn(root: string, dir: string): string[] | null {
  const folder = path.join(root, dir);
  if (!existsSync(folder)) return null;
  return readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .sort();
}

/**
 * What `read` gives for the project folder: read on the first call and kept for the process, `empty` on the Worker.
 * A read that throws is not kept, so the next call throws too.
 */
export function readOnFirstCall<T>(read: (root: string) => T, empty: T): () => T {
  let kept: { value: T } | null = null;
  return () => {
    if (onWorker()) return empty;
    kept ??= { value: read(process.cwd()) };
    return kept.value;
  };
}
