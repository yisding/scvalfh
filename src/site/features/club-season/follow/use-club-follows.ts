'use client';

import { useCallback } from 'react';

import { UNAVAILABLE, notifyStore, readStored, useIsHydrated, useStoredValue, writeStored } from '../../../prefs/local-store';
import { CLUB_FOLLOW_ATTR, CLUB_FOLLOW_KEY, CLUB_FOLLOW_MAX, CLUB_FOLLOW_RESTAMP, parseClubFollows, withFollow } from './follow-script';

/**
 * The followed club teams (DESIGN §41.8), the client half: read through the site's one storage layer
 * (src/site/prefs/local-store.ts: try/catch everywhere, `storage` events from other tabs), written storage FIRST (when
 * that throws nothing else happens and the caller says so in words, as usePinnedTeam does), then `<html
 * data-club-follow>` is restamped (the stylesheet's only input) and every subscriber re-reads.
 *
 * `ready` is false during SSR and the hydrating render, so a control never shows a guessed state. A write stores the
 * parsed list, so an entry of another form (a bare slug, the first version's) is left out of it.
 */
export interface ClubFollows {
  follows: readonly string[];
  ready: boolean;
  /** false when localStorage threw. */
  available: boolean;
  /** Whether the list is at CLUB_FOLLOW_MAX: following one more team is refused. */
  full: boolean;
  /** Follow (`on`) or unfollow a team by its entries (`<season>/<slug>`), current first; returns false, changing nothing, when storage is unavailable or full. */
  set: (aliases: readonly string[], on: boolean) => boolean;
  /**
   * Rewrite the list as stored when called (the "Your teams" page's pruning): `change` gets the stored list, read and
   * checked now, and returns the new one, or null to leave it; false, changing nothing, when storage is unavailable or
   * `change` returns null.
   */
  update: (change: (stored: readonly string[]) => readonly string[] | null) => boolean;
}

function stamp(list: readonly string[]): void {
  try {
    const restamp = (window as unknown as Record<string, unknown>)[CLUB_FOLLOW_RESTAMP];
    if (typeof restamp === 'function') {
      (restamp as () => void)();
      return;
    }
    const html = document.documentElement;
    if (list.length > 0) html.setAttribute(CLUB_FOLLOW_ATTR, list.join(' '));
    else html.removeAttribute(CLUB_FOLLOW_ATTR);
  } catch {
    /* no DOM */
  }
}

/**
 * Read the stored list now, change it and write the result: what a write that rewrites the list uses, so an entry another
 * tab stored after this tab last rendered is in the list `change` sees (the first version of the pruning wrote back the
 * list as rendered, dropping such an entry: the pull request's review of item 5b). Exported for tests/site/features/club-season/club-follow.test.ts.
 */
export function updateFollows(change: (stored: readonly string[]) => readonly string[] | null): boolean {
  const stored = readStored(CLUB_FOLLOW_KEY);
  if (stored === UNAVAILABLE) return false;
  const next = change(parseClubFollows(stored));
  return next !== null && writeFollows(next);
}

/** Write the list: storage, then `<html>`, then subscribers. */
function writeFollows(list: readonly string[]): boolean {
  if (!writeStored(CLUB_FOLLOW_KEY, list.length > 0 ? list.join(' ') : null)) return false;
  stamp(list);
  // writeStored notified before the stamp; notify again so subscribers read the new attribute.
  notifyStore();
  return true;
}

export function useClubFollows(): ClubFollows {
  const ready = useIsHydrated();
  const raw = useStoredValue(CLUB_FOLLOW_KEY);
  const available = raw !== UNAVAILABLE;
  const follows = available ? parseClubFollows(raw) : [];

  const set = useCallback((aliases: readonly string[], on: boolean) => updateFollows((stored) => withFollow(stored, aliases, on)), []);

  return { follows, ready, available, full: follows.length >= CLUB_FOLLOW_MAX, set, update: updateFollows };
}
