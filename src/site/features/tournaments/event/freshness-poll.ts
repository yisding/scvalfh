/**
 * "New scores are in" (DESIGN §35.7): the poll behind src/site/features/tournaments/event/EventFreshness.tsx, in an
 * import-free leaf so a test can drive it without a browser.
 *
 * While the tab is visible the poll GETs STAMPS_URL every FRESHNESS_EVERY_MS with `cache: 'no-store'` (and once at once
 * when a hidden tab comes back), and compares its stamp of the event with the page's own. Different: it reports once and
 * stops. It does not start at all without a stamp of its own, stops when the answer has none for the event (it cannot
 * tell), and stops while the tab is hidden. Every error (offline at the fields) waits for the next turn.
 *
 * The stamp is of the results alone (src/domain/tournaments/results-stamp.ts), so it moves with the scores and with
 * nothing else: another sport's deploy, which changes every page's bytes and build id, leaves it alone.
 *
 * A file of its own, a few hundred bytes for every event, and not a page: it is asked for once a minute by every tab open
 * at the fields, on a phone. On Cloudflare it is a static file the Worker never sees (scripts/bundler/plain-files.ts), so
 * those requests are not counted against the free plan's 100,000 a day, which all five sites share.
 */

/** Every live event's stamp, by its base: `{"/tournaments/festival/2026": "42d46798"}` (app/tournaments/stamps.json). */
export const STAMPS_URL = '/tournaments/stamps.json';

/** Every minute while the tab is visible. */
export const FRESHNESS_EVERY_MS = 60_000;

/** What one poll found: the same scores, newer ones, or a list that does not have the event. */
export type FreshnessVerdict = 'same' | 'changed' | 'unknown';

export function freshnessVerdict(own: string, event: string, stamps: unknown): FreshnessVerdict {
  const theirs = typeof stamps === 'object' && stamps !== null ? (stamps as Record<string, unknown>)[event] : undefined;
  if (typeof theirs !== 'string') return 'unknown';
  return theirs === own ? 'same' : 'changed';
}

/** What the poll needs from the browser: passed in, so a test runs it in Node. */
export interface FreshnessEnv {
  fetch: (url: string, init: { cache: 'no-store' }) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
  visible: () => boolean;
  onVisibility: (fn: () => void) => () => void;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (id: unknown) => void;
}

/**
 * Start polling for the event at `event` (its base), whose page shows the scores `stamp` names; `onChange` runs once, when
 * a newer stamp is seen. Returns the stop function. Nothing starts when `stamp` is empty or the event is `complete`.
 */
export function pollFreshness(opts: {
  stamp: string;
  event: string;
  complete: boolean;
  onChange: () => void;
  env: FreshnessEnv;
}): () => void {
  const { stamp, event, complete, onChange, env } = opts;
  if (complete || !stamp) return () => {};
  let timer: unknown = null;
  let stopped = false;
  const pause = () => {
    if (timer !== null) env.clearInterval(timer);
    timer = null;
  };
  let unlisten = () => {};
  const stop = () => {
    stopped = true;
    pause();
    unlisten();
  };
  const check = async () => {
    try {
      const res = await env.fetch(STAMPS_URL, { cache: 'no-store' });
      if (!res.ok || stopped) return;
      const verdict = freshnessVerdict(stamp, event, await res.json());
      if (stopped || verdict === 'same') return;
      if (verdict === 'changed') onChange();
      stop();
    } catch {
      /* offline at the fields: try again next time */
    }
  };
  const start = () => {
    if (timer === null) timer = env.setInterval(() => void check(), FRESHNESS_EVERY_MS);
  };
  unlisten = env.onVisibility(() => {
    if (stopped) return;
    if (env.visible()) {
      void check();
      start();
    } else pause();
  });
  // No check on load: the page's own stamp is the baseline, so the first question is worth asking only later.
  if (env.visible()) start();
  return stop;
}
