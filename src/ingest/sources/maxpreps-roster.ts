/**
 * MaxPreps team ROSTER page — `https://www.maxpreps.com/<team path>/roster/` (SPEC §1.1j).
 *
 * There is no ghost-API roster endpoint (`team-roster/v1`, `roster/v1`, `team-roster/v2` all 404),
 * so the roster comes from the page's props (its `__NEXT_DATA__`, or, since MaxPreps moved the page to the App Router
 * in December 2026, the same `pageProps` in its flight stream: `flightRosterNextData`): `props.pageProps.athleteData` is an array of
 * 38-element POSITIONAL arrays — the same tuple encoding the schedule page uses (SPEC §1.1i), with
 * the same hazard: a column added upstream silently shifts every index after it, and a shifted
 * grade column would print the wrong year next to a player's name. It happened once: by 2026-11-12
 * MaxPreps had added `isClaimed` after `careerProfileId`, and every roster read failed on the length
 * check below, as it should, until the new list was recovered.
 *
 * The column names are MaxPreps' own. The page component does
 * `deserializeArray(GSSP_ROSTER_SERIALIZE_KEYS, athleteData)`, where the helper is
 * `for (i…) obj[KEYS[i]] = row[i]` and KEYS is the literal list reproduced in `ROSTER_KEYS` below: recovered
 * 2026-10-02 from build 77480dfe (chunk 1x2mehrsrg-g8.js, 37 keys) and again 2026-11-13 from build
 * 9db88398-95010d6e (chunk 0fl_-9l0zjx0n.js, both served from asset.maxpreps.io; 38 keys, the 37 in the same
 * order with `isClaimed` at index 30); see docs/DATA-SOURCES.md §1.1j. A row is decoded with the list
 * of its own length, the current one or the 2026-10 one (`ROSTER_LAYOUTS`), which every capture in
 * tests/fixtures/maxpreps is in; any other length throws. So this adapter is
 * pinned behind loud assertions, exactly as SPEC §1.1i prescribes for positional payloads: the row
 * length, the per-row school / season ids, and a row-by-row cross-check against the page's own
 * server-rendered `<table>` (`#`, `Player`, `Grade`, `Position`, `Height`) — the human-facing
 * rendering of the same rows. Any disagreement THROWS; nothing is ever written from a row this file
 * cannot prove it read correctly.
 *
 * Rows with `isDeleted === true` are dropped before anything else: the public table filters them
 * (`useRosterAthletes` → `.filter(a => !a.isDeleted)`) and `countData.athleteCount` excludes them.
 * One such row exists in the 2026-10-02 captures (Santa Clara, 17 rows / 16 shown).
 */

import { z } from 'zod';

import { htmlUnescape } from './http';
import { MaxPrepsError, NEXT_DATA_RE } from './maxpreps';
import { recaseNameParts } from '../../domain/names/confirmed-spellings';
import { SPORT_SEASON_ID, maxprepsJvTeamUrl, maxprepsLevelTeamUrl } from '../../catalog/sports/current-season';
import { isPlaceholderRow } from '../../domain/names/placeholder-name';
import { GRADE_CLASSES } from '../../domain/players/class-years';
import { type RosterPlayer, type TeamRoster } from '../../domain/players/roster-capture-schema';
import type { Team } from '../../model/team';

// ---------------------------------------------------------------- the positional map

/**
 * MaxPreps' `GSSP_ROSTER_SERIALIZE_KEYS`, verbatim and in order (build 9db88398-95010d6e, read 2026-11-13).
 * Index i of an athleteData row is the value of key i. The first 33 are the roster record's own fields;
 * 33–37 are server-computed display strings the table renders directly.
 */
