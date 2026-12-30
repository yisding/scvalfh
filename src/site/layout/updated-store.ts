/**
 * When the scores were last read, from `/updated.json` (app/updated.json), for the page's stamps (UpdatedTime.tsx). An
 * import-free leaf, so a test can drive it without a browser.
 *
 * Asked for whenever a page with a stamp appears, not once for a tab: after a refresh the next page comes from the new
 * build while the document around it stays (scripts/bundler/build-id.ts). Never while a page just sits there, whose
 * scores are still the old ones.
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
let asking = false;
const listeners = new Set<() => void>();

export const updatedNow = (): Updated | null => known;
export const notYet = (): Updated | null => null;

export function onUpdated(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The stamps of one page ask together, once. When there is no answer they stay as they are. */
export function askUpdated(): void {
  if (asking) return;
  asking = true;
  void fetch(UPDATED_URL)
    .then(async (res) => {
      const next = res.ok ? ((await res.json()) as Updated) : known;
      if (next?.at === known?.at && next?.short === known?.short) return;
      known = next;
      for (const listener of listeners) listener();
    })
    .catch(() => {})
    .finally(() => {
      asking = false;
    });
}
