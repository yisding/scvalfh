/**
 * When the scores were last read, from `/updated.json` (app/updated.json), for the page's stamps (UpdatedTime.tsx). An
 * import-free leaf, so a test can drive it without a browser.
 *
 * Asked for with every page, not once for a tab: after a refresh the next page comes from the new build while the
 * document around it stays (scripts/bundler/build-id.ts). Never while a page just sits there, whose scores are still the
 * old ones.
 */
export interface Updated {
  /** ISO UTC instant: `snapshot.fetchedAt`. */
  at: string;
  /** '3:42 PM', or 'Tue 9:12 PM' when that was not on the day of the build. */
  short: string;
  /** 'Tue Sep 29, 4:00 PM PT' */
  long: string;
}

export const UPDATED_URL = '/updated.json';

let known: Updated | null = null;
let asked: string | null = null;
const listeners = new Set<() => void>();

export const updatedNow = (): Updated | null => known;
export const notYet = (): Updated | null => null;

export function onUpdated(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Asks for `page`, a path: once for all of its stamps. An answer that comes when the reader is on the next page is left,
 * since that page has asked for its own. With no answer the stamps stay as they are, and may ask again.
 */
export function askUpdated(page: string): void {
  if (page === asked) return;
  asked = page;
  void fetch(UPDATED_URL)
    .then(async (res) => {
      if (!res.ok) throw new Error();
      const next = (await res.json()) as Updated;
      if (page !== asked || (next.at === known?.at && next.short === known.short)) return;
      known = next;
      for (const listener of listeners) listener();
    })
    .catch(() => {
      if (page === asked) asked = null;
    });
}