export const ROSTER_KEYS = [
  'linkedAthlete', // 0
  'linkedParents', // 1
  'canStartChat', // 2
  'accountInformation', // 3
  'athleteId', // 4   per-SEASON athlete GUID (a player gets a new one each season)
  'firstName', // 5
  'lastName', // 6
  'classYear', // 7   grade: 9–12 (5–8 exist for middle school), null when blank
  'jersey', // 8   string: "00" and "21/88" occur
  'heightInches', // 9
  'heightFeet', // 10
  'weight', // 11
  'position1', // 12  F / M / D / G observed
  'position2', // 13
  'position3', // 14
  'hasStats', // 15
  'isCaptain', // 16  renders the Captain badge on the player's mugshot
  'isDeleted', // 17  soft-deleted: hidden from the public table, excluded from athleteCount
  'photoUrl', // 18
  'secondaryPhotoUrl', // 19
  'weightClass', // 20
  'isPlayerOfTheGame', // 21
  'isFemale', // 22  false even on girls' rosters — carries no meaning
  'bio', // 23
  'hasPhoto', // 24
  'rosterId', // 25  per-season roster-membership GUID
  'schoolId', // 26  == countData.teamId (MaxPreps keys a team by its school GUID)
  'sportSeasonId', // 27  == src/catalog/sports/current-season SPORT_SEASON_ID
  'sportSeasonName', // 28
  'careerProfileId', // 29  the STABLE person id; `?careerid=` in the URL is its short form
  'isClaimed', // 30  boolean; new in build 9db88398 (read 2026-11-13). Not read: asserted a boolean, to pin the shift
  'createdOn', // 31  when the roster row was created (naive local time) — not a modified stamp
  'canonicalUrl', // 32  absolute career URL
  'formattedPositions', // 33  position1..3 joined with ", " — exactly what the table prints
  'formattedName', // 34  `${firstName} ${lastName}`
  'formattedHeight', // 35  `5' 7"` (with a space) or ""
  'calculatedHeight', // 36  total inches, or null
  'formattedClassYear', // 37  "Fr." / "So." / "Jr." / "Sr." / ""
] as const;

export const ROSTER_ROW_LENGTH = ROSTER_KEYS.length; // 38

type RosterKey = (typeof ROSTER_KEYS)[number];

/**
 * The list before `isClaimed` (build 77480dfe, recovered 2026-10-02): the other 37 keys in the same order. Every
 * capture in tests/fixtures/maxpreps was taken in it, so it stays readable; MaxPreps no longer serves it.
 */
export const ROSTER_KEYS_2026_10: readonly RosterKey[] = ROSTER_KEYS.filter((k) => k !== 'isClaimed');

type Columns = Readonly<Record<RosterKey, number>>;
const columnsOf = (keys: readonly RosterKey[]): Columns =>
  Object.fromEntries(keys.map((k, i) => [k, i])) as Record<RosterKey, number>;

/** Named indices of the current list, derived from it so the two can never disagree. */
export const COL: Columns = columnsOf(ROSTER_KEYS);

/**
 * The two layouts a row may be in, by its length: the current one and the 2026-10 one. `isClaimed` has no
 * index in the 2026-10 layout (its entry there is never read). Any other length is drift.
 */
export const ROSTER_LAYOUTS: ReadonlyMap<number, Columns> = new Map([
  [ROSTER_KEYS.length, COL],
  [ROSTER_KEYS_2026_10.length, columnsOf(ROSTER_KEYS_2026_10)],
]);

/** The table header the cross-check expects, in order. Anything else is a redesign: stop. */
export const ROSTER_TABLE_HEADERS = ['#', 'Player', 'Grade', 'Position', 'Height'] as const;
/**
 * A sixth column some sports' roster tables carry after Height (boys basketball: Lynbrook and Los Altos,
 * read 2026-11-10). It is accepted and never read: this site does not publish a student's weight.
 */
export const ROSTER_TABLE_OPTIONAL_HEADER = 'Weight';

export type GradeClass = (typeof GRADE_CLASSES)[number];

/** `classYear` ↔ `formattedClassYear`, as rendered (from src/domain/players/class-years.ts GRADE_CLASSES). A 2026-27 senior is grade 12. */
export const GRADE_LABELS: Readonly<Record<number, GradeClass>> = Object.fromEntries(
  GRADE_CLASSES.map((label, i) => [i + 9, label]),
);

/** 8 → "8th", 1 → "1st": how MaxPreps labels a grade outside 9–12. */
function ordinal(n: number): string {
  const tens = Math.abs(n) % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[Math.abs(n) % 10] ?? 'th';
  return `${n}${suffix}`;
}

// ---------------------------------------------------------------- types

export interface RosterPage {
  teamId: string;
  canonicalUrl: string | null;
  /** MaxPreps' own count, which excludes soft-deleted rows. */
  athleteCount: number;
  staffCount: number;
  /**
   * Soft-deleted rows already removed. A "Player #4" row MaxPreps' stat entry created for a number
   * nobody is rostered under stays, under that name (src/domain/names/placeholder-name.ts; named in `warnings`).
   */
  players: RosterPlayer[];
  /** How many `isDeleted` rows were dropped. */
  deletedRows: number;
  warnings: string[];
}

/** One row of the server-rendered table, used only for the cross-check. */
export interface RosterTableRow {
  jersey: string | null;
  name: string;
  href: string | null;
  /**
   * Whether the name carries the "Claimed profile" badge (an icon and a visually hidden " Claimed profile"
   * after the name, inside its link; build 9db88398, read 2026-11-13). The name above never includes it.
   */
  claimed: boolean;
  gradeClass: string | null;
  position: string | null;
  height: string | null;
}

