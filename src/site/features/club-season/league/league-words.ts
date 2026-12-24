/**
 * The words several league pages share: the read's stamp, the event's name, days and times in Pacific, and why an age
 * group has no standings. Pure.
 */
import { dateWithYear, longDate, monthDay, timeOfDayPT, toLocalTimestamp } from '../../../../core/dates';
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';

/** 'Dec 11, 2026, 11:12 PM PT': when the file was read. */
export function readStamp(fetchedAt: string): string {
  const local = toLocalTimestamp(fetchedAt);
  return `${dateWithYear(local)}, ${timeOfDayPT(local)}`;
}

/** The line every league page carries: 'Scores as of Dec 11, 2026, 11:12 PM PT, from the NCVA’s results on TM2Sign'. */
export function stampLine(fetchedAt: string): string {
  return `Scores as of ${readStamp(fetchedAt)}, from the NCVA’s results on TM2Sign`;
}

/** 'NCVA Girls Power League 2025-26': the event as a page names it. */
export function eventWords(entry: NcvaEventEntry): string {
  return `NCVA ${entry.info.title} ${entry.season}`;
}

/** '9:00 AM PT' */
export function startTime(start: string): string {
  return timeOfDayPT(toLocalTimestamp(start));
}

/** 'Saturday, January 31, 2026' for a Pacific day key. */
export function dayHeading(day: string): string {
  return `${longDate(`${day}T12:00:00`)}, ${day.slice(0, 4)}`;
}

/** 'Jan 10': a match's Pacific day, for a row of a round that is played on more than one. */
export function startDay(start: string): string {
  return monthDay(toLocalTimestamp(start));
}

/** Why an age group has no standings, in one wording for its page and its teams' pages: a round still hidden, or none. */
export function noStandingsWords(roundHidden: boolean): string {
  return roundHidden
    ? 'No standings yet: the NCVA publishes an age group’s standings only once every one of its rounds has public results.'
    : 'No standings: the NCVA has not published standings for this age group.';
}

export function datesWords(dates: readonly string[]): string | null {
  if (dates.length === 0) return null;
  const sorted = [...dates].sort();
  const first = dateWithYear(`${sorted[0]}T12:00:00`);
  const last = dateWithYear(`${sorted.at(-1)!}T12:00:00`);
  return first === last ? first : `${first} to ${last}`;
}
