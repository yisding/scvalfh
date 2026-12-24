/**
 * How TM2Sign's public API is asked (DATA-SOURCES §1.18, §1.17): the address of every call the NCVA's events need, how
 * a list is paged, and the least time between two requests. Nothing here opens a connection: `tm2signJson` and
 * `readPaged` are handed the caller's client, and `pacedFetch` wraps the caller's fetch, so every attempt, a retry too,
 * starts a second after the one before.
 *
 * How it answers:
 *   - With `page=N` a list answers an envelope: 100 matches or events to a page, 20 teams, courts, groups, pools and
 *     brackets. The envelope's own next-page address drops the filters, so every page's address is built here.
 *   - With no `page` the answer is a bare array: `scheduler-matches` stops at its first 100 rows and says nothing;
 *     `scheduler-teams` and `scheduler-pool-brackets` answer every row; `event-divisions`, `scheduler-rounds` and
 *     `league-standings` are never paged.
 *   - `scheduler-matches` by age group alone is redirected to the home page (200, HTML); `scheduler-rounds` by event
 *     alone answers 422; a filter the API does not take answers 400.
 *
 * No call reads the registration list, which holds a phone number and user ids. Build-only
 * (tests/architecture/build-only-boundary.test.ts). Held by tests/ingest/sources/tm2sign/normalize.test.ts.
 */

import { z } from 'zod';

import { sleepReal, type HttpClient } from '../http';

const API = 'https://tm2sign.com/api/public';

/** The zone every row states; the NCVA's events are Pacific, and `filter[date]` takes the Pacific day. */
export const TM2_TIME_ZONE = 'America/Los_Angeles';

/** The NCVA's company id: its events are `events?filter[company_id]=11`. */
export const NCVA_COMPANY_ID = 11;

/** What an unpaged `scheduler-matches` answers at most: its first 100 rows, with nothing to say there are more. */
export const UNPAGED_MATCH_ROWS = 100;

/** No filtered list read so far is longer (the 2026 league's matches are 89 pages): past this, the filter was not read. */
export const MAX_PAGES = 500;

export const fail = (message: string): never => {
  throw new Error(`tm2sign: ${message}`);
};

/** An id or a page number: a positive safe integer, or the address is not built (`what` names it, article and all). */
export function id(n: number, what: string): number {
  return Number.isSafeInteger(n) && n > 0 ? n : fail(`not ${what}: ${n}`);
}

/** A Pacific day, as `filter[date]` takes it. */
function day(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fail(`not a YYYY-MM-DD day: ${value}`);
}

/**
 * An address with its query in the order given, a part left out when its value is undefined. Brackets are written
 * as they are (no percent-encoding): the form the roster fetch has sent and the data files cite.
 */