// ---------------------------------------------------------------- schemas

const CountDataSchema = z.looseObject({
  teamId: z.string(),
  sportSeasonId: z.string().nullable().optional(),
  athleteCount: z.number().int(),
  staffCount: z.number().int(),
});

const RosterPagePropsSchema = z.looseObject({
  canonicalUrl: z.string().nullable().optional(),
  schoolId: z.string().nullable().optional(),
  countData: CountDataSchema,
  athleteData: z.array(z.array(z.unknown())),
});

const RosterNextDataSchema = z.looseObject({
  props: z.looseObject({ pageProps: RosterPagePropsSchema }),
});

// ---------------------------------------------------------------- the App Router page (since December 2026)

/** One `self.__next_f.push([...])` script of an App Router page: React's flight stream, in chunks. */
const FLIGHT_PUSH_RE = /<script>self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g;
/** A flight row: a hex id, a colon and its JSON payload (other row kinds, "I[…]", "T…", do not start with "[" or "{"). */
const FLIGHT_ROW_RE = /^([0-9a-f]+):([[{][\s\S]*)$/;

const isRosterProps = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  typeof (v as Record<string, unknown>).countData === 'object' &&
  Array.isArray((v as Record<string, unknown>).athleteData) &&
  ((v as Record<string, unknown>).athleteData as unknown[]).every(Array.isArray);

/**
 * React's flight encoding escapes a string that starts with "$" as "$$"; any other "$" string is a reference
 * or a special value ("$undefined", "$D…", "$12:3:…"). In the roster's own data (countData and the rows) none
 * is expected, so one is drift and fails the page rather than being guessed at.
 */
function unflightValue(v: unknown, path: string, fail: (message: string) => never): unknown {
  if (typeof v === 'string') {
    if (!v.startsWith('$')) return v;
    if (v.startsWith('$$')) return v.slice(1);
    return fail(`the flight stream's ${path} holds ${JSON.stringify(v.slice(0, 40))}, a reference this parser does not follow`);
  }
  if (Array.isArray(v)) return v.map((x, i) => unflightValue(x, `${path}[${i}]`, fail));
  if (typeof v === 'object' && v !== null) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unflightValue(x, `${path}.${k}`, fail)]));
  }
  return v;
}

/**
 * The roster page's props on MaxPreps' App Router page (first seen 2026-12-12, when every roster read of that
 * day's refresh failed on the missing `__NEXT_DATA__`): the page no longer ships `__NEXT_DATA__`, and the same
 * `pageProps` (canonicalUrl, countData, athleteData in the 38-column layout, schoolId…) is the `pageProps` prop of
 * the page wrapper's element in the flight stream (`self.__next_f`). Returned in `__NEXT_DATA__`'s shape,
 * `{ props: { pageProps } }`, so the rest of the parser and every check it makes are unchanged; null when the page
 * has no flight stream. `countData` and `athleteData` are unescaped (`unflightValue`); the other props are
 * passed through as they are.
 */
export function flightRosterNextData(html: string, fail: (message: string) => never): unknown {
  let stream = '';
  let pushes = 0;
  for (const m of html.matchAll(FLIGHT_PUSH_RE)) {
    pushes += 1;
    let chunk: unknown;
    try {
      chunk = JSON.parse(m[1]) as unknown;
    } catch (err) {
      fail(`a self.__next_f chunk is not JSON: ${(err as Error).message}`);
    }
    if (Array.isArray(chunk) && chunk[0] === 1 && typeof chunk[1] === 'string') stream += chunk[1];
  }
  if (pushes === 0) return null;
  for (const line of stream.split('\n')) {
    const row = FLIGHT_ROW_RE.exec(line);
    if (!row || !line.includes('"athleteData"')) continue;
    let payload: unknown;
    try {
      payload = JSON.parse(row[2]) as unknown;
    } catch {
      continue;
    }
    // Depth-first, document order: the first object holding a real countData and athleteData is the page's.
    const stack: unknown[] = [payload];
    while (stack.length > 0) {
      const v = stack.pop();
      if (typeof v !== 'object' || v === null) continue;
      if (!Array.isArray(v)) {
        const pageProps = (v as Record<string, unknown>).pageProps;
        if (isRosterProps(pageProps)) {
          return {
            props: {
              pageProps: {
                ...pageProps,
                countData: unflightValue(pageProps.countData, 'countData', fail),
                athleteData: unflightValue(pageProps.athleteData, 'athleteData', fail),
              },
            },
          };
        }
      }
      const children = Array.isArray(v) ? v : Object.values(v);
      for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]);
    }
  }
  return fail('the flight stream (self.__next_f) has no pageProps with countData and athleteData');
}

