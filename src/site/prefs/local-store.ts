'use client';

import { useSyncExternalStore } from 'react';

/**
 * What the site keeps in this browser, and the whole storage layer for it (see /about#a11y). Nothing here is ever
 * written by following a URL (DESIGN §15.3):
 *
 * - `scvalfh.theme`: the Light/Dark choice (theme-script.ts);
 * - `scvalfh.pinnedTeam`: the pinned team's slug (use-pinned-team.ts);
 * - `scvalfh.league`: the remembered league, an id or `'all'` (use-league.ts, prefs-script.ts), written by a home scope
 *   chip, a "Show <SHORT> here" button or pinning a team;
 * - `scvalfh.region`: `'norcal'` or `'socal'` (the same two modules; DESIGN §24.3), written by the region switcher
 *   and by remembering a league;
 * - followed teams (follow-list.ts), written by a Follow control: one list per live event in field hockey's build
 *   (`scvalfh.festivalTeams` and its siblings, src/site/features/tournaments/event/event-follow-script.ts) and
 *   `scvalfh.clubTeams` in volleyball's (src/site/features/club-season/follow/follow-script.ts). An event's pages and
 *   the "Your teams" page also drop entries of teams they no longer have.
 *
 * `useSyncExternalStore`, not `useState` + `useEffect`: the server snapshot is "nothing stored", so the first paint
 * matches the HTML with no flash and no hydration mismatch, and a change made in one tab reaches the others through
 * `storage`. EVERY access is inside try/catch: a private window, blocked site data or a quota error surfaces as
 * `UNAVAILABLE`, and the page stays correct without storage.
 */

/** A sentinel snapshot value meaning "localStorage threw". Never a legal stored value. */
export const UNAVAILABLE = '\0unavailable';

/**
 * Same-tab writes do not fire `storage`, so we fire our own event. `use-league` and
 * `use-pinned-team` also fire it after changing an `<html>` attribute, so every subscriber
 * re-reads in the same tick.
 */
const CHANGE_EVENT = 'scvalfh:storage';

/** Tell every subscriber to re-read (storage or the `<html>` stamp changed in this tab). */
export function notifyStore(): void {
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    /* no event API — nothing to notify */
  }
}

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return UNAVAILABLE;
  }
}

/** @returns false when storage is unavailable, so the caller can say so in words. */
export function writeStored(key: string, value: string | null): boolean {
  let ok = true;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    ok = false;
  }
  notifyStore();
  return ok;
}

/**
 * Subscribe to every store change: this tab's writes (`CHANGE_EVENT`) and other tabs' (`storage`).
 * `onStorage` runs first for a cross-tab event, so a caller can re-stamp `<html>` before the
 * subscribers re-read it.
 */
export function subscribeStore(
  onChange: () => void,
  onStorage?: (event: StorageEvent) => void,
): () => void {
  const storage = (event: StorageEvent) => {
    onStorage?.(event);
    onChange();
  };
  window.addEventListener('storage', storage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function subscribe(onChange: () => void): () => void {
  return subscribeStore(onChange);
}

const noopSubscribe = () => () => {};

/** false during SSR and the hydrating render, true afterwards. */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * The current stored value: `null` when unset (and during SSR), `UNAVAILABLE` when storage threw.
 */
export function useStoredValue(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readStored(key),
    () => null,
  );
}
