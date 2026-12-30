import { formatStamp, localDateKey } from '../../core/dates';
import { getFetchedAt } from '../../store/season/snapshot';
import { BUILD_INSTANT } from './build-instant';
import type { Updated } from './updated-store';

/**
 * '3:42 PM' when `at` is on `now`'s Pacific date, else 'Tue 9:12 PM'. Cut from formatStamp's 'Tue Sep 29, 4:00 PM PT', so
 * the two forms can never disagree.
 */
export function shortStamp(at: string, now: string): string {
  const long = formatStamp(at);
  const time = long.slice(long.indexOf(', ') + 2).replace(/ PT$/, '');
  if (localDateKey(at) === localDateKey(now)) return time;
  return `${long.slice(0, long.indexOf(' '))} ${time}`;
}

/** What `/updated.json` answers (app/updated.json): the snapshot's time in its two forms, written here so no browser formats a date. */
export const updated = (at: string = getFetchedAt(), now: string = BUILD_INSTANT): Updated => ({ at, short: shortStamp(at, now), long: formatStamp(at) });