function address(call: string, query: ReadonlyArray<readonly [string, string | number | undefined]>): string {
  const parts = query.filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`);
  return parts.length === 0 ? `${API}/${call}` : `${API}/${call}?${parts.join('&')}`;
}

const pageOf = (page: number | undefined): number | undefined => (page === undefined ? undefined : id(page, 'a page'));

/** A company's events, newest first: paged, 100 to a page (a list row has no `schedulerEventProfile`). */
export function eventsUrl(page: number, companyId: number = NCVA_COMPANY_ID): string {
  return address('events', [
    ['filter[company_id]', id(companyId, 'a company id')],
    ['limit', 100],
    ['page', id(page, 'a page')],
  ]);
}

/** One event, with its `schedulerEventProfile` (whose `is_result_lookup_public_view_enabled` is the public flag). */
export function eventUrl(eventId: number): string {
  return `${API}/events/${id(eventId, 'an event id')}`;
}

/** An event's age groups: a bare array, never paged. */
export function divisionsUrl(eventId: number): string {
  return address('event-divisions', [['filter[event_id]', id(eventId, 'an event id')]]);
}

/** An age group's rounds, each with its public flag and `is_league_standings_round`: a bare array, never paged. */
export function roundsUrl(divisionId: number): string {
  return address('scheduler-rounds', [['filter[event_division_id]', id(divisionId, 'a division id')]]);
}

/** An event's groups: 20 to a page with `page`. */
export function groupsUrl(eventId: number, page?: number): string {
  return address('scheduler-groups', [
    ['filter[event_id]', id(eventId, 'an event id')],
    ['page', pageOf(page)],
  ]);
}

/** An event's pools and brackets, or one age group's: 20 to a page with `page`, every row without. */
export function poolBracketsUrl(eventId: number, opts: { divisionId?: number; page?: number } = {}): string {
  return address('scheduler-pool-brackets', [
    ['filter[event_id]', id(eventId, 'an event id')],
    ['filter[event_division_id]', opts.divisionId === undefined ? undefined : id(opts.divisionId, 'a division id')],
    ['page', pageOf(opts.page)],
  ]);
}

/**
 * An event's matches, or one age group's, or one Pacific day's: 100 to a page with `page`, the first 100 and no
 * more without. Always carries the event: an age group alone is redirected to the home page.
 */
export function matchesUrl(eventId: number, opts: { divisionId?: number; date?: string; page?: number } = {}): string {
  return address('scheduler-matches', [
    ['filter[event_id]', id(eventId, 'an event id')],
    ['filter[event_division_id]', opts.divisionId === undefined ? undefined : id(opts.divisionId, 'a division id')],
    ['filter[date]', opts.date === undefined ? undefined : day(opts.date)],
    ['page', pageOf(opts.page)],
  ]);
}

/** An event's courts, each with its site (`schedulerCourtLocation`): 20 to a page with `page`. */
export function courtsUrl(eventId: number, page?: number): string {
  return address('scheduler-courts', [
    ['filter[event_id]', id(eventId, 'an event id')],
    ['page', pageOf(page)],
  ]);
}

/** An event's team rows: 20 to a page with `page`, every row without (the roster fetch's call). */
export function teamsUrl(eventId: number, page?: number): string {
  return address('scheduler-teams', [
    ['filter[event_id]', id(eventId, 'an event id')],
    ['page', pageOf(page)],
  ]);
}

/** An age group's league standings: a bare array, never paged. */
export function leagueStandingsUrl(divisionId: number): string {
  return `${API}/event-divisions/${id(divisionId, 'a division id')}/league-standings`;
}

/**
 * A team row's roster: its players' names and jerseys, and its staff. Its inverse, the row id out of an address, is
 * src/domain/clubs/tm2-roster-address.ts, a leaf the pages may load.
 */
export function rosterUrl(teamId: number): string {
  return `${API}/scheduler-teams/${id(teamId, 'a team id')}/roster`;
}

/** One answer of a list call. */
export interface Tm2ListPage {
  rows: unknown[];
  /** The page this is (`current_page`), or null for an unpaged answer (a bare array). */
  page: number | null;
  /** `last_page`, `total` and `per_page` as the envelope gives them; null for a bare array, which counts nothing. */
  lastPage: number | null;
  total: number | null;
  perPage: number | null;
}

const EnvelopeSchema = z.looseObject({
  current_page: z.number().int().min(1),
  data: z.array(z.unknown()),
  last_page: z.number().int().min(1),
  per_page: z.number().int().min(1),
  total: z.number().int().min(0),
});

/** A list call's parsed body as a page: a bare array, or the Laravel envelope `page=N` answers. Anything else fails. */
export function parseListPage(body: unknown): Tm2ListPage {
  if (Array.isArray(body)) return { rows: body, page: null, lastPage: null, total: null, perPage: null };
  const parsed = EnvelopeSchema.safeParse(body);
  if (!parsed.success) return fail('neither a list nor a page of one');
  const e = parsed.data;
  return { rows: e.data, page: e.current_page, lastPage: e.last_page, total: e.total, perPage: e.per_page };
}

/**
 * Every row of a list, read from `page=1` to its `last_page`, one address a page (`urlOf(page)`; never the
 * envelope's own next-page address, which drops the filters), through the caller's `get`, one request after
 * another. Refused: an answer that is not a page, a page that is not the one asked for, a `total` or `last_page`
 * that moved between pages, an empty page before the last, a list longer than MAX_PAGES, a row id met twice (a
 * list that shifted between two pages repeats one row and loses another, with the count unchanged), and a read
 * whose rows are not the `total` the source counts.
 */
export async function readPaged(urlOf: (page: number) => string, get: (url: string) => Promise<unknown>): Promise<unknown[]> {
  const rows: unknown[] = [];
  const ids = new Set<number>();
  let counted: { total: number; lastPage: number } | null = null;
  for (let page = 1; ; page += 1) {
    const url = urlOf(page);
    const body = await get(url);
    let answer: Tm2ListPage;
    try {
      answer = parseListPage(body);
    } catch (err) {
      return fail(`${url}: ${err instanceof Error ? err.message.replace(/^tm2sign: /, '') : String(err)}`);
    }
    if (answer.page === null || answer.lastPage === null || answer.total === null) return fail(`${url} answered a list with no pages`);
    if (answer.page !== page) return fail(`${url} is page ${answer.page}, not page ${page}`);
    if (counted === null) {
      if (answer.lastPage > MAX_PAGES) return fail(`${url} has ${answer.lastPage} pages, more than a filtered list should (${MAX_PAGES})`);
      counted = { total: answer.total, lastPage: answer.lastPage };
    } else if (answer.total !== counted.total || answer.lastPage !== counted.lastPage) {
      return fail(
        `${url} now counts ${answer.total} rows in ${answer.lastPage} pages (it was ${counted.total} in ${counted.lastPage}): the list changed while it was read`,
      );
    }
    if (answer.rows.length === 0 && page < counted.lastPage) return fail(`${url} is empty, before the last page (${counted.lastPage})`);
    for (const row of answer.rows) {
      const rowId = typeof row === 'object' && row !== null ? (row as { id?: unknown }).id : undefined;
      if (typeof rowId !== 'number') continue;
      if (ids.has(rowId)) return fail(`${url} repeats row ${rowId}: the list changed while it was read`);
      ids.add(rowId);
    }
    rows.push(...answer.rows);
    if (page >= counted.lastPage) break;
  }
  if (rows.length !== counted.total) fail(`${urlOf(1)} gave ${rows.length} rows of the ${counted.total} it counts`);
  return rows;
}

/**
 * One call's body, parsed. `http` is the caller's client (HttpClient: its User-Agent, pacing and retries). An
 * answer that is not JSON fails with the address: a list asked without its event's filter is redirected to the home
 * page, which the client returns as a success (a filter the API does not take answers 400, which the client throws).
 */
export async function tm2signJson(http: Pick<HttpClient, 'text'>, url: string): Promise<unknown> {
  let res: Awaited<ReturnType<HttpClient['text']>>;
  try {
    res = await http.text(url, 'application/json');
  } catch (err) {
    throw new Error(`tm2sign: ${url}: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
  try {
    return JSON.parse(res.body) as unknown;
  } catch {
    return fail(
      `${url} did not answer JSON (${res.contentType ?? 'no content type'}, from ${res.url}): a list asked without its event's filter is redirected to the home page`,
    );
  }
}

