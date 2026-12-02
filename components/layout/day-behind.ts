/**
 * The day-behind stamp: `<html data-day-behind>` once the reader's clock is past the snapshot's own Pacific day.
 *
 * The site's "today" is the snapshot's day (lib/data.ts getToday), never the clock, so every page in a build agrees
 * with the data it shows. A build only happens when a refresh commits, though, and a refresh that fails (or never
 * runs: GitHub skipped every scheduled refresh on 2026-12-02) leaves the last build up. Without this, the morning
 * after, the Scores page would still call yesterday "Today" and say "No games today." about it.
 *
 * Like the festival notice's over-stamp (components/festival/follow-script.ts), the build bakes in ONE instant, the
 * Pacific midnight that ends the snapshot's day, and a blocking head script compares the reader's clock with it
 * before first paint. app/globals.css then does the rest: the date bar's "Today" becomes the weekday, the Scores
 * view's today-only copy gives way to its dated form, and the notice in components/schedule/DayBehindNotice.tsx
 * shows. Server-rendered text never changes, so nothing hydrates differently.
 */

import { datesAtLocal, shiftDateKey } from '../../lib/format';

export const DAY_BEHIND_ATTR = 'data-day-behind';

/** The instant (ms) the snapshot's Pacific day `today` ('YYYY-MM-DD') ends: the next day's Pacific midnight. */
export function dayEndsAt(today: string): number {
  const { dateUtc, isTimeTba } = datesAtLocal(shiftDateKey(today, 1), '00:00');
  const ms = Date.parse(dateUtc);
  if (isTimeTba || !Number.isSafeInteger(ms)) throw new Error(`day-behind: no Pacific midnight after ${today}`);
  return ms;
}

/**
 * The head script: stamps DAY_BEHIND_ATTR when the reader's clock is at or past `endsMs` (dayEndsAt). A page loaded
 * before then sets one timer for that instant and checks again whenever the tab is shown, so a tab left open across
 * midnight turns too, even when sleep or a background tab delayed the timer. A whole number, so nothing but digits is
 * interpolated; no `<`, like the other head scripts.
 */
export function dayBehindScript(endsMs: number): string {
  if (!Number.isSafeInteger(endsMs)) throw new Error(`day-behind: ${endsMs} is not an instant in ms`);
  return (
    `(function(){var E=${endsMs};function c(){try{Date.now()>=E&&document.documentElement.setAttribute('${DAY_BEHIND_ATTR}','')}catch(e){}}` +
    `c();try{var t=E-Date.now();t>0&&setTimeout(c,t);document.addEventListener('visibilitychange',c)}catch(e){}})();`
  );
}
