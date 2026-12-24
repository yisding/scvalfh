/**
 * TM2Sign's public API as the NCVA's events use it (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build";
 * DATA-SOURCES §1.18 and §1.17): the address of every call the plan reads, how a list is paged, and the pure
 * normalization of its rows into plain typed values. scripts/refresh/fetch-club-rosters-ncva.mjs reads team lists and
 * rosters through it; the event file's fetch (pull request 3 of the plan) will read the rest. Nothing here opens a
 * connection: the two functions that read (`tm2signJson`, `readPaged`) are handed the caller's client, and
 * `pacedFetch` wraps the caller's fetch so every attempt, a retry too, starts a second after the one before.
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
 *   - A pool match carries tracking labels too when its seats come from an earlier round (801294). A first-round
 *     pool seat carries `null` or the string `Unavailable` (2164: 30 of the 100 matches on page 4, ids from
 *     825063, and 824778; `null` on pages 5 and 26); normalize gives null for both.
 *   - A team row has no age-group field (its `event_division_id`, and the code's `G16`); a row with no code also
 *     has null `region`, `state`, `club_team_id` and `event_registration_id` (2164's 271806).
 *   - The events list leaves `schedulerEventProfile` out (the key is absent); `events/<id>` carries it and no
 *     `venues`.
 *   - `is_published` is not the visibility flag (§1.18): the event's and the round's
 *     `is_result_lookup_public_view_enabled` are.
 *   - A roster (`scheduler-teams/<id>/roster`) is an object of `players` (`first_name`, `last_name`,
 *     `uniform_number`) and `staff` (names and positions); only the players' two names and number are read (§1.17).
 *
 * Dropped on purpose (the plan's list; none is copied, whatever asks): a match's four officials' slots
 * (`officials_position_*`: an id and a user id each); a roster's `staff`; `is_published`; a team's `club_team_id`
 * (the club's slot for an age group, other players a season later: nothing may join on it, and `normalize` never
 * gives it). Two readers still look at it within one event and write it nowhere: the roster fetch reads a
 * listed-twice team once by it, from the raw rows, and `teamClubSlots` gives it to scripts/refresh/fetch-ncva.ts, which
 * tells the two exceptions to "a code is a team" apart by it (DATA-SOURCES §1.18, "What identifies a team"). No
 * call here reads the registration list, which holds a phone number and user ids.
 *
 * Not read yet (no one decided to drop these; the pull request that needs one adds it): a team's
 * `starting_seed_number` and `final_finish_position_number` (both filled on a finished event, and the only finish a
 * tournament with no league standings may give), its `region`, `state`, `event_registration_id` and two free-text
 * notes; a match's `is_locked`, `scheduler_scoring_method_id`, `_match_set_losses`, its scoresheet and match-order
 * fields and every work-team field but the team's id.
 *
 * Typed as read: a declared field that is missing or of another type fails the read (a ZodError), so the source's
 * drift stops a refresh instead of writing a guess. Typed from finished events, on the rows the captures were cut
 * from; an unfinished event may hold nulls not yet seen, and the first read of a whole event (the event file's
 * fetch) widens a field when one is.
 *
 * Build-only (tests/architecture/build-only-boundary.test.ts): no page or Worker bundle loads this module.
 */

import { z } from 'zod';

import { type HttpClient, sleepReal } from './http';
import { recaseNameParts } from '../../domain/names/confirmed-spellings';

const API = 'https://tm2sign.com/api/public';

/** The zone every row states; the NCVA's events are Pacific, and `filter[date]` takes the Pacific day. */
export const TM2_TIME_ZONE = 'America/Los_Angeles';
/** The NCVA's company id: its events are `events?filter[company_id]=11`. */
export const NCVA_COMPANY_ID = 11;
/** What an unpaged `scheduler-matches` answers at most: its first 100 rows, with nothing to say there are more. */
export const UNPAGED_MATCH_ROWS = 100;
/** No filtered list read so far is longer (the 2026 league's matches are 89 pages): past this, the filter was not read. */
export const MAX_PAGES = 500;
/** The tracking label a seat that comes from nowhere sometimes carries instead of null (2164's 824778). */
const UNAVAILABLE_LABEL = 'Unavailable';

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

