/**
 * The read API for the NCVA event files (src/domain/club-season/ncva-events.ts, src/domain/club-season/ncva-event-schema.ts): in the volleyball build, each
 * registered event's `data/volleyball/ncva-<key>-<season>.json`, validated; in every other build, nothing.
 *
 * READ AT BUILD TIME, NEVER IMPORTED. Every other data file a page shows is a static JSON import, which the bundler
 * puts in the Cloudflare Worker (src/store/season/snapshot.ts says why: a Worker has no project filesystem). An event file is
 * megabytes of matches and every page that shows one is prerendered, so it is read here with node:fs from the
 * project folder, on the first call, during the build's prerender: `next build` and vinext's prerender both render
 * in Node with the project root as the working directory. The Worker bundle then holds this module's code but no
 * byte of the files (docs/MULTI-SPORT.md, item 3, has the build that showed it). The rules for a page:
 *
 *   - Call `ncvaEvents()` (or `ncvaEventFile`) inside the page's render, `generateStaticParams` or
 *     `generateMetadata`, never at a module's top level: the Worker loads every route module when it starts, and
 *     there the read would throw.
 *   - The route must be wholly static, with every path it serves listed by `generateStaticParams` and
 *     `dynamicParams = false`: the Worker serves those paths' prerendered HTML and RSC payloads from its static
 *     cache and renders none of them. On the Worker (workerd, whose `navigator.userAgent` is `Cloudflare-Workers`)
 *     `ncvaEvents()` gives [] instead of reading: vinext's Worker calls a route's `generateStaticParams` on a
 *     request for a path it did not prerender, to answer `dynamicParams = false` with a 404, and a read that threw
 *     there answered 500 (seen on the build that proved this, item 3). So a page must call `notFound()` when the
 *     event, age group or team it was asked for is not there, never render an empty page.
 *   - Anywhere else (the build's prerender, `next start`, a script, a test) a file that cannot be read throws.
 *   - Never `import` an event file: tests/data/ncva-file.test.ts fails on any static or dynamic import of
 *     `data/<sport>/ncva-*.json` anywhere under app/, components/, lib/ and proxy.ts.
 *   - Read nothing else through it. A team's club slug is already in the file (scripts/refresh/fetch-ncva.ts writes it);
 *     data/volleyball/club-rosters.json has its own reader, src/store/clubs/league-rosters.ts, which takes the
 *     players' names of a team's roster for the team's page and nothing else (DESIGN §43).
 *
 * The build chooses the files by the literal `process.env.SCVAL_SPORT`, which both build configs replace with the
 * sport's name, so another sport's build folds the branch away and never reads (tests/operations/build-watch-paths.test.ts
 * reads the conditions around each use of a sport's data; here no file is imported, and the folded test is what
 * keeps the read out of the other builds).
 *
 * Pure apart from the read: `indexNcvaEvent` and the helpers take the file as a parameter, so a test can feed one
 * built in memory. No src/store/season/ import (tests/architecture/data-boundary.test.ts) and no lib/sources import (build-only).
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { onWorker } from '../../core/on-worker';
import type { NcvaEventEntry } from '../../domain/club-season/ncva-event-files';
import { ncvaFilePath, ncvaSeasonOf } from '../../domain/club-season/ncva-event-files';
import { loadNcvaEvent } from '../../domain/club-season/ncva-event-schema';
import { NCVA_EVENTS, ncvaFileMayBeAbsent } from '../../domain/club-season/ncva-events';

/**
 * Every registered event's file, read from `root` (the project folder) and validated: what `ncvaEvents` reads in the
 * volleyball build. A `current` entry whose file is not there yet is left out (`ncvaFileMayBeAbsent`: the fetch writes
 * nothing before the event's public flag first turns on, src/domain/club-season/ncva-events.ts), so the build has no page of that season
 * until the first refresh commits it. Any other file not there throws: an archive's file is always committed, and a
 * missing one, or a root with no data/volleyball/ folder (a Worker, or a script run from elsewhere), means a page was
 * rendered somewhere other than the build's prerender (the header).
 */
export function readNcvaEvents(root: string): NcvaEventEntry[] {
  const unreadable = (rel: string, why: string) =>
    new Error(
      `src/store/club-season/ncva.ts: cannot read ${rel} (${why}). An NCVA event file is read at build time only, from the project folder: a page must not be rendered on a request (src/store/club-season/ncva.ts).`,
    );
  if (!existsSync(path.join(root, 'data', 'volleyball'))) throw unreadable('data/volleyball/', `no such folder under ${root}`);
  return NCVA_EVENTS.flatMap((info) => {
    const season = ncvaSeasonOf(info);
    const rel = ncvaFilePath(info);
    if (ncvaFileMayBeAbsent(info) && !existsSync(path.join(root, rel))) return [];
    let text: string;
    try {
      text = readFileSync(path.join(root, rel), 'utf8');
    } catch (err) {
      throw unreadable(rel, (err as Error).message);
    }
    const file = loadNcvaEvent(rel, JSON.parse(text) as unknown);
    if (file.key !== info.key || file.season !== season || file.event.id !== info.eventId) {
      throw new Error(`src/store/club-season/ncva.ts: ${rel} is ${file.key} ${file.season} (event ${file.event.id}), the registry says ${info.key} ${season} (event ${info.eventId})`);
    }
    return [{ info, season, fileName: path.basename(rel), file }];
  });
}

let cached: readonly NcvaEventEntry[] | null = null;

/**
 * The build's NCVA event files, in registry order: every registered event's in the volleyball build, [] in any
 * other and on the Worker. Read and validated on the first call (the header: call it during a render or
 * `generateStaticParams`, never at a module's top level).
 */
export function ncvaEvents(): readonly NcvaEventEntry[] {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    if (onWorker()) return [];
    cached ??= readNcvaEvents(process.cwd());
    return cached;
  }
  return [];
}

/** One event's file for a key and a season's years, or undefined. */
export function ncvaEventFile(key: string, season: string): NcvaEventEntry | undefined {
  return ncvaEvents().find((e) => e.info.key === key && e.season === season);
}

