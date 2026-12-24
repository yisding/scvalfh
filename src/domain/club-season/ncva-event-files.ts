/**
 * Where each registered NCVA event's file is: `data/volleyball/ncva-<key>-<season>.json`, its season worked out from the
 * build's own (src/catalog/sports/all-seasons.ts), so rolling the build to a new season rolls the names. The files are read
 * at build time by these names and never imported; src/store/club-season/ncva.ts says why.
 */

import { archiveSeason, seasonSpan } from '../../catalog/sports/all-seasons';
import type { NcvaEventFile } from './ncva-event-schema';
import type { NcvaEventInfo } from './ncva-events';
import { NCVA_EVENTS, ncvaFileName } from './ncva-events';

/** One registered event and its file, as the build reads it. */
export interface NcvaEventEntry {
  info: NcvaEventInfo;
  /** The season's years ('2025-26'): `seasonSpan` for a `current` entry, `archiveSeason` for an `archive` one. */
  season: string;
  /** data/volleyball/<name>: the file's name (`ncvaEventFileNames`). */
  fileName: string;
  file: NcvaEventFile;
}

/** The season's years of a registry entry, in the volleyball build. */
export function ncvaSeasonOf(info: Pick<NcvaEventInfo, 'season'>): string {
  return info.season === 'current' ? seasonSpan('volleyball') : archiveSeason('volleyball');
}

/** The repo-relative path of a registry entry's file. */
export function ncvaFilePath(info: Pick<NcvaEventInfo, 'key' | 'season'>): string {
  return `data/volleyball/${ncvaFileName(info.key, ncvaSeasonOf(info))}`;
}

/** Every registered event's file name, in registry order. */
export function ncvaEventFileNames(): string[] {
  return NCVA_EVENTS.map((e) => ncvaFileName(e.key, ncvaSeasonOf(e)));
}