/** The team's row id out of a roster address (`rosterUrl`'s inverse), or null for any other address: src/domain/clubs/tm2-roster-address.ts, a leaf the pages may load. */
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

// ---------------------------------------------------------------- normalized values

/** An event (`events/<id>`). */
export interface Tm2Event {
  /** The source's event id (2136: the 2026 Power League). */
  id: number;
  /** Its name as the source gives it. */
  name: string;
  /** Its days as the source lists them (`event_dates`, YYYY-MM-DD, Pacific). */
  dates: string[];
  /** `schedulerEventProfile.is_result_lookup_public_view_enabled`, as read: results are public only while true. */
  resultsPublic: boolean;
}

/** An age group of an event ("16", "18 Championship", "18/17 League"): an `event-divisions` row. */
export interface Tm2Division {
  /** The age group's id (`event_division_id` on every other row). */
  id: number;
  /** Its name ("16 Championship"). */
  name: string;
  /** Its short name ("16"). */
  abbreviation: string;
  /** `division_dates`: the days it plays (YYYY-MM-DD, Pacific). */
  dates: string[];
  /** `view_order`, the source's own order of its age groups. */
  order: number;
}

/** A round of an age group ("League 1"): a `scheduler-rounds` row. */
export interface Tm2Round {
  /** The round's id. */
  id: number;
  /** The age group it is of. */
  divisionId: number;
  /** Its name ("Qualifier Round 1"). */
  name: string;
  /** Its short name ("R1"), the `R1` of a friendly label. */
  abbreviation: string;
  /** `round_order`. */
  order: number;
  /** The round's own `is_result_lookup_public_view_enabled`, as read. */
  resultsPublic: boolean;
  /** `is_league_standings_round`, as read: whether the round counts toward the league standings. */
  isLeagueStandingsRound: boolean;
}

/** A group of a round ("Group 1"): a `scheduler-groups` row. */
export interface Tm2Group {
  /** The group's id. */
  id: number;
  /** The round it is of. */
  roundId: number;
  /** The age group it is of. */
  divisionId: number;
  /** Its name ("Group 1"). */
  name: string;
  /** Its short name ("G1"). */
  abbreviation: string;
  /** `group_order`. */
  order: number;
}

/** A pool or a bracket of a group: a `scheduler-pool-brackets` row. */
export interface Tm2PoolBracket {
  /** The pool's or bracket's id (`scheduler_pool_bracket_id` on a match). */
  id: number;
  /** The group it is of. */
  groupId: number;
  /** The round it is of. */
  roundId: number;
  /** The age group it is of. */
  divisionId: number;
  /** `type`. */
  kind: 'pool' | 'bracket';
  /** Its name ("Pool 1", "Crossover Bracket 1"). */
  name: string;
  /** Its short name ("P1", "b1"). */
  abbreviation: string;
  /** `friendly_label` ("11R1G1P1"): what a tracking label points at. */
  label: string;
  /** `pool_bracket_order`. */
  order: number;
  /** `number_of_teams`. */
  teams: number;
  /** `is_all_pool_style_matches_completed`, as read: no rank is shown before it. */
  complete: boolean;
  /** `winner_finishes_position_number`, or null. */
  winnerFinishes: number | null;
}

/** A court of an event: a `scheduler-courts` row. */
export interface Tm2Court {
  /** The court's id (`scheduler_court_id` on a match). */
  id: number;
  /** Its name ("SMEC 16"). */
  name: string;
  /** Its short name ("CT 25"). */
  abbreviation: string;
  /** Its site (`schedulerCourtLocation`): a name only; the feed gives no city. */
  site: { id: number; name: string };
}

/** A team row: one team in one age group of one event (a `scheduler-teams` row). */
export interface Tm2Team {
  /** The row's id: one team in one age group of one event; the id in a roster's address and in every match. */
  id: number;
  /** The age group the row is entered in (`event_division_id`): the row has no age-group field of its own. */
  divisionId: number;
  /** Its name as the source gives it. */
  name: string;
  /** `club_name`. */
  club: string;
  /** The USAV code (`alternate_identifier`, "G16RROCK2NC"): the team within a season. Null where the row has none. */
  code: string | null;
  /** The age the code starts with (`usavAge`), or null. */
  age: number | null;
}

