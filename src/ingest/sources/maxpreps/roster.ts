/**
 * A MaxPreps team roster page → the team's players. There is no roster endpoint, so the rows come from the page's own
 * data (./roster-payload.ts), decoded by position (./roster-columns.ts).
 *
 * Nothing is written from a row this cannot prove it read correctly: the row length, the page's and every row's school
 * and season ids, the grade against its label, the height against its parts, and each row against the table the page
 * shows (./roster-table.ts). Any disagreement throws. A page for another season throws OtherSeasonRosterError, which
 * the caller may read as "no page for this season". Rows marked `isDeleted` are dropped first, as the page's own table
 * and count do. Held by tests/ingest/sources/maxpreps/roster.test.ts.
 */

import { SPORT_SEASON_ID } from '../../../catalog/sports/current-season';
import { recaseNameParts } from '../../../domain/names/recase-name';
import { GRADE_CLASSES } from '../../../domain/players/class-years';
import { type RosterPlayer, type TeamRoster } from '../../../domain/players/roster-capture-schema';
import { isPlaceholderRow } from '../../../domain/names/placeholder-name';
import type { Team } from '../../../model/team';
import { NEXT_DATA_RE } from './bootstrap';
import { MaxPrepsError } from './error';
import { rosterUrl } from './requests';
import { COL, ROSTER_KEYS_2026_10, ROSTER_LAYOUTS, ROSTER_ROW_LENGTH } from './roster-columns';
import { flightRosterNextData, RosterNextDataSchema } from './roster-payload';
import { checkAgainstTable, jerseyOf } from './roster-table';

export type GradeClass = (typeof GRADE_CLASSES)[number];

/** `classYear` ↔ `formattedClassYear`, as rendered (from src/domain/players/rosters-schema.ts GRADE_CLASSES). A 2026-27 senior is grade 12. */
export const GRADE_LABELS: Readonly<Record<number, GradeClass>> = Object.fromEntries(
  GRADE_CLASSES.map((label, i) => [i + 9, label]),
);

/** 8 → "8th", 1 → "1st": how MaxPreps labels a grade outside 9–12. */
function ordinal(n: number): string {
  const tens = Math.abs(n) % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[Math.abs(n) % 10] ?? 'th';
  return `${n}${suffix}`;
}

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

  checkAgainstTable(players, { claimedOf, renderedGradeOf }, html, fail);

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
