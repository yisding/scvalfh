/**
 * TM2Sign's public API as the NCVA's events use it (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build";
 * DATA-SOURCES §1.18 and §1.17): the address of every call the plan reads, how a list is paged, and the pure
 * normalization of its rows into plain typed values. scripts/fetch-club-rosters-ncva.mjs reads team lists and
 * rosters through it; the event file's fetch (pull request 3 of the plan) will read the rest. Nothing here opens a
 * connection: the two functions that read (`tm2signJson`, `readPaged`) are handed the caller's client.
 *
 * The API, as read on 2026-12-06 (events 2136, 2147, 2164 and 2585):
 *   - With `page=N` every list answers a Laravel envelope (`current_page`, `data`, `last_page`, `per_page`,
 *     `total`, …): 100 matches or events to a page, 20 teams, courts, groups, pools and brackets. A page past the
 *     last answers 200 with an empty `data`.
 *   - The envelope's `next_page_url`, `first_page_url`, `last_page_url` and `path` drop the filters, so following
 *     one reads the unfiltered table: every page's address is built here.
 *   - With no `page` the answer is a bare array: `scheduler-matches` stops at its first 100 rows and says nothing;
 *     `scheduler-teams` and `scheduler-pool-brackets` answer every row (889, 434); `event-divisions`,
 *     `scheduler-rounds` and `league-standings` are never paged.
 *   - `scheduler-matches` filtered by age group alone (no `event_id`) is redirected to the home page (200, HTML);
 *     `scheduler-rounds` by event alone answers 422; a filter the API does not take answers 400.
 *   - Times are Unix seconds, true instants; every row says `America/Los_Angeles`. `filter[date]` takes the
 *     Pacific day, and its pages come in start-time order (the others in id order).
 *   - An unplayed set is `null`; 0 is a score (match 801295: 25-0). An unplayed match has null winner, loser, set
 *     counts and points (2164's 818038). No match holds a fourth set; the fields run to `_score_five`, and a 3-0
 *     is three sets all played under scoring method 2 (2164's 824778).
 *   - A pool match carries tracking labels too when its seats come from an earlier round (801294).
 *   - A team row has no age-group field (its `event_division_id`, and the code's `G16`); a row with no code also
 *     has null `region`, `state`, `club_team_id` and `event_registration_id` (2164's 271806).
 *   - The events list leaves `schedulerEventProfile` out (the key is absent); `events/<id>` carries it and no
 *     `venues`.
 *   - `is_published` is not the visibility flag (§1.18): the event's and the round's
 *     `is_result_lookup_public_view_enabled` are.
 *   - A roster (`scheduler-teams/<id>/roster`) is an object of `players` (`first_name`, `last_name`,
 *     `uniform_number`) and `staff` (names and positions); only the players' two names are read (§1.17).
 *
 * Dropped on purpose (the plan's list; none is copied, whatever asks): a match's four officials' slots
 * (`officials_position_*`: an id and a user id each); a roster's `staff`; `is_published`; a team's `club_team_id`
 * (the club's slot for an age group, other players a season later: nothing may join on it; the roster fetch still
 * reads a listed-twice team once by it, from the raw rows, within one event). No call here reads the registration
 * list, which holds a phone number and user ids.
 *
 * Not read yet (no one decided to drop these; the pull request that needs one adds it): a team's
 * `starting_seed_number` and `final_finish_position_number` (both filled on a finished event, and the only finish a
 * tournament with no league standings may give), its `region`, `state`, `event_registration_id` and two free-text
 * notes; a match's `is_locked`, `scheduler_scoring_method_id`, `_match_set_losses`, its scoresheet and match-order
 * fields and every work-team field but the team's id; a player's `uniform_number`.
 *
 * Typed as read: a declared field that is missing or of another type fails the read (a ZodError), so the source's
 * drift stops a refresh instead of writing a guess. Typed from finished events, on the rows the captures were cut
 * from; an unfinished event may hold nulls not yet seen, and the first read of a whole event (the event file's
 * fetch) widens a field when one is.
 *
 * Build-only (tests/build-only-boundary.test.ts): no page or Worker bundle loads this module.
 */

import { z } from 'zod';

import type { HttpClient } from './http';

const API = 'https://tm2sign.com/api/public';

/** The zone every row states; the NCVA's events are Pacific, and `filter[date]` takes the Pacific day. */
export const TM2_TIME_ZONE = 'America/Los_Angeles';
/** The NCVA's company id: its events are `events?filter[company_id]=11`. */
export const NCVA_COMPANY_ID = 11;
/** What an unpaged `scheduler-matches` answers at most: its first 100 rows, with nothing to say there are more. */
export const UNPAGED_MATCH_ROWS = 100;
/** No filtered list read so far is longer (the 2026 league's matches are 89 pages): past this, the filter was not read. */
export const MAX_PAGES = 500;

const fail = (message: string): never => {
  throw new Error(`tm2sign: ${message}`);
};

/** An id or a page number: a positive safe integer, or the address is not built (`what` names it, article and all). */
function id(n: number, what: string): number {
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

// ---------------------------------------------------------------- addresses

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

/** A team row's roster: its players' names and jerseys, and its staff. */
export function rosterUrl(teamId: number): string {
  return `${API}/scheduler-teams/${id(teamId, 'a team id')}/roster`;
}

/** Exactly the addresses lib/players/club-rosters.ts's `TM2_TEAM` accepts. */
const ROSTER_ADDRESS = /^https:\/\/tm2sign\.com\/api\/public\/scheduler-teams\/(\d+)\/roster$/;

/** The team's row id out of a roster address (`rosterUrl`'s inverse), or null for any other address. */
export function rosterTeamId(url: string): number | null {
  const m = ROSTER_ADDRESS.exec(url);
  return m ? Number(m[1]) : null;
}

/** "G16RROCK2NC" → 16: the age a girls' USAV team code starts with; null for no code or any other form. */
export function usavAge(code: string | null | undefined): number | null {
  const m = /^G(\d{2})/.exec(code ?? '');
  return m ? Number(m[1]) : null;
}

// ---------------------------------------------------------------- paging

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
 * that moved between pages, an empty page before the last, a list longer than MAX_PAGES, and a read whose rows
 * are not the `total` the source counts.
 */
export async function readPaged(urlOf: (page: number) => string, get: (url: string) => Promise<unknown>): Promise<unknown[]> {
  const rows: unknown[] = [];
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
    rows.push(...answer.rows);
    if (page >= counted.lastPage) break;
  }
  if (rows.length !== counted.total) fail(`${urlOf(1)} gave ${rows.length} rows of the ${counted.total} it counts`);
  return rows;
}

/**
 * One call's body, parsed. `http` is the caller's client (HttpClient: its User-Agent, pacing and retries). An
 * answer that is not JSON fails with the address: a filter the API does not take is redirected to the home page,
 * which the client returns as a success.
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
      `${url} did not answer JSON (${res.contentType ?? 'no content type'}, from ${res.url}): a filter the API does not take is sent to the home page`,
    );
  }
}