/** One seat of a match: position one or position two. */
export interface Tm2MatchSide {
  /** The team's row id, or null while the seat is not filled. */
  teamId: number | null;
  /** `_seed_number`, as given (801258's position two: 19). */
  seed: number | null;
  /** `_seed_root_number`, as given (801258's position two: 3, in a pool of three). */
  poolSeed: number | null;
  /**
   * Where the seat's team comes from ("16R3G1P1-1st", "16R3G1B1M1*W"): what a bracket is drawn from. Null where the
   * source gives none, or gives the placeholder `Unavailable`.
   */
  trackingLabel: string | null;
  /** `_match_set_wins`, or null before a result. */
  setsWon: number | null;
}

/** A match: a `scheduler-matches` row. */
export interface Tm2Match {
  /** The match's id. */
  id: number;
  /** The age group it is of. */
  divisionId: number;
  /** The round it is of. */
  roundId: number;
  /** The group it is of. */
  groupId: number;
  /** The pool or bracket it is of. */
  poolBracketId: number;
  /** `pool_bracket_type`. */
  kind: 'pool' | 'bracket';
  /** The court it is on. */
  courtId: number;
  /** Its start, an instant (UTC, `2026-01-31T16:00:00Z`). */
  start: string;
  /** Its end, an instant. */
  end: string;
  /** `friendly_label` ("16R1G1P1M1"). */
  label: string;
  /** Position one, then position two: the source's order; a club match has no host. */
  sides: [Tm2MatchSide, Tm2MatchSide];
  /** Each set played, in order, as [position one's points, position two's]: as many as the match holds, never assumed to be two or three. Empty before a result. 0 is a score. */
  sets: Array<[number, number]>;
  /** The winner's row id, or null before a result. */
  winnerTeamId: number | null;
  /** The loser's row id, or null before a result. */
  loserTeamId: number | null;
  /** `is_split`, as read. */
  isSplit: boolean;
  /** `is_tiebreaker`, as read. */
  isTiebreaker: boolean;
  /** The team that works (officiates) the match (`work_team_scheduler_team_id`): kept, shown by no page. */
  workTeamId: number | null;
}

/** One team's line of an age group's league standings. */
export interface Tm2Standing {
  /** The team's row id. */
  teamId: number;
  /** The team's `place`, as given; null where the source gives none. */
  place: number | null;
  /** Its total `league_score` (not always whole: 1341.75), as given; null where the source gives none. */
  leagueScore: number | null;
  /** Its finish in each round it played, by round id ascending; a round it did not play is absent. `leagueScore` is null outside a standings round. */
  rounds: Array<{ roundId: number; groupId: number; finish: number | null; leagueScore: number | null }>;
}

/** An age group's league standings (`event-divisions/<id>/league-standings`). */
export interface Tm2DivisionStandings {
  /** The age group. */
  divisionId: number;
  /** Its teams, by place (none last), then by row id. */
  rows: Tm2Standing[];
}

/**
 * One player of a roster: her two names as the roster spells them, trimmed, and recased where they were typed with no
 * case at all ("MURIEL HARRIS", "hannah wu": `recaseNameParts`, the rule a MaxPreps roster's names are read by), and
 * her number. Nothing else of a roster is read.
 */
export interface Tm2RosterPlayer {
  firstName: string;
  lastName: string;
  /** `uniform_number` (1 to 99 on the rosters read 2026-12-13); null when the roster gives none. */
  number: number | null;
}

/** What a whole read of one event holds: each call's body or rows, as parsed JSON. No roster: the event file holds none. */
export interface Tm2Raw {
  /** `events/<id>`. */
  event: unknown;
  /** `event-divisions`. */
  divisions: unknown;
  /** `scheduler-rounds`, every age group's rows together. */
  rounds: unknown;
  /** `scheduler-groups`, every page's rows. */
  groups: unknown;
  /** `scheduler-pool-brackets`, every row. */
  poolBrackets: unknown;
  /** `scheduler-courts`, every row. */
  courts: unknown;
  /** `scheduler-teams`, every row. */
  teams: unknown;
  /** `scheduler-matches`, every row. */
  matches: unknown;
  /** `league-standings`, by age group. */
  standings: ReadonlyArray<{ divisionId: number; rows: unknown }>;
}