// ---------------------------------------------------------------- helpers

export function rosterUrl(team: Team): string | null {
  const base = team.external.maxprepsTeamUrl;
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/roster/`;
}

/** The school's JV roster page, `<team URL>jv/roster/`: read with JV_SPORT_SEASON_ID (data/field-hockey/jv-rosters.json). */
export function jvRosterUrl(team: Pick<Team, 'external'>): string | null {
  const base = team.external.maxprepsTeamUrl;
  if (!base) return null;
  return `${maxprepsJvTeamUrl(base.replace(/\/+$/, ''))}roster/`;
}

/**
 * The school's freshman roster page, `<freshman team URL>roster/` (src/catalog/sports/current-season.ts maxprepsLevelTeamUrl): read with
 * FRESHMAN_SPORT_SEASON_ID (data/<sport>/freshman-rosters.json).
 */
export function freshmanRosterUrl(team: Pick<Team, 'external'>): string | null {
  const base = team.external.maxprepsTeamUrl;
  if (!base) return null;
  return `${maxprepsLevelTeamUrl(base.replace(/\/+$/, ''), 'freshman')}roster/`;
}

/**
 * The entry for a team no run has covered yet: nothing fetched, so nothing claimed (status
 * 'pending', no players, no counts). Built by scripts/refresh/fetch-rosters.ts for a team its `--leagues`
 * scope leaves out when the previous file held no row for it.
 */
export function pendingRoster(team: Team, url: string | null = rosterUrl(team)): TeamRoster {
  return {
    slug: team.slug,
    teamId: team.id,
    maxprepsTeamId: null,
    name: team.name,
    division: team.division,
    rosterUrl: url,
    status: 'pending',
    athleteCount: null,
    staffCount: null,
    players: [],
    deletedRows: 0,
    warnings: [],
    fetchedAt: null,
    error: null,
  };
}

/** `?careerid=6jijuu90hc0o8` → `6jijuu90hc0o8`. */
export function careerIdFromUrl(url: string | null): string | null {
  if (!url) return null;
  const m = /[?&]careerid=([^&#]+)/i.exec(url);
  return m ? m[1] : null;
}

/**
 * A career link with a student ID number taken out of its name part: `/athletes/00000000-smith/?careerid=…` →
 * `/athletes/smith/?careerid=…`. MaxPreps builds that part from the row's two names, so a school that uploads its list
 * with the ID where the first name goes (Silver Creek girls volleyball's JV, 2026-12-22) puts the number in every
 * link. `careerid` alone finds the page, so the link still works. Four digits or more, as in the names
 * (src/domain/names/confirmed-spellings.ts `withoutNoName`): "player-4" is MaxPreps' stand-in and stays.
 */
export function withoutStudentNumber(url: string | null): string | null {
  return url === null ? null : url.replace(/(\/athletes\/)\d{4,}-(?=[^/?#])/i, '$1').replace(/(\/athletes\/[^/?#]+?)-\d{4,}(?=[/?#]|$)/i, '$1');
}

const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
const int = (v: unknown): number | null =>
  typeof v === 'number' && Number.isInteger(v) ? v : null;
const collapse = (s: string): string =>
  htmlUnescape(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** The table's own empty markers: "" for a blank jersey / position, "-" for an unknown grade / height. */
const cell = (s: string): string | null => {
  const v = collapse(s);
  return v === '' || v === '-' ? null : v;
};
const urlPath = (u: string): string => u.replace(/^https?:\/\/[^/]+/i, '');

/**
 * A jersey cell or athleteData value, or null for what a coach types to mean "no number": any text with no letter or
 * digit in it (the table's own "-" for a blank one; ".", "#" and "-!" on Mills boys basketball JV, 2026-11) and a
 * spelled-out n/a ("n/a" and "na" on Lincoln boys basketball, "N/A" on Santa Cruz's JV, 2026-11), which the team page
 * would otherwise announce as "Number n/a". Applied to both sides of the table cross-check alike, so it still compares
 * what the coach typed. Every real number stays as typed: "00", "21/88", "#12", "GK", "Sub".
 */
export function jerseyOf(v: string | null): string | null {
  if (v === null) return null;
  // "Unknown", which MaxPreps' five-character jersey field keeps as "Unkno" (Priory boys basketball's stat-entry
  // "Player #Unknown", 2026-12-12), is no number either.
  return !/[\p{L}\p{N}]/u.test(v) || /^n\s*\.?\s*\/?\s*a\s*\.?$/i.test(v) || /^unkno(wn?)?$/i.test(v.trim()) ? null : v;
}

/**
 * The table's height cell against the player's heightFeet/heightInches. The table prints `5'7"`, but a
 * whole number of feet comes out as `6'0` with no inch mark (Mitty girls soccer, 2026-11-21: Layla
 * Tucakovic, heightFeet 6, heightInches 0), so the mark is optional when the inches are 0 and
 * required otherwise; feet and inches must still agree exactly.
 */
export function sameHeight(cell: string | null, p: Pick<RosterPlayer, 'height'>): boolean {
  if (cell === p.height) return true;
  // The inches as athleteData gives them, never derived from the total: 5'12" is not 6'0.
  if (cell === null || p.height === null || !/^\d+'0"$/.test(p.height)) return false;
  return cell === p.height.slice(0, -1);
}

/**
 * MaxPreps served a roster page for another sport season than the one asked for: the team has no page
 * for this season, so the URL falls through to one it does have (Castilleja girls JV soccer, 2026-11-16 on:
 * sportSeasonId f7cf4c8f-…, not this season's c586ce8b-…). The page's ids still name the right team.
 */
export class OtherSeasonRosterError extends MaxPrepsError {
  readonly teamId: string;
  readonly servedSportSeasonId: string;

  constructor(message: string, opts: { url: string; teamId: string; servedSportSeasonId: string }) {
    super(message, { url: opts.url });
    this.name = 'OtherSeasonRosterError';
    this.teamId = opts.teamId;
    this.servedSportSeasonId = opts.servedSportSeasonId;
  }
}

// ---------------------------------------------------------------- the rendered table

/**
 * The page's server-rendered roster table. Selectors are structural only (`th`, `td`, and the
 * `name` anchor class) — never the styled-components hashes (SPEC §1.1i).
 *
 * Returns null when the page has no table at all, which is what an empty roster renders.
 */
export function parseRosterTable(html: string): RosterTableRow[] | null {
  const table = /<table[\s>][\s\S]*?<\/table>/.exec(html);
  if (!table) return null;
  const headers = [...table[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => collapse(m[1]));
  const withWeight = headers.length === ROSTER_TABLE_HEADERS.length + 1 && headers[headers.length - 1] === ROSTER_TABLE_OPTIONAL_HEADER;
  const columns = withWeight ? headers.slice(0, -1) : headers;
  if (columns.join('|') !== ROSTER_TABLE_HEADERS.join('|')) {
    throw new MaxPrepsError(
      `roster table headers changed: [${headers.join(', ')}] — expected [${ROSTER_TABLE_HEADERS.join(', ')}]`,
      { url: 'roster-table' },
    );
  }
  const body = /<tbody[^>]*>([\s\S]*?)<\/tbody>/.exec(table[0]);
  const rows: RosterTableRow[] = [];
  for (const tr of (body ? body[1] : table[0]).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (tds.length === 0) continue; // the header row, when there is no <tbody>
    if (tds.length !== headers.length) {
      throw new MaxPrepsError(
        `roster table row has ${tds.length} cells, expected ${headers.length}`,
        { url: 'roster-table' },
      );
    }
    const anchor = /<a[^>]*class="[^"]*\bname\b[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/.exec(tds[1]);
    const inner = anchor ? anchor[2] : tds[1];
    // The badge is its own span whose whole text is "Claimed profile": cut exactly that span, never text.
    const badge = /<span[^>]*>\s*Claimed profile\s*<\/span>/;
    const claimed = badge.test(inner);
    rows.push({
      jersey: jerseyOf(cell(tds[0])),
      name: collapse(claimed ? inner.replace(badge, ' ') : inner),
      href: anchor ? htmlUnescape(anchor[1]) : null,
      claimed,
      gradeClass: cell(tds[2]),
      position: cell(tds[3]),
      height: cell(tds[4]),
    });
  }
  return rows;
}

// ---------------------------------------------------------------- the page

export interface ParseRosterOptions {
  /** The registry team's MaxPreps GUID; the page's own ids must agree. */
  expectedTeamId?: string;
  /** For error messages. */
  url?: string;
  /**
   * The MaxPreps sport season the page must be for: the varsity season (SPORT_SEASON_ID) unless
   * given. A JV roster page (`<team URL>jv/roster/`) is read with JV_SPORT_SEASON_ID.
   */
  sportSeasonId?: string;
}

/**
 * Decode one roster page. Throws `MaxPrepsError` on any sign of schema drift (row length, ids,
 * table header, or a table/array disagreement); returns warnings for the things that are merely
 * odd (a count that does not match, a duplicate id, a grade outside 9–12).
 */
export function parseRosterPage(page: string, opts: ParseRosterOptions = {}): RosterPage {
  // A byte MaxPreps itself could not decode reaches us as U+FFFD (El Camino SSF girls soccer, 2026-12-01:
  // "Fernandez\uFFFD", jerseys "7\uFFFD"): never part of a name or a number, so it is dropped before parsing.
  const html = page.replace(/\uFFFD/g, '');
  const url = opts.url ?? 'roster-page';
  const sportSeasonId = opts.sportSeasonId ?? SPORT_SEASON_ID;
  const fail = (message: string): never => {
    throw new MaxPrepsError(message, { url });
  };

  // The Pages Router page's `__NEXT_DATA__`, else (since 2026-12) the App Router page's flight stream.
  const m = NEXT_DATA_RE.exec(html);
  let raw: unknown;
  if (m) {
    try {
      raw = JSON.parse(m[1]) as unknown;
    } catch (err) {
      fail(`__NEXT_DATA__ is not JSON: ${(err as Error).message}`);
    }
  } else {
    raw = flightRosterNextData(html, fail);
    if (raw === null) fail('neither a __NEXT_DATA__ script tag nor a flight stream (self.__next_f) found');
  }
  const parsed = RosterNextDataSchema.safeParse(raw);
  if (!parsed.success) fail(`roster pageProps changed shape: ${parsed.error.issues[0]?.message ?? 'unknown'}`);
  const pp = parsed.data!.props.pageProps;
  const { countData, athleteData } = pp;

  const teamId = countData.teamId;
  if (pp.schoolId && pp.schoolId !== teamId) fail(`schoolId ${pp.schoolId} ≠ countData.teamId ${teamId}`);
  if (opts.expectedTeamId && teamId !== opts.expectedTeamId) {
    // The Presentation URL once served Los Gatos (SPEC §2.1): a wrong team here is the same bug.
    fail(`page is for team ${teamId}, expected ${opts.expectedTeamId}`);
  }
  if (countData.sportSeasonId && countData.sportSeasonId !== sportSeasonId) {
    // Another season only when the whole page says so: a row for any other season (this one included)
    // is a page that disagrees with itself, which is drift, never an empty roster. Every layout keeps
    // sportSeasonId at the same index.
    const rowSeasons = new Set(athleteData.map((row) => row[COL.sportSeasonId]));
    rowSeasons.delete(countData.sportSeasonId);
    if (rowSeasons.size > 0) {
      fail(
        `page is for sportSeasonId ${countData.sportSeasonId}, expected ${sportSeasonId}, and its athleteData rows ` +
          `name ${[...rowSeasons].map((s) => JSON.stringify(s)).join(', ')} too`,
      );
    }
    throw new OtherSeasonRosterError(`page is for sportSeasonId ${countData.sportSeasonId}, expected ${sportSeasonId}`, {
      url,
      teamId,
      servedSportSeasonId: countData.sportSeasonId,
    });
  }

  const warnings: string[] = [];
  const players: RosterPlayer[] = [];
  /** Each player's `isClaimed`, for the badge cross-check: null in the 2026-10 layout, which has no such column. */
  const claimedOf = new Map<RosterPlayer, boolean | null>();
  /**
   * Each player's grade as the table renders it, for the cross-check. It is the player's
   * `gradeClass`, except for a grade outside 9–12 (San Mateo's Brian Zamudio, 2026-12-12: classYear 8,
   * "8th"), which is stored as null while the table still shows its label.
   */
  const renderedGradeOf = new Map<RosterPlayer, string | null>();
  let deletedRows = 0;
  // Every row of a page is in one layout: the first row's.
  const layoutLength = athleteData[0]?.length ?? ROSTER_ROW_LENGTH;
  athleteData.forEach((row, i) => {
    const layout = ROSTER_LAYOUTS.get(row.length);
    if (!layout) {
      fail(
        `athleteData[${i}] has ${row.length} columns, expected ${ROSTER_ROW_LENGTH} ` +
          `(or ${ROSTER_KEYS_2026_10.length}, the 2026-10 layout) — the positional schema drifted`,
      );
    }
    if (row.length !== layoutLength) {
      fail(`athleteData[${i}] has ${row.length} columns but athleteData[0] has ${layoutLength} — one page, two layouts`);
    }
    const C = layout!;
    if (C === COL && typeof row[C.isClaimed] !== 'boolean') {
      fail(`athleteData[${i}].isClaimed is not a boolean — the positional schema drifted`);
    }
    if (row[C.schoolId] !== teamId) fail(`athleteData[${i}].schoolId is not the page's teamId`);
    if (row[C.sportSeasonId] !== sportSeasonId) fail(`athleteData[${i}].sportSeasonId is not the page's sportSeasonId`);
    if (typeof row[C.isDeleted] !== 'boolean') fail(`athleteData[${i}].isDeleted is not a boolean`);
    if (row[C.isDeleted] === true) {
      deletedRows += 1;
      return;
    }

    const firstName = str(row[C.firstName]);
    const lastName = str(row[C.lastName]);
    const fullName = str(row[C.formattedName]) ?? [firstName, lastName].filter(Boolean).join(' ');
    if (!fullName) fail(`athleteData[${i}] has no name`);

    const gradeRaw = row[C.classYear];
    let grade: number | null = null;
    if (typeof gradeRaw === 'number') {
      if (Number.isInteger(gradeRaw) && gradeRaw >= 9 && gradeRaw <= 12) grade = gradeRaw;
      else warnings.push(`${fullName}: classYear ${gradeRaw} is outside 9–12, stored as null`);
    } else if (gradeRaw !== null && gradeRaw !== undefined && gradeRaw !== '') {
      fail(`athleteData[${i}].classYear is not a number: ${JSON.stringify(gradeRaw)}`);
    }
    const label = str(row[C.formattedClassYear]);
    // A grade outside 9–12 is labelled with its ordinal ("8th"); anything else must be the 9–12 label, or nothing.
    const expected = grade !== null ? GRADE_LABELS[grade] : typeof gradeRaw === 'number' ? ordinal(gradeRaw) : null;
    if (label !== expected) {
      fail(`${fullName}: classYear ${JSON.stringify(gradeRaw ?? null)} and formattedClassYear ${JSON.stringify(label)} disagree`);
    }
    const gradeClass: GradeClass | null = grade === null ? null : GRADE_LABELS[grade];

    const positions = [row[C.position1], row[C.position2], row[C.position3]]
      .map(str)
      .filter((p): p is string => p !== null);
    const position = positions.length ? positions.join(', ') : null;
    const formatted = str(row[C.formattedPositions]);
    if (formatted !== position) fail(`${fullName}: positions ${JSON.stringify(positions)} but formattedPositions "${formatted}"`);

    const feet = int(row[C.heightFeet]);
    const inches = int(row[C.heightInches]);
    const height = feet === null ? null : `${feet}'${inches ?? 0}"`;
    const heightInches = feet === null ? null : feet * 12 + (inches ?? 0);
    const calculated = int(row[C.calculatedHeight]);
    if (calculated !== null && calculated !== heightInches) {
      fail(`${fullName}: calculatedHeight ${calculated} but heightFeet/heightInches give ${heightInches}`);
    }

    if (typeof row[C.isCaptain] !== 'boolean') fail(`${fullName}: isCaptain is not a boolean`);
    const careerUrl = str(row[C.canonicalUrl]);
    const player: RosterPlayer = {
      athleteId: str(row[C.athleteId]),
      rosterId: str(row[C.rosterId]),
      careerProfileId: str(row[C.careerProfileId]),
      careerId: careerIdFromUrl(careerUrl),
      firstName,
      lastName,
      fullName,
      // A coach who types "-" for a number means none: the table prints its own "-" for a blank one, so
      // either way the player has no jersey (Willow Glen boys basketball, 2026-11-13); so do "n/a" and the like.
      jersey: jerseyOf(str(row[C.jersey])),
      grade,
      gradeClass,
      positions,
      position,
      height,
      heightInches,
      isCaptain: row[C.isCaptain] as boolean,
      careerUrl,
      createdOn: str(row[C.createdOn]),
    };
    players.push(player);
    claimedOf.set(player, C === COL ? (row[C.isClaimed] as boolean) : null);
    renderedGradeOf.set(player, label);
  });

  // ---- the cross-check: the table is what a reader sees; the array must say the same thing.
  // Matched by career link, not by position: the table sorts by jersey (blanks first), so its
  // order differs from athleteData's on some teams (Mitty, 2026-10-02).
  const table = parseRosterTable(html);
  if (table === null) {
    if (players.length > 0) fail(`${players.length} athleteData rows but no rendered roster table`);
  } else {
    if (table.length !== players.length) {
      fail(`rendered table has ${table.length} rows, athleteData has ${players.length} undeleted rows`);
    }
    // One career link can sit on two rows: MaxPreps lists Huntington Beach's Valentina D'Angelo twice
    // (2026-10-06: one row "D'Angelo" Sr. F, one row "D'angelo" with no grade, both linking the same
    // career page, both rendered). A link therefore maps to its rows in table order, and a player takes
    // the unused one with her exact name first, else the first unused; the field checks below still
    // hold each pair to the same name, jersey, grade, position and height, and the duplicate career id
    // is reported as a warning (never merged, never dropped).
    const byHref = new Map<string, RosterTableRow[]>();
    const byName = new Map<string, RosterTableRow[]>();
    for (const t of table) {
      if (t.href) byHref.set(urlPath(t.href), [...(byHref.get(urlPath(t.href)) ?? []), t]);
      byName.set(t.name, [...(byName.get(t.name) ?? []), t]);
    }
    const used = new Set<RosterTableRow>();
    for (const p of players) {
      const linked = p.careerUrl ? (byHref.get(urlPath(p.careerUrl)) ?? []) : [];
      let t: RosterTableRow | undefined =
        linked.find((row) => !used.has(row) && row.name === p.fullName) ?? linked.find((row) => !used.has(row)) ?? linked[0];
      if (!t) t = (byName.get(p.fullName) ?? []).find((row) => !used.has(row));
      if (!t) fail(`${p.fullName} (${p.careerUrl ?? 'no link'}) is in athleteData but not in the rendered table`);
      if (used.has(t!)) fail(`${p.fullName}: two athleteData rows map to one table row`);
      used.add(t!);
      const mismatch = (what: string, a: string | null, b: string | null) =>
        fail(`${p.fullName}: ${what} is "${a}" in athleteData but "${b}" in the rendered table`);
      if (t!.name !== p.fullName) mismatch('name', p.fullName, t!.name);
      if (t!.jersey !== p.jersey) mismatch('jersey', p.jersey, t!.jersey);
      const rendered = renderedGradeOf.get(p) ?? null;
      if (t!.gradeClass !== rendered) mismatch('grade', rendered, t!.gradeClass);
      if (t!.position !== p.position) mismatch('position', p.position, t!.position);
      if (!sameHeight(t!.height, p)) mismatch('height', p.height, t!.height);
      // The badge is the rendered form of isClaimed, so it pins that column too (absent in the 2026-10 layout).
      const isClaimed = claimedOf.get(p) ?? false;
      if (t!.claimed !== isClaimed) {
        fail(`${p.fullName}: isClaimed is ${isClaimed} in athleteData but the rendered table ${t!.claimed ? 'shows' : 'has no'} a "Claimed profile" badge`);
      }
    }
  }

  if (deletedRows > 0) warnings.push(`dropped ${deletedRows} soft-deleted row${deletedRows === 1 ? '' : 's'} (isDeleted)`);
  if (countData.athleteCount !== players.length) {
    warnings.push(`MaxPreps counts ${countData.athleteCount} athletes but publishes ${players.length} rows`);
  }
  const seen = new Map<string, string>();
  for (const p of players) {
    const key = p.careerProfileId ?? p.careerId ?? p.athleteId;
    if (!key) continue;
    const prior = seen.get(key);
    if (prior) warnings.push(`duplicate career id ${key}: "${prior}" and "${p.fullName}"`);
    else seen.set(key, p.fullName);
  }

  // Only now, after the cross-check held MaxPreps' own spelling against its own table: a name part
  // MaxPreps printed as the word "null" is dropped, so its stat-entry stand-in reads "Player #4"
  // (src/domain/names/placeholder-name.ts). The row stays: the number played, and a name another source
  // gives it is filled from data/field-hockey/rosters-enrichment.json.
  const placeholders = players.filter(isPlaceholderRow);
  if (placeholders.length > 0) {
    warnings.push(
      `${placeholders.length} stat-entry placeholder row${placeholders.length === 1 ? '' : 's'} with no name on MaxPreps: ` +
        placeholders.map((p) => p.lastName).join(', '),
    );
  }

  return {
    teamId,
    canonicalUrl: pp.canonicalUrl ?? null,
    athleteCount: countData.athleteCount,
    staffCount: countData.staffCount,
    // Recased only now, for the same reason; and only now is a student ID taken out of a link, which the table's must match.
    players: players.map(withoutNullPart).map(recaseNameParts).map((p) => ({ ...p, careerUrl: withoutStudentNumber(p.careerUrl) })),
    deletedRows,
    warnings,
  };
}

/**
 * MaxPreps builds `formattedName` (and the table's name) as `${firstName} ${lastName}`, so a part the
 * coach left blank comes out as the word "null": "null Player #4" (2026-10). The name is then the part
 * that is there.
 */
export function withoutNullPart<P extends { firstName: string | null; lastName: string | null; fullName: string }>(p: P): P {
  if (p.firstName === null && p.lastName !== null && p.fullName === `null ${p.lastName}`) return { ...p, fullName: p.lastName };
  if (p.lastName === null && p.firstName !== null && p.fullName === `${p.firstName} null`) return { ...p, fullName: p.firstName };
  return p;
}
