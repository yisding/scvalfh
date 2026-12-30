/**
 * The reader's day, once it is past the snapshot's: `<html data-day-behind data-day-ahead="k">`, k the whole days
 * the reader's Pacific date is past the snapshot's (1–7; 8 for more than a week).
 *
 * The site's "today" is the snapshot's day (src/store/season/snapshot.ts getToday), never the clock, so every page in a
 * build agrees with the data it shows. A build only happens when a refresh commits, though, and a refresh that fails
 * (or never runs: GitHub can skip its scheduled runs) leaves the last build up. Without this, the morning after, the
 * home page would still open on yesterday and call it "Today".
 *
 * A page that shows a day bakes in the Pacific midnights that start each of the next eight days (DST is the server's to
 * work out, not the reader's browser's) and, for each k, the latest game day in (snapshot day, snapshot day + k], the day
 * the reader most likely came for (DayAhead.tsx). The head script, the same on every page of every build, takes them
 * (`sxDay`), before the page is painted, and:
 *  - stamps the two attributes. app/globals.css does the rest: the date bar's and the calendar's "Today" moves from the
 *    snapshot's day to the reader's (cells carry `data-ahead-day`, src/site/features/schedule/DayNav.tsx), the
 *    snapshot's day reads as its weekday, the league schedule's Today chip hides;
 *  - on `/` and `/schedule` (today's view; `/schedule` alone while `/` is the club season's home,
 *    src/catalog/sports/home.ts), replaces the page with that game day's `/scores/<date>`. With no game day since the
 *    snapshot's (an off day), the snapshot's view stays, its "Today" relabelled;
 *  - catches a click on a link to `/` or `/schedule` (`/schedule` alone while `/` is the club season's home; the
 *    wordmark, the Scores tabs; a `#<date>` or query on it aside) and goes to the same day at once, where the page the
 *    click is on has the days. From any other page today's view opens, and goes there itself. A link that means the
 *    snapshot's own day (the date bar's cell, a "Next games" link) carries `data-keep-day` and is left alone, and so is
 *    Back.
 * A page reached by a client-side navigation runs no script of its own, so DayAheadNow.tsx hands it over: the days are
 * that page's, which can be of a newer build than the document around it (scripts/bundler/build-id.ts).
 * Server-rendered text never changes, so nothing hydrates differently. One timer for the next midnight, and a check
 * whenever the tab is shown again, keep an open tab's labels right (they never redirect it).
 */

import { datesAtLocal, dayDiff, shiftDateKey } from '../../../core/dates';

export const DAY_BEHIND_ATTR = 'data-day-behind';
export const DAY_AHEAD_ATTR = 'data-day-ahead';
/**
 * How many days past the snapshot's the date bar can still mark the reader's "Today" and today's score view follow it.
 */
export const AHEAD_DAYS = 7;

/** The instant (ms) the snapshot's Pacific day `today` ('YYYY-MM-DD') ends: the next day's Pacific midnight. */
export function dayEndsAt(today: string): number {
  const { dateUtc, isTimeTba } = datesAtLocal(shiftDateKey(today, 1), '00:00');
  const ms = Date.parse(dateUtc);
  if (isTimeTba || !Number.isSafeInteger(ms)) throw new Error(`day-behind: no Pacific midnight after ${today}`);
  return ms;
}

/** The Pacific midnights starting `today` + 1 … `today` + AHEAD_DAYS + 1, ascending. */
export function aheadMidnights(today: string): number[] {
  return Array.from({ length: AHEAD_DAYS + 1 }, (_, i) => dayEndsAt(shiftDateKey(today, i)));
}

/**
 * For k = 1 … AHEAD_DAYS, the latest game day in (`today`, `today` + k] (a day with a /scores/<date> page), or null
 * when there is none: where today's score view sends a reader whose Pacific date is `today` + k.
 */