/** A whole read of one event as plain typed values: every list by id, the standings by age group. */
export interface Tm2Normalized {
  event: Tm2Event;
  divisions: Tm2Division[];
  rounds: Tm2Round[];
  groups: Tm2Group[];
  poolBrackets: Tm2PoolBracket[];
  courts: Tm2Court[];
  teams: Tm2Team[];
  matches: Tm2Match[];
  standings: Tm2DivisionStandings[];
}

// ---------------------------------------------------------------- upstream shape
// Only the fields read are declared; required unless nullable. Typed from the rows the captures were cut from
// (tests/fixtures/tm2sign/README.md): a key none of them lacked is required, and a value none of them held null is
// not nullable, but where the plan says "or null" (a seat not yet filled, a match not yet played) it is allowed.

const int = z.number().int();
const nullableInt = int.nullable();
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const kind = z.enum(['pool', 'bracket']);

const EventSchema = z.looseObject({
  id: int,
  name: z.string().min(1),
  event_dates: z.array(isoDay),
  timezone: z.string(),
  schedulerEventProfile: z.looseObject({ event_id: int, is_result_lookup_public_view_enabled: z.boolean() }),
});

const DivisionSchema = z.looseObject({
  id: int,
  event_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  division_dates: z.array(isoDay),
  view_order: int,
});

const RoundSchema = z.looseObject({
  id: int,
  event_id: int,
  event_division_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  round_order: int,
  is_result_lookup_public_view_enabled: z.boolean(),
  is_league_standings_round: z.boolean(),
});

const GroupSchema = z.looseObject({
  id: int,
  event_id: int,
  scheduler_round_id: int,
  event_division_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  group_order: int,
});

const PoolBracketSchema = z.looseObject({
  id: int,
  event_id: int,
  scheduler_group_id: int,
  scheduler_round_id: int,
  event_division_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  friendly_label: z.string(),
  type: kind,
  number_of_teams: int,
  pool_bracket_order: int,
  is_all_pool_style_matches_completed: z.boolean(),
  winner_finishes_position_number: nullableInt,
});

const CourtSchema = z.looseObject({
  id: int,
  event_id: int,
  name: z.string().min(1),
  abbreviation: z.string(),
  schedulerCourtLocation: z.looseObject({ id: int, name: z.string().min(1) }),
});

const TeamSchema = z.looseObject({
  id: int,
  event_id: int,
  event_division_id: int,
  name: z.string().min(1),
  club_name: z.string(),
  alternate_identifier: z.string().nullable(),
});

const SET_NUMBERS = ['one', 'two', 'three', 'four', 'five'] as const;
const scoreFields = Object.fromEntries(
  (['one', 'two'] as const).flatMap((side) => SET_NUMBERS.map((n) => [`position_${side}_score_${n}`, nullableInt] as const)),
) as Record<`position_${'one' | 'two'}_score_${(typeof SET_NUMBERS)[number]}`, typeof nullableInt>;

const MatchSchema = z.looseObject({
  id: int,
  event_id: int,
  event_division_id: int,
  scheduler_round_id: int,
  scheduler_group_id: int,
  scheduler_pool_bracket_id: int,
  scheduler_court_id: int,
  start_time: int,
  end_time: int,
  timezone: z.string(),
  friendly_label: z.string(),
  pool_bracket_type: kind,
  is_split: z.boolean(),
  is_tiebreaker: z.boolean(),
  position_one_scheduler_team_id: nullableInt,
  position_two_scheduler_team_id: nullableInt,
  position_one_seed_number: nullableInt,
  position_two_seed_number: nullableInt,
  position_one_seed_root_number: nullableInt,
  position_two_seed_root_number: nullableInt,
  position_one_tracking_label: z.string().nullable(),
  position_two_tracking_label: z.string().nullable(),
  position_one_match_set_wins: nullableInt,
  position_two_match_set_wins: nullableInt,
  ...scoreFields,
  winning_scheduler_team_id: nullableInt,
  losing_scheduler_team_id: nullableInt,
  work_team_scheduler_team_id: nullableInt,
});

const StandingSchema = z.looseObject({
  team_id: int,
  place: nullableInt,
  league_score: z.number().nullable(),
  // PHP writes an empty map as `[]`: not seen, allowed.
  rounds: z.union([
    z.record(z.string(), z.looseObject({ group_id: int, finish: nullableInt, league_score: z.number().nullable() })),
    z.array(z.never()).length(0),
  ]),
});

