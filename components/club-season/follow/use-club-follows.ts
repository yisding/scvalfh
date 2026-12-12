'use client';

import { useCallback } from 'react';

import { UNAVAILABLE, notifyStore, readStored, useIsHydrated, useStoredValue, writeStored } from '../../prefs/local-store';
import { CLUB_FOLLOW_ATTR, CLUB_FOLLOW_KEY, CLUB_FOLLOW_MAX, CLUB_FOLLOW_RESTAMP, parseClubFollows, withFollow } from './follow-script';

/**
 * The followed club teams (DESIGN §41.8), the client half: read through the site's one storage layer
 * (components/prefs/local-store.ts: try/catch everywhere, `storage` events from other tabs), written storage FIRST (when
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
  /** Replace the whole list (the "Your teams" page's pruning); false, changing nothing, when storage is unavailable. */
  replace: (list: readonly string[]) => boolean;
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

  const set = useCallback((aliases: readonly string[], on: boolean) => {
    const stored = readStored(CLUB_FOLLOW_KEY);
    if (stored === UNAVAILABLE) return false;
    const next = withFollow(parseClubFollows(stored), aliases, on);
    return next === null ? false : writeFollows(next);
  }, []);

  const replace = useCallback((list: readonly string[]) => readStored(CLUB_FOLLOW_KEY) !== UNAVAILABLE && writeFollows(list), []);

  return { follows, ready, available, full: follows.length >= CLUB_FOLLOW_MAX, set, replace };
}
