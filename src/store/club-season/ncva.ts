/**
 * The read API for the NCVA event files (src/domain/club-season/ncva-events.ts, ncva-event-schema.ts beside it): in the
 * volleyball build, each registered event's `data/volleyball/ncva-<key>-<season>.json`, validated; in every other
 * build, nothing. A file is megabytes of matches and every page that shows one is prerendered, so the files are read
 * at build time and never imported (src/store/build-file.ts has the rules; tests/data/ncva-file.test.ts fails on any
 * import of one).
 *
 * Nothing else is read through here. A team's club slug is already in the file (scripts/refresh/fetch-ncva.ts writes
 * it), and the players' names of a team's roster have their own reader, src/store/clubs/league-rosters.ts (DESIGN §43).
 */

import { existsSync } from 'node:fs';
import path from 'node:path';

import { ncvaFilePath, ncvaSeasonOf, type NcvaEventEntry } from '../../domain/club-season/ncva-event-files';
import { loadNcvaEvent } from '../../domain/club-season/ncva-event-schema';
import { NCVA_EVENTS, ncvaFileMayBeAbsent } from '../../domain/club-season/ncva-events';
import { cannotRead, readBuildJson, readOnFirstCall } from '../build-file';

const READER = { module: 'src/store/club-season/ncva.ts', what: 'An NCVA event file is' };

/**
 * Every registered event's file, read from `root` (the project folder) and validated: what `ncvaEvents` reads in the
 * volleyball build. A `current` entry whose file is not there yet is left out (`ncvaFileMayBeAbsent`: the fetch writes
 * nothing before the event's public flag first turns on), so the build has no page of that season until the first
 * refresh commits it. Any other file not there throws: an archive's file is always committed, and a missing one, or a
 * root with no data/volleyball/ folder, means a page was rendered somewhere other than the build's prerender.
 */
export function readNcvaEvents(root: string): NcvaEventEntry[] {
  if (!existsSync(path.join(root, 'data', 'volleyball'))) throw cannotRead(READER, 'data/volleyball/', `no such folder under ${root}`);
  return NCVA_EVENTS.flatMap((info) => {
    const season = ncvaSeasonOf(info);
    const rel = ncvaFilePath(info);
    if (ncvaFileMayBeAbsent(info) && !existsSync(path.join(root, rel))) return [];
    const file = loadNcvaEvent(rel, readBuildJson(READER, root, rel));
    if (file.key !== info.key || file.season !== season || file.event.id !== info.eventId) {
      throw new Error(`src/store/club-season/ncva.ts: ${rel} is ${file.key} ${file.season} (event ${file.event.id}), the registry says ${info.key} ${season} (event ${info.eventId})`);
    }
    return [{ info, season, fileName: path.basename(rel), file }];
  });
}

const NO_EVENTS: readonly NcvaEventEntry[] = [];
const kept = /* @__PURE__ */ readOnFirstCall<readonly NcvaEventEntry[]>(readNcvaEvents, NO_EVENTS);

/**
 * The build's NCVA event files, in registry order: every registered event's in the volleyball build, [] in any
 * other and on the Worker.
 */
export function ncvaEvents(): readonly NcvaEventEntry[] {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    return kept();
  }
  return NO_EVENTS;
}

/** One event's file for a key and a season's years, or undefined. */
export function ncvaEventFile(key: string, season: string): NcvaEventEntry | undefined {
  return ncvaEvents().find((e) => e.info.key === key && e.season === season);
}