// `players` is required: a team with no players answers `players: []`, so an answer without the list is not a roster.
const RosterSchema = z.looseObject({
  players: z.array(
    z.looseObject({
      first_name: z.string().nullable().optional(),
      last_name: z.string().nullable().optional(),
      // The kept copy's own limit (src/ingest/club-rosters/club-rosters.ts `number`): a larger one fails the read, not the file.
      uniform_number: z.number().int().min(0).max(999).nullable().optional(),
    }),
  ),
});

// ---------------------------------------------------------------- normalize

/** Unix seconds as the repository writes an instant: UTC, no milliseconds. */
function instant(seconds: number): string {
  return new Date(seconds * 1000).toISOString().replace(/\.000Z$/, 'Z');
}

/**
 * A list's rows, parsed, each of `eventId` and none listed twice, by id: the rule every list of one event is read by.
 * A row of another event is what a read of the unfiltered table gives.
 */
function eventRows<S extends z.ZodType<{ id: number; event_id: number }>>(what: string, schema: S, rows: unknown, eventId: number): Array<z.infer<S>> {
  const parsed = z.array(schema).parse(rows);
  const seen = new Set<number>();
  for (const row of parsed) {
    if (row.event_id !== eventId) fail(`${what} ${row.id} is of event ${row.event_id}, not ${eventId}: was the filter read?`);
    if (seen.has(row.id)) fail(`${what} ${row.id} is listed twice`);
    seen.add(row.id);
  }
  return [...parsed].sort((a, b) => a.id - b.id);
}

/** An event (`events/<id>`): its name, days and public flag. Fails on another time zone. */
export function normalizeEvent(raw: unknown): Tm2Event {
  const e = EventSchema.parse(raw);
  if (e.timezone !== TM2_TIME_ZONE) fail(`event ${e.id} is in ${e.timezone}, not ${TM2_TIME_ZONE}`);
  if (e.schedulerEventProfile.event_id !== e.id) fail(`event ${e.id}'s scheduler profile is of event ${e.schedulerEventProfile.event_id}`);
  return { id: e.id, name: e.name, dates: [...e.event_dates], resultsPublic: e.schedulerEventProfile.is_result_lookup_public_view_enabled };
}

/** An event's age groups (`event-divisions`), by id. */
export function normalizeDivisions(rows: unknown, eventId: number): Tm2Division[] {
  return eventRows('division', DivisionSchema, rows, eventId).map((d) => ({
    id: d.id,
    name: d.name,
    abbreviation: d.abbreviation,
    dates: [...d.division_dates],
    order: d.view_order,
  }));
}

/** An event's rounds (`scheduler-rounds`, every age group's together), by id, each flag as read. */
export function normalizeRounds(rows: unknown, eventId: number): Tm2Round[] {
  return eventRows('round', RoundSchema, rows, eventId).map((r) => ({
    id: r.id,
    divisionId: r.event_division_id,
    name: r.name,
    abbreviation: r.abbreviation,
    order: r.round_order,
    resultsPublic: r.is_result_lookup_public_view_enabled,
    isLeagueStandingsRound: r.is_league_standings_round,
  }));
}

/** An event's groups (`scheduler-groups`), by id. */
export function normalizeGroups(rows: unknown, eventId: number): Tm2Group[] {
  return eventRows('group', GroupSchema, rows, eventId).map((g) => ({
    id: g.id,
    roundId: g.scheduler_round_id,
    divisionId: g.event_division_id,
    name: g.name,
    abbreviation: g.abbreviation,
    order: g.group_order,
  }));
}

/** An event's pools and brackets (`scheduler-pool-brackets`), by id. */
export function normalizePoolBrackets(rows: unknown, eventId: number): Tm2PoolBracket[] {
  return eventRows('pool or bracket', PoolBracketSchema, rows, eventId).map((p) => ({
    id: p.id,
    groupId: p.scheduler_group_id,
    roundId: p.scheduler_round_id,
    divisionId: p.event_division_id,
    kind: p.type,
    name: p.name,
    abbreviation: p.abbreviation,
    label: p.friendly_label,
    order: p.pool_bracket_order,
    teams: p.number_of_teams,
    complete: p.is_all_pool_style_matches_completed,
    winnerFinishes: p.winner_finishes_position_number,
  }));
}

