/**
 * Dates and clock times. Every one the site shows is America/Los_Angeles (DESIGN §10.11).
 *
 * `Game.dateLocal` is ALREADY naive America/Los_Angeles school time, so the formatters below do pure string and integer
 * arithmetic on it and never construct a Date from it. That matters: `new Date('2026-09-29T16:00:00')` is parsed in the
 * RUNNING MACHINE's zone, which would make the build machine's TZ leak into the HTML. Intl.DateTimeFormat with
 * `timeZone: 'America/Los_Angeles'` is used for the one thing that genuinely is an instant, converting
 * `snapshot.fetchedAt` (ISO UTC) into a local date, by `zonedParts`.
 *
 * Client-safe: no import but the zone.
 */

import { TIME_ZONE } from './time-zone';
import { EN_DASH } from './words';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAYS_LONG = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
] as const;

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Split a naive local timestamp or a plain date key. Throws on anything else. */
export function parseLocal(value: string): DateParts {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(value);
  if (!m) throw new Error(`format: not a local timestamp: ${value}`);
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
    hour: Number(m[4] ?? '0'),
    minute: Number(m[5] ?? '0'),
    second: Number(m[6] ?? '0'),
  };
}

/** 0 = Sunday. Computed through Date.UTC so no local zone can shift it. */
export function weekdayIndex(value: string): number {
  const { year, month, day } = parseLocal(value);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** 'Saturday' for a local date or timestamp. */
export function weekdayName(value: string): string {
  return WEEKDAYS_LONG[weekdayIndex(value)];
}

/**
 * Whole days since 1970-01-01 for a date key (a time suffix is ignored): integer arithmetic through
 * Date.UTC, so no local zone can shift it.
 */
export function dayNumber(dateKey: string): number {
  const { year, month, day } = parseLocal(dateKey);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/** Whole days from `a` to `b` (YYYY-MM-DD): negative when `b` is earlier. */
export function dayDiff(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

/** The date key `days` days after `dateKey` (before it when negative). */
export function shiftDateKey(dateKey: string, days: number): string {
  return new Date((dayNumber(dateKey) + days) * 86_400_000).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' — the URL key for /scores/[date] (DESIGN §1.1). */
export function isoDateKey(value: string): string {
  const { year, month, day } = parseLocal(value);
  return `${year}-${pad(month)}-${pad(day)}`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 'Tue Sep 29' */
export function shortDate(value: string): string {
  const p = parseLocal(value);
  return `${WEEKDAYS[weekdayIndex(value)]} ${MONTHS[p.month - 1]} ${p.day}`;
}

/** 'Sep 29' */
export function monthDay(value: string): string {
  const p = parseLocal(value);
  return `${MONTHS[p.month - 1]} ${p.day}`;
}

/** 'Tuesday, September 29' */
export function longDate(value: string): string {
  const p = parseLocal(value);
  return `${WEEKDAYS_LONG[weekdayIndex(value)]}, ${MONTHS_LONG[p.month - 1]} ${p.day}`;
}

/** 'Sep 29, 2026' */
export function dateWithYear(value: string): string {
  const p = parseLocal(value);
  return `${MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

/**
 * The five shapes a partial date takes in the hand-researched files (data/field-hockey/clubs.json's `asOf`,
 * src/domain/clubs/clubs-schema.ts `isAsOf`): a day, a month, a year, a season ("2025-26": the second year is
 * the first + 1) or a range of years ("2015-2018"). `YYYY-MM` is a month when MM is 01-12 and a
 * season otherwise, the order isAsOf reads it in; the two can only collide before 2012.
 */
export type PartialDateKind = 'day' | 'month' | 'year' | 'season' | 'range';

/** Which of the five shapes `value` is. Throws on anything else ("2025-27", "2025/26"). */
export function partialDateKind(value: string): PartialDateKind {
  if (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return 'day';
  if (/^\d{4}$/.test(value)) return 'year';
  const short = /^(\d{4})-(\d{2})$/.exec(value);
  if (short) {
    const [year, tail] = [Number(short[1]), Number(short[2])];
    if (tail >= 1 && tail <= 12) return 'month';
    if (tail === (year + 1) % 100) return 'season';
  }
  const range = /^(\d{4})-(\d{4})$/.exec(value);
  if (range && Number(range[1]) <= Number(range[2])) return 'range';
  throw new Error(`format: not a partial date: ${value}`);
}

/**
 * A partial date in words, pure string work like `dateWithYear`: 'Jul 8, 2026', 'Oct 2025',
 * '2025', '2025-26 season', '2015–2018' (an en dash between the years). Throws on any other shape.
 */
export function partialDate(value: string): string {
  switch (partialDateKind(value)) {
    case 'day':
      return dateWithYear(value);
    case 'month':
      return `${MONTHS[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`;
    case 'year':
      return value;
    case 'season':
      return `${value} season`;
    case 'range':
      return value.replace('-', EN_DASH);
  }
}

/** '4:00 PM' */
export function timeOfDay(value: string): string {
  const { hour, minute } = parseLocal(value);
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad(minute)} ${suffix}`;
}

/**
 * '5:30' — the clock face alone, for the narrow leading column of a dense row (DESIGN §3.3's
 * wireframe writes `5:30`, not `5:30 PM`). Every such row also carries the full `4:00 PM PT` in
 * its screen-reader sentence, and a scheduled game repeats it in the status label beside the
 * score, so the meridiem is never the only place the reader can find it.
 */
export function clockTime(value: string): string {
  const { hour, minute } = parseLocal(value);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad(minute)}`;
}

/** '4:00 PM PT' — every time on the site is labelled PT (DESIGN §10.11). */
export function timeOfDayPT(value: string): string {
  return `${timeOfDay(value)} PT`;
}

/**
 * A league config clock time ('HH:MM', a play-in or a tournament game): '11:00' → '11 AM',
 * '16:30' → '4:30 PM'. Unlike `timeOfDay`, whole hours drop their ':00'.
 */
export function leagueClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

/** '11 AM PT' — `leagueClock` labelled PT, as /playoffs prints it. */
export function leagueClockPT(hhmm: string): string {
  return `${leagueClock(hhmm)} PT`;
}

/**
 * One formatter for every call, made at the first. Each `Intl.DateTimeFormat` holds about 30 KB outside the JavaScript
 * heap, where the garbage collector does not count it: one per call left 200 MB behind each time a process of the build
 * loaded the snapshot.
 */
let losAngeles: Intl.DateTimeFormat | undefined;
function losAngelesFormat(): Intl.DateTimeFormat {
  return (losAngeles ??= new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }));
}

/** An ISO UTC instant, expressed in America/Los_Angeles. This is the only Intl use here. */
export function zonedParts(instantIso: string): DateParts {
  const at = new Date(instantIso);
  if (Number.isNaN(at.getTime())) throw new Error(`format: not an instant: ${instantIso}`);
  const found: Record<string, string> = {};
  for (const part of losAngelesFormat().formatToParts(at)) {
    if (part.type !== 'literal') found[part.type] = part.value;
  }
  return {
    year: Number(found.year),
    month: Number(found.month),
    day: Number(found.day),
    hour: Number(found.hour),
    minute: Number(found.minute),
    second: Number(found.second),
  };
}

/** An ISO UTC instant → the naive America/Los_Angeles timestamp for it. */
export function toLocalTimestamp(instantIso: string): string {
  const p = zonedParts(instantIso);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

/** An ISO UTC instant → 'YYYY-MM-DD' in America/Los_Angeles. This is how "today" is derived. */
export function localDateKey(instantIso: string): string {
  const p = zonedParts(instantIso);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** 'Tue Sep 29, 4:00 PM PT' for a snapshot stamp. */
export function formatStamp(instantIso: string): string {
  const local = toLocalTimestamp(instantIso);
  return `${shortDate(local)}, ${timeOfDayPT(local)}`;
}

/** Whole hours between two instants — drives the >36 h stale-snapshot state (DESIGN §7.15). */
export function hoursBetween(aIso: string, bIso: string): number {
  return Math.abs(new Date(bIso).getTime() - new Date(aIso).getTime()) / 3_600_000;
}

/**
 * si.com's instant → our naive local timestamp and UTC instant; 16:00 local when si.com gives no time.
 * Typed by shape (a si.com row's `dateIso` and `dateKey`) so this module never loads the si.com
 * scraper: src/ingest/crosscheck/backfill.ts builds an absent-fixture game with it and src/domain/levels/jv-merge.ts a
 * si.com-only JV game, the same way.
 */
export function datesOf(row: { dateIso: string; dateKey: string }): { dateLocal: string; dateUtc: string; dateKey: string; isTimeTba: boolean } {
  const hasTime = /T\d{2}:\d{2}/.test(row.dateIso);
  const instant = hasTime ? new Date(row.dateIso) : null;
  if (instant && !Number.isNaN(instant.getTime())) {
    const dateUtc = instant.toISOString().replace(/\.000Z$/, 'Z');
    const dateLocal = toLocalTimestamp(dateUtc);
    return { dateLocal, dateUtc, dateKey: dateLocal.slice(0, 10), isTimeTba: false };
  }
  const dateLocal = `${row.dateKey}T16:00:00`;
  // Pacific time is UTC-7 (PDT) or UTC-8 (PST); take whichever round-trips to 16:00 local.
  const dateUtc =
    [7, 8]
      .map((h) => new Date(Date.UTC(...ymd(row.dateKey), 16 + h)).toISOString().replace(/\.000Z$/, 'Z'))
      .find((iso) => toLocalTimestamp(iso) === dateLocal) ?? `${row.dateKey}T23:00:00Z`;
  return { dateLocal, dateUtc, dateKey: row.dateKey, isTimeTba: true };
}

/**
 * A Pacific wall-clock date and 'HH:MM' (a source that prints local times, like the San Diego Section's bracket
 * sheet) → the game's three date fields; a null time is time-TBA, stored at 16:00 local as datesOf stores it.
 */
export function datesAtLocal(dateKey: string, time: string | null): { dateLocal: string; dateUtc: string; dateKey: string; isTimeTba: boolean } {
  if (time === null) return datesOf({ dateIso: dateKey, dateKey });
  const [h, m] = time.split(':').map(Number);
  const dateLocal = `${dateKey}T${time}:00`;
  // Pacific time is UTC-7 (PDT) or UTC-8 (PST); take whichever round-trips to the wall clock.
  const dateUtc = [7, 8]
    .map((off) => new Date(Date.UTC(...ymd(dateKey), h + off, m)).toISOString().replace(/\.000Z$/, 'Z'))
    .find((iso) => toLocalTimestamp(iso) === dateLocal);
  // A wall-clock time that does not exist (the hour skipped when daylight time starts): no time is claimed.
  if (dateUtc === undefined) return datesOf({ dateIso: dateKey, dateKey });
  return { dateLocal, dateUtc, dateKey, isTimeTba: false };
}

/**
 * The UTC instant of a Pacific wall-clock timestamp (YYYY-MM-DDTHH:MM:00) somebody wrote down, which has to be a time
 * that exists: it throws on one that does not, where datesAtLocal claims no time.
 */
export function pacificToUtc(dateLocal: string): string {
  const at = datesAtLocal(dateLocal.slice(0, 10), dateLocal.slice(11, 16));
  if (at.dateLocal !== dateLocal) throw new Error(`no Pacific instant for ${dateLocal}`);
  return at.dateUtc;
}

function ymd(dateKey: string): [number, number, number] {
  const [y, m, d] = dateKey.split('-').map(Number);
  return [y, m - 1, d];
}

/**
 * An inclusive span of two date keys with an en dash: 'Oct 30–31' within a month,
 * 'Oct 30–Nov 1' across one, 'Oct 30' when both are the same day.
 */
export function dateSpan(first: string, last: string): string {
  const a = parseLocal(first);
  const b = parseLocal(last);
  if (a.year === b.year && a.month === b.month) {
    return a.day === b.day ? monthDay(first) : `${monthDay(first)}${EN_DASH}${b.day}`;
  }
  return `${monthDay(first)}${EN_DASH}${monthDay(last)}`;
}