export function aheadTargets(today: string, gameDates: readonly string[]): (string | null)[] {
  return Array.from({ length: AHEAD_DAYS }, (_, i) => {
    const until = shiftDateKey(today, i + 1);
    return [...gameDates].filter((d) => d > today && d <= until).sort().at(-1) ?? null;
  });
}

/**
 * How many days after the snapshot's day `today` the day `date` is, when it is one the reader's own "Today" can land on
 * before the build is replaced (1 … AHEAD_DAYS): a date bar or calendar cell's `data-ahead-day`. Else null.
 */
export function aheadOf(date: string, today: string): number | null {
  const k = dayDiff(today, date);
  return k >= 1 && k <= AHEAD_DAYS ? k : null;
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** What a page hands to `sxDay`, as JSON: the midnights, and the targets with 0 for none. Only whole numbers and 'YYYY-MM-DD' strings, each checked here. */
export function dayAheadData(midnights: readonly number[], targets: ReadonlyArray<string | null>): string {
  for (const ms of midnights) if (!Number.isSafeInteger(ms)) throw new Error(`day-behind: ${ms} is not an instant in ms`);
  for (const d of targets) if (d !== null && !DATE_KEY.test(d)) throw new Error(`day-behind: ${d} is not a date key`);
  return JSON.stringify([midnights, targets.map((d) => d ?? 0)]);
}

/** The script of a page that shows a day: its days, to the head script. */
export const dayAheadCall = (data: string): string => `sxDay.apply(0,${data})`;

/**
 * The head script (see the module comment); no `<`, like the other head scripts. `homeIsScores`
 * (src/catalog/sports/home.ts HOME_IS_SCORES) false drops the two `/` terms: while `/` is the club season's home it is not
 * today's score view, so neither it nor a link to it is sent to a later day.
 */
export function dayAheadScript(homeIsScores = true): string {
  const atHome = homeIsScores ? `p=='/'||` : '';
  const toHome = homeIsScores ? `r=='/'||` : '';
  return (
    // K: the next page is wanted as it is, reached by a link that means its own day, or by Back.
    `(function(){var d=document.documentElement,M=[],G=[],k=0,K=0,h;` +
    // k: how many of the midnights are past. The timer aims at the next one.
    `function c(){var t,j=0;try{t=Date.now()}catch(e){return}while(M.length>j&&t>=M[j])j++;` +
    `if(j!=k){k=j;try{if(j){d.setAttribute('${DAY_BEHIND_ATTR}','');d.setAttribute('${DAY_AHEAD_ATTR}',''+j)}` +
    `else{d.removeAttribute('${DAY_BEHIND_ATTR}');d.removeAttribute('${DAY_AHEAD_ATTR}')}}catch(e){}}` +
    `try{clearTimeout(h);if(M.length>j)h=setTimeout(c,M[j]-t)}catch(e){}}` +
    `function g(){return k&&G[k-1]||0}` +
    `window.sxDay=function(m,n){M=m;G=n;c();` +
    `try{var p=location.pathname;if(!K&&g()&&(${atHome}p=='/schedule'||p=='/schedule/'))location.replace('/scores/'+g()+location.hash)}catch(e){}};` +
    `try{document.addEventListener('visibilitychange',c);addEventListener('popstate',function(){K=1});` +
    `document.addEventListener('click',function(e){var a=e.target,t=g(),r;` +
    `if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;` +
    `a=a&&a.closest?a.closest('a[href]'):0;if(!a)return;K=a.closest('[data-keep-day]')?1:0;if(K||!t)return;` +
    // The path part only: an old `/schedule#<date>` link goes to the reader's day too.
    `r=a.getAttribute('target');if(r&&r!='_self')return;r=(a.getAttribute('href')||'').split(/[?#]/)[0];` +
    `if(${toHome}r=='/schedule'||r=='/schedule/'){e.preventDefault();e.stopPropagation();location.assign('/scores/'+t)}},true)}catch(e){}})();`
  );
}
