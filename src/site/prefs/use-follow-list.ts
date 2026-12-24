'use client';

import { parseFollowList, FOLLOW_MAX, type FollowList } from './follow-list';
import { UNAVAILABLE, notifyStore, readStored, useIsHydrated, useStoredValue, writeStored } from './local-store';

/**
 * A followed list (follow-list.ts), the browser half: read through the site's one storage layer (local-store.ts:
 * try/catch everywhere, `storage` events from other tabs), written storage FIRST (when that throws nothing else happens
 * and the caller says so in words, as usePinnedTeam does), then the list's `<html>` attribute is restamped (the
 * stylesheet's only input) and every subscriber re-reads.
 */
export interface FollowListState {
  follows: readonly string[];
  /** false during SSR and the hydrating render, so a control never shows a guessed state. */
  ready: boolean;
  /** false when localStorage threw. */
  available: boolean;
  /** Whether the list is at FOLLOW_MAX: following one more is refused. */
  full: boolean;
}

function stamp(list: readonly string[], { attr, restamp: restampName }: FollowList): void {
  try {
    const restamp = (window as unknown as Record<string, unknown>)[restampName];
    if (typeof restamp === 'function') {
      (restamp as () => void)();
      return;
    }
    const html = document.documentElement;
    if (list.length > 0) html.setAttribute(attr, list.join(' '));
    else html.removeAttribute(attr);
  } catch {
    /* no DOM */
  }
}

/** Write the list: storage, then `<html>`, then subscribers. */
function writeFollowList(store: FollowList, list: readonly string[]): boolean {
  if (!writeStored(store.key, list.length > 0 ? list.join(' ') : null)) return false;
  stamp(list, store);
  // writeStored notified before the stamp; notify again so subscribers read the new attribute.
  notifyStore();
  return true;
}

/**
 * Read the stored list now, change it and write the result, so an entry another tab stored after this tab last rendered
 * is in the list `change` sees and is not dropped. False, changing nothing, when storage is unavailable or `change`
 * returns null. What is written is the parsed list, so a malformed entry is left out of it.
 */
export function updateFollowList(store: FollowList, change: (stored: readonly string[]) => readonly string[] | null): boolean {
  const stored = readStored(store.key);
  if (stored === UNAVAILABLE) return false;
  const next = change(parseFollowList(stored, store.entry));
  return next !== null && writeFollowList(store, next);
}

export function useFollowList(store: FollowList): FollowListState {
  const ready = useIsHydrated();
  const raw = useStoredValue(store.key);
  const available = raw !== UNAVAILABLE;
  const follows = available ? parseFollowList(raw, store.entry) : [];
  return { follows, ready, available, full: follows.length >= FOLLOW_MAX };
}
