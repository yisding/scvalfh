/**
 * The whole-event read of scripts/refresh/fetch-ncva.ts: every call one NCVA event's file is made from, in one fixed order,
 * through a `get` the caller hands in (scripts/refresh/fetch-ncva.ts's paced HttpClient, a capture's replay, or a test's
 * canned answers). Nothing here opens a connection or reads the clock; the addresses, the paging and the reading
 * of each answer are src/ingest/sources/tm2sign/'s.
 *
 * The order (DATA-SOURCES §1.18):
 *   1. `events/<id>`: the event and its public flag. When the flag is off and the caller says nothing has been
 *      written for the event yet (`stopIfPrivate`), the read stops here: one request.
 *   2. `event-divisions`: the age groups; the registry's `ages` choose which are kept (src/domain/club-season/ncva-events.ts). When
 *      none is kept and nothing has been written for the event yet (`stopIfPrivate` again: the flag has just turned
 *      on, the age groups not yet posted), the read stops here too: two requests, nothing to write yet. With a file
 *      written, no kept age group fails the read (the age groups a file holds do not vanish).
 *   3. For each kept age group: its rounds and its league standings (two bare arrays, never paged).
 *   4. The event's groups (no age-group filter is known to the API), its courts and its team rows, each read page
 *      by page to its last page and held to the `total` the source counts (`readPaged`).
 *   5. For each kept age group: its pools and brackets, and its matches, page by page the same way.
 * A list that changes while it is read, or whose rows are not its count, fails the read (`readPaged`), so a file
 * is only ever made from a whole read.
 *
 * Build-only: nothing under app/ or components/ may import it (scripts/ is outside the build).
 */

import { keepsDivision, type NcvaEventInfo } from '../../domain/club-season/ncva-events';
import { normalizeDivisions, normalizeEvent } from '../sources/tm2sign/normalize';
import type { Tm2Raw } from '../sources/tm2sign/payload';
import {
  courtsUrl,
  divisionsUrl,
  eventUrl,
  groupsUrl,
  leagueStandingsUrl,
  matchesUrl,
  poolBracketsUrl,
  readPaged,
  roundsUrl,
  teamsUrl,
} from '../sources/tm2sign/requests';
import type { Tm2Division, Tm2Event } from '../sources/tm2sign/values';

/** One call's parsed body: what a `get` answers. */
export type Tm2Get = (url: string) => Promise<unknown>;

/** What a whole read gives: the raw answers `normalize` reads, and which age groups were kept. */
export interface NcvaWholeRead {
  kind: 'whole';
  /** The event as read first (its flag as read). */
  event: Tm2Event;
  /** Every age group the event lists, and the ones the registry keeps. */
  divisions: Tm2Division[];
  kept: Tm2Division[];
  /** Every answer, as `normalize` takes them: the kept age groups' lists only, and the event-wide lists whole. */
  raw: Tm2Raw;
}

/** A read that stopped after the event, its flag off before anything was written for it. */
export interface NcvaPrivateRead {
  kind: 'private';
  event: Tm2Event;
}

/**
 * A read that stopped after the age groups: the event's flag is on, nothing has been written for it yet, and it lists
 * no age group the registry keeps (the 2027 league's list was empty while its flag was off, 2026-12-12).
 */
export interface NcvaNoAgeGroupRead {
  kind: 'no-age-groups';
  event: Tm2Event;
  divisions: Tm2Division[];
}

/**
 * Read one event whole (see the header). `stopIfPrivate`: the caller has written nothing for it yet, so stop after the
 * event when its public flag is off, and after the age groups when none is kept. Throws on any answer the source
 * module refuses.
 */
export async function readEventWhole(
  get: Tm2Get,
  info: Pick<NcvaEventInfo, 'eventId' | 'ages'>,
  opts: { stopIfPrivate: boolean },
): Promise<NcvaWholeRead | NcvaPrivateRead | NcvaNoAgeGroupRead> {
  const id = info.eventId;
  const eventRaw = await get(eventUrl(id));
  const event = normalizeEvent(eventRaw);
  if (event.id !== id) throw new Error(`tm2sign: ${eventUrl(id)} answered event ${event.id}`);
  if (!event.resultsPublic && opts.stopIfPrivate) return { kind: 'private', event };

  const divisionRows = await get(divisionsUrl(id));
  const divisions = normalizeDivisions(divisionRows, id);
  const kept = divisions.filter((d) => keepsDivision(info, d.name)).sort((a, b) => a.order - b.order || a.id - b.id);
  if (kept.length === 0) {
    if (opts.stopIfPrivate) return { kind: 'no-age-groups', event, divisions };
    throw new Error(`tm2sign: event ${id} lists no age group of ${info.ages.min} to ${info.ages.max} (${divisions.map((d) => d.name).join(', ') || 'none'})`);
  }

  const rounds: unknown[] = [];
  const standings: Array<{ divisionId: number; rows: unknown }> = [];
  for (const d of kept) {
    const r = await get(roundsUrl(d.id));
    if (!Array.isArray(r)) throw new Error(`tm2sign: ${roundsUrl(d.id)} did not answer a list`);
    rounds.push(...r);
    standings.push({ divisionId: d.id, rows: await get(leagueStandingsUrl(d.id)) });
  }
  const groups = await readPaged((page) => groupsUrl(id, page), get);
  const courts = await readPaged((page) => courtsUrl(id, page), get);
  const teams = await readPaged((page) => teamsUrl(id, page), get);
  const poolBrackets: unknown[] = [];
  const matches: unknown[] = [];
  for (const d of kept) {
    poolBrackets.push(...(await readPaged((page) => poolBracketsUrl(id, { divisionId: d.id, page }), get)));
    matches.push(...(await readPaged((page) => matchesUrl(id, { divisionId: d.id, page }), get)));
  }
  return {
    kind: 'whole',
    event,
    divisions,
    kept,
    raw: {
      event: eventRaw,
      // Only the kept age groups: `normalize` reads every row it is given.
      divisions: (divisionRows as Array<{ id: number }>).filter((row) => kept.some((d) => d.id === row.id)),
      rounds,
      groups,
      poolBrackets,
      courts,
      teams,
      matches,
      standings,
    },
  };
}