/** The least time between the starts of two requests to TM2Sign, retries included: one request a second. */
export const TM2_SPACING_MS = 1000;

/**
 * `fetchImpl` paced so every call starts at least `spacingMs` after the one before it began. Handed to HttpClient
 * as its `fetchImpl`, it paces each attempt, retries included: HttpClient's own gate spaces the start of each
 * `text()` call, but its retries run inside that one call after their backoff alone (1 s ±20 % for the first), so
 * the retry, and the request after it, could start under a second after the one before. A retry still waits its
 * backoff first, then this. Calls take their turns in the order they are made, and each turn counts from when the
 * call before it was really sent, so a wait that ends late does not shorten the next gap, and a wait that ends
 * early is waited out. `sleep` and `now` are the
 * test seams (`now` is a monotonic clock, `performance.now`, so a moved wall clock changes no wait); the wait runs
 * inside the client's 15 s timeout, which it shortens by up to the second.
 */
export function pacedFetch(
  fetchImpl: typeof fetch,
  opts: { spacingMs?: number; sleep?: (ms: number) => Promise<void>; now?: () => number } = {},
): typeof fetch {
  const spacingMs = opts.spacingMs ?? TM2_SPACING_MS;
  const sleep = opts.sleep ?? sleepReal;
  const now = opts.now ?? (() => performance.now());
  /** When the last call was sent, and the turn of the call made last: each call waits for the one before to be sent. */
  let sent = Number.NEGATIVE_INFINITY;
  let turn: Promise<void> = Promise.resolve();
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    // The call is sent inside its turn, in the same step that notes the time, so nothing runs between the two. The
    // answer is boxed so the turn ends when the call is sent, not when it is answered.
    const mine = turn.then(async () => {
      const due = sent + spacingMs;
      // A timer can fire a little early (Node's counts whole milliseconds), so the clock is read again after each wait.
      for (let wait = due - now(); wait > 0; wait = due - now()) await sleep(wait);
      sent = now();
      return { answer: fetchImpl(input, init) };
    });
    turn = mine.then(
      () => undefined,
      () => undefined,
    );
    return (await mine).answer;
  }) as typeof fetch;
}
