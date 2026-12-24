/**
 * When a tournament page may call a game "Live" (owner decision, 2026-12-03): only while the event's short refreshes
 * are running. In an import-free leaf, so the server components share the attribute names and a test drives the
 * clock without a browser.
 *
 * The pages are static and a refresh is a redeploy. During an event's game days the feed is re-read every 10 minutes
 * (src/domain/tournaments/event-crons.ts), so a game it has in progress is in progress, give or take those minutes. Outside
 * those hours nothing re-reads it until the next day, or ever once the event is over, and the last build would go on
 * calling that game live. So the live words ship hidden, each beside the words that stand without them, and
 * src/site/features/tournaments/event/FestivalLiveWindow.tsx stamps `<html data-fest-live>` while the reader's clock is inside one of
 * the event's refresh windows (shortRefreshWindows); app/globals.css shows one or the other. Without JavaScript, and
 * before or after the windows, no game is live: it reads as a game still to play.
 *
 *  - `data-fest-live-only`: shown only under the stamp ("Live", "Now", a game in progress's score);
 *  - `data-fest-live-off`: shown only without it ("Next").
 */

/** The `<html>` attribute stamped while the short refreshes are running. */
export const FEST_LIVE_ATTR = 'data-fest-live';
/** On an element shown only under FEST_LIVE_ATTR. */
export const FEST_LIVE_ONLY = { 'data-fest-live-only': '' } as const;
/** On an element shown only without FEST_LIVE_ATTR. */
export const FEST_LIVE_OFF = { 'data-fest-live-off': '' } as const;

/** [start, end) in ms, ascending: src/domain/tournaments/event-crons.ts shortRefreshWindows, as the client takes them. */
export type LiveWindow = readonly [start: number, end: number];

/** The longest one timer waits: a window further off than this is looked at again then (and whenever the tab is shown). */
export const LIVE_RECHECK_MS = 6 * 60 * 60_000;

/** Whether `now` is inside a window, and the next instant that changes (a window's start or end); null after the last. */
export function liveWindowState(windows: readonly LiveWindow[], now: number): { on: boolean; changesAt: number | null } {
  let on = false;
  let changesAt: number | null = null;
  for (const [start, end] of windows) {
    if (now >= start && now < end) on = true;
    for (const edge of [start, end]) if (edge > now && (changesAt === null || edge < changesAt)) changesAt = edge;
  }
  return { on, changesAt };
}

/** What the watch needs from the browser: passed in, so a test runs it in Node. */
export interface LiveWindowEnv {
  now: () => number;
  /** Stamp or clear FEST_LIVE_ATTR. */
  set: (on: boolean) => void;
  onVisible: (fn: () => void) => () => void;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
}

/**
 * Keep the stamp true to the clock: set it now, again at each window edge, and whenever the tab is shown again (a
 * timer in a sleeping tab is late). No timer is left once the last window is over. Returns the stop function, which
 * clears the stamp.
 */
export function watchLiveWindows(windows: readonly LiveWindow[], env: LiveWindowEnv): () => void {
  let timer: unknown = null;
  const check = () => {
    if (timer !== null) env.clearTimeout(timer);
    timer = null;
    const now = env.now();
    const { on, changesAt } = liveWindowState(windows, now);
    env.set(on);
    if (changesAt !== null) timer = env.setTimeout(check, Math.min(changesAt - now, LIVE_RECHECK_MS));
  };
  check();
  const off = env.onVisible(check);
  return () => {
    off();
    if (timer !== null) env.clearTimeout(timer);
    timer = null;
    env.set(false);
  };
}
