import { dateSpan, dateWithYear, monthDay, parseLocal, shortDate } from '../../core/dates';
import { EN_DASH } from '../../core/words';

/**
 * Two dates as one span of words, wider than src/core/dates.ts `dateSpan` ('Nov 26–28'), which has no year. They differ
 * on purpose: a heading's facts are tight, a calendar's row sets its dash between two whole dates and spaces it, and a
 * sentence says "to", which a screen reader reads out. Every date is a 'YYYY-MM-DD' key, first day first.
 */

const yearOf = (day: string) => day.slice(0, 4);

/** A heading's: 'Nov 26–28, 2026'; 'Apr 18, 2026' for one day; across a year, 'Dec 12, 2026–Jan 18, 2027'. */
export function datesWithYear(start: string, end: string): string {
  if (yearOf(start) !== yearOf(end)) return `${dateWithYear(start)}${EN_DASH}${dateWithYear(end)}`;
  return `${dateSpan(start, end)}, ${yearOf(start)}`;
}

/** The club calendar's short span, for a note: 'May 23–25, 2026', 'Apr 12 – May 10, 2026'. */
export function calendarSpan(start: string, end: string | null): string {
  if (end === null || end === start) return dateWithYear(start);
  if (yearOf(start) !== yearOf(end)) return `${dateWithYear(start)} ${EN_DASH} ${dateWithYear(end)}`;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${dateSpan(start, end)}, ${yearOf(start)}`;
  return `${monthDay(start)} ${EN_DASH} ${dateWithYear(end)}`;
}

/**
 * The club calendar's "when", with its weekdays: 'Sat Dec 5 – Sun Dec 6, 2026', 'Sun Dec 28, 2026 – Sat Jan 3, 2027'.
 */
export function calendarDays(start: string, end: string | null): string {
  if (end === null || end === start) return `${shortDate(start)}, ${yearOf(start)}`;
  const last = `${shortDate(end)}, ${yearOf(end)}`;
  if (yearOf(start) !== yearOf(end)) return `${shortDate(start)}, ${yearOf(start)} ${EN_DASH} ${last}`;
  return `${shortDate(start)} ${EN_DASH} ${last}`;
}

/**
 * In a sentence, with the year: 'Jan 10 to May 10, 2026'; the year of each end when they differ; one day as 'Jan 10,
 * 2026'.
 */
export function datesInWords(first: string, last: string): string {
  if (first === last) return dateWithYear(first);
  return `${yearOf(first) === yearOf(last) ? monthDay(first) : dateWithYear(first)} to ${dateWithYear(last)}`;
}

/** In a sentence about this season, without the year: 'Oct 30 to 31', 'Oct 30 to Nov 1' across months. */
export function daysInWords(first: string, last: string): string {
  const [a, b] = [parseLocal(first), parseLocal(last)];
  return `${monthDay(first)} to ${a.month === b.month ? b.day : monthDay(last)}`;
}
