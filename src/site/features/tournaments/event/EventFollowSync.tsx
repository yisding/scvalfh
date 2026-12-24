'use client';

import { useEffect } from 'react';

import { updateFollowList } from '../../../prefs/use-follow-list';
import { FOLLOW_CONFIG, type FollowEventId } from './event-follow-script';
import { useEventFollows } from './use-event-follows';

/**
 * Drops followed slugs the event no longer has (a team withdrawn or renamed mid-event) from storage, so the
 * list never fills with ghosts and the hub's empty state comes back when nothing real is left. Rendered once, by
 * the event's layout, which passes the slugs: the head script cannot carry them (it runs on every page of the
 * site). Renders nothing.
 */
export function EventFollowSync({ knownSlugs, event }: { knownSlugs: readonly string[]; event: FollowEventId }) {
  const { follows, ready, available } = useEventFollows(event);
  const stale = ready && available && follows.some((s) => !knownSlugs.includes(s));
  // Writing to localStorage is the external-system sync an effect is for; no React state is set here.
  useEffect(() => {
    if (stale) updateFollowList(FOLLOW_CONFIG[event], (stored) => stored.filter((s) => knownSlugs.includes(s)));
  }, [stale, knownSlugs, event]);
  return null;
}

export default EventFollowSync;