/** An event's courts (`scheduler-courts`), by id, each with its site's id and name. */
export function normalizeCourts(rows: unknown, eventId: number): Tm2Court[] {
  return eventRows('court', CourtSchema, rows, eventId).map((c) => ({
    id: c.id,
    name: c.name,
    abbreviation: c.abbreviation,
    site: { id: c.schedulerCourtLocation.id, name: c.schedulerCourtLocation.name },
  }));
}

/**
 * An event's team rows (`scheduler-teams`), by id: row id, age group, name, club and USAV code (an empty code is
 * none). A team in two age groups stays two rows. `club_team_id` is never read (header, "Dropped on purpose").
 */
export function normalizeTeams(rows: unknown, eventId: number): Tm2Team[] {
  return eventRows('team', TeamSchema, rows, eventId).map((t) => {
    const code = t.alternate_identifier === '' ? null : t.alternate_identifier;
    return { id: t.id, divisionId: t.event_division_id, name: t.name, club: t.club_name, code, age: usavAge(code) };
  });
}

const TeamSlotSchema = z.looseObject({ id: int, event_id: int, club_team_id: nullableInt });

/**
 * Each team row's `club_team_id` (null where the row has none), by row id: read only by scripts/refresh/fetch-ncva.ts, to
 * tell the two exceptions to "a code is a team" apart within one event (a code on two rows of one age group with
 * two of these ids is two teams; one id under two codes is one team the source lists twice). Never written to a
 * file, and never a key across events or seasons: the next season the same id is the club's team of that age
 * group with other players (header, "Dropped on purpose").
 */
export function teamClubSlots(rows: unknown, eventId: number): Map<number, number | null> {
  return new Map(eventRows('team', TeamSlotSchema, rows, eventId).map((t) => [t.id, t.club_team_id]));
}

/** A match's sets, one to five in order: a set is there when either side has points; one side alone, or a gap, fails. */
function setsOf(m: z.infer<typeof MatchSchema>): Array<[number, number]> {
  const sets: Array<[number, number]> = [];
  for (const [i, n] of SET_NUMBERS.entries()) {
    const one = m[`position_one_score_${n}`];
    const two = m[`position_two_score_${n}`];
    if (one === null && two === null) continue;
    if (one === null || two === null) return fail(`match ${m.id} has one side's points in set ${i + 1}`);
    if (sets.length !== i) return fail(`match ${m.id} has set ${i + 1} but not set ${i}`);
    sets.push([one, two]);
  }
  return sets;
}

/** A seat's tracking label as read, the placeholder `Unavailable` (a seat that comes from nowhere) as null. */
function trackingLabel(label: string | null): string | null {
  return label === UNAVAILABLE_LABEL ? null : label;
}

/**
 * An event's matches (`scheduler-matches`), by id: times as instants, both seats, every set's points as the match
 * holds them, winner, loser, flags as read, the tracking labels (the placeholder `Unavailable` as null) and the
 * work team's id. The officials' slots and `is_published` are never read. Fails on another time zone and on a set
 * with one side's points or after a missing one.
 */
export function normalizeMatches(rows: unknown, eventId: number): Tm2Match[] {
  return eventRows('match', MatchSchema, rows, eventId).map((m) => {
    if (m.timezone !== TM2_TIME_ZONE) fail(`match ${m.id} is in ${m.timezone}, not ${TM2_TIME_ZONE}`);
    const side = (p: 'one' | 'two'): Tm2MatchSide => ({
      teamId: m[`position_${p}_scheduler_team_id`],
      seed: m[`position_${p}_seed_number`],
      poolSeed: m[`position_${p}_seed_root_number`],
      trackingLabel: trackingLabel(m[`position_${p}_tracking_label`]),
      setsWon: m[`position_${p}_match_set_wins`],
    });
    return {
      id: m.id,
      divisionId: m.event_division_id,
      roundId: m.scheduler_round_id,
      groupId: m.scheduler_group_id,
      poolBracketId: m.scheduler_pool_bracket_id,
      kind: m.pool_bracket_type,
      courtId: m.scheduler_court_id,
      start: instant(m.start_time),
      end: instant(m.end_time),
      label: m.friendly_label,
      sides: [side('one'), side('two')],
      sets: setsOf(m),
      winnerTeamId: m.winning_scheduler_team_id,
      loserTeamId: m.losing_scheduler_team_id,
      isSplit: m.is_split,
      isTiebreaker: m.is_tiebreaker,
      workTeamId: m.work_team_scheduler_team_id,
    };
  });
}

