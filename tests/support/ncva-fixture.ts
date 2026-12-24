/**
 * The trimmed whole read of event 2136 (tests/fixtures/tm2sign/whole-read-2136-2026-12-12T0615Z.json; its README says
 * what was kept) and the file assembled from it, for the NCVA tests. Every answer is a capture's, so a `get` built on
 * it is TM2Sign as the fetch saw it; a test edits a copy to make the case it needs.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { NCVA_EVENTS, type NcvaEventInfo } from '../../src/domain/club-season/ncva-events';
import type { NcvaEventFile } from '../../src/domain/club-season/ncva-event-schema';
import { replayGet, type NcvaCapture } from '../../scripts/refresh/fetch-ncva';
import { assembleEventFile, type NcvaReport } from '../../src/ingest/ncva/ncva-event';
import { readEventWhole, type NcvaWholeRead } from '../../src/ingest/ncva/ncva-read';
import { REPO } from './helpers';

export const WHOLE_READ_FIXTURE = path.join(REPO, 'tests', 'fixtures', 'tm2sign', 'whole-read-2136-2026-12-12T0615Z.json');

/** A fresh copy of the capture. */
export function fixtureCapture(): NcvaCapture {
  return JSON.parse(readFileSync(WHOLE_READ_FIXTURE, 'utf8')) as NcvaCapture;
}

/** The Power League's 2025-26 entry (event 2136, ages 13 to 18). */
export const POWER_LEAGUE: NcvaEventInfo = NCVA_EVENTS.find((e) => e.key === 'power-league' && e.season === 'archive')!;

/** club-rosters.json's `clubSlugs` as committed. */
export function committedClubSlugs(): Record<string, string> {
  return (JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'), 'utf8')) as { clubSlugs: Record<string, string> }).clubSlugs;
}

/** A capture's answer for an address (throws when there is none), to edit in a test. */
export function answer<T = unknown>(capture: NcvaCapture, urlPart: string): T {
  const a = capture.answers.find((x) => x.url.includes(urlPart));
  if (!a) throw new Error(`no answer for ${urlPart}`);
  return a.body as T;
}

export async function readFixture(capture: NcvaCapture = fixtureCapture(), info: NcvaEventInfo = POWER_LEAGUE): Promise<NcvaWholeRead> {
  const read = await readEventWhole(replayGet(capture), info, { stopIfPrivate: false });
  if (read.kind !== 'whole') throw new Error('the fixture read stopped');
  return read;
}

/** The fixture (or an edited copy) assembled as the fetch would, with the committed clubSlugs. */
export async function loadAssembledFixture(
  opts: { capture?: NcvaCapture; previous?: NcvaEventFile | null; info?: NcvaEventInfo; clubSlugs?: Record<string, string> } = {},
): Promise<{ file: NcvaEventFile; report: NcvaReport }> {
  const read = await readFixture(opts.capture ?? fixtureCapture(), opts.info ?? POWER_LEAGUE);
  return assembleEventFile({
    read,
    info: opts.info ?? POWER_LEAGUE,
    season: '2025-26',
    clubSlugs: opts.clubSlugs ?? committedClubSlugs(),
    fetchedAt: '2026-12-12T06:15:28Z',
    previous: opts.previous ?? null,
  });
}