/** An age group's league standings: by place (none last), then row id; each team's rounds by round id. */
export function normalizeStandings(rows: unknown, divisionId: number): Tm2DivisionStandings {
  id(divisionId, 'a division id');
  const parsed = z.array(StandingSchema).parse(rows);
  const seen = new Set<number>();
  const out = parsed.map((s): Tm2Standing => {
    if (seen.has(s.team_id)) fail(`standing of team ${s.team_id} is listed twice (division ${divisionId})`);
    seen.add(s.team_id);
    const rounds = Array.isArray(s.rounds)
      ? []
      : Object.entries(s.rounds).map(([key, r]) => ({
          roundId: /^[1-9]\d*$/.test(key) ? Number(key) : fail(`standing of team ${s.team_id} has a round ${key}, not a round id`),
          groupId: r.group_id,
          finish: r.finish,
          leagueScore: r.league_score,
        }));
    rounds.sort((a, b) => a.roundId - b.roundId);
    return { teamId: s.team_id, place: s.place, leagueScore: s.league_score, rounds };
  });
  out.sort((a, b) => (a.place ?? Number.POSITIVE_INFINITY) - (b.place ?? Number.POSITIVE_INFINITY) || a.teamId - b.teamId);
  return { divisionId, rows: out };
}

/**
 * A roster's players, in the roster's order: each name trimmed (none given reads as ''), a row with both names
 * blank left out, with her `uniform_number` where the roster gives one. A name typed in capitals or with none is
 * recased by the rule every roster's names are (src/domain/names/confirmed-spellings.ts `recaseNameParts`: one decision from the
 * two names together, so "Jessy DE CASTRO" is "Jessy De Castro" and "Anna de la Cruz" keeps its "de la"); a compare
 * reads names without case (`nameKey`), so no match changes with it. Its `staff` are never copied. A ZodError on an
 * answer that is not a roster: one with no `players` list (an empty team's is `[]`), so an error answered with a 200
 * is never written as a team with no players. Not part of `normalize`: only the roster fetch reads rosters.
 */
export function normalizeRoster(raw: unknown): Tm2RosterPlayer[] {
  const parsed = RosterSchema.parse(raw);
  return parsed.players
    .map((p) => ({ firstName: (p.first_name ?? '').trim(), lastName: (p.last_name ?? '').trim(), number: p.uniform_number ?? null }))
    .filter((p) => p.firstName !== '' || p.lastName !== '')
    .map(({ firstName, lastName, number }) => {
      const cased = recaseNameParts({ firstName, lastName, fullName: `${firstName} ${lastName}`.trim() });
      return { firstName: cased.firstName ?? '', lastName: cased.lastName ?? '', number };
    });
}

/**
 * A whole read of one event as plain typed values. Pure; throws `tm2sign: …` on a read it cannot give faithfully
 * (a row of another event, a row listed twice, a set with one side's points, another time zone), and a ZodError
 * on a field that is missing or of another type, so a refresh fails and the committed file stays as it was. What
 * the rows say of each other (a match's teams and pool exist, a team's rows share its code) is the event file's
 * schema to hold, not this function's.
 */
export function normalize(raw: Tm2Raw): Tm2Normalized {
  const event = normalizeEvent(raw.event);
  const seen = new Set<number>();
  const standings = raw.standings.map((s) => {
    if (seen.has(s.divisionId)) fail(`the standings of division ${s.divisionId} are given twice`);
    seen.add(s.divisionId);
    return normalizeStandings(s.rows, s.divisionId);
  });
  standings.sort((a, b) => a.divisionId - b.divisionId);
  return {
    event,
    divisions: normalizeDivisions(raw.divisions, event.id),
    rounds: normalizeRounds(raw.rounds, event.id),
    groups: normalizeGroups(raw.groups, event.id),
    poolBrackets: normalizePoolBrackets(raw.poolBrackets, event.id),
    courts: normalizeCourts(raw.courts, event.id),
    teams: normalizeTeams(raw.teams, event.id),
    matches: normalizeMatches(raw.matches, event.id),
    standings,
  };
}
