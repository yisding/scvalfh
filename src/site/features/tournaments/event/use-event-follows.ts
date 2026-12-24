'use client';

import { useCallback } from 'react';

import { FOLLOW_MAX } from '../../../prefs/follow-list';
import { updateFollowList, useFollowList, type FollowListState } from '../../../prefs/use-follow-list';
import { FOLLOW_CONFIG, type FollowEventId } from './event-follow-script';

/** The followed teams of a live event (DESIGN §35), the client half (src/site/prefs/use-follow-list.ts). */
export interface EventFollows extends FollowListState {
  /** Add `slugs` (follow) or remove them; returns false, changing nothing, when storage is unavailable or full. */
  set: (slugs: readonly string[], on: boolean) => boolean;
}

/** The followed teams of one event (each event keeps its own list, event-follow-script.ts). */
export function useEventFollows(event: FollowEventId): EventFollows {
  const state = useFollowList(FOLLOW_CONFIG[event]);
  const set = useCallback(
    (slugs: readonly string[], on: boolean) =>
      updateFollowList(FOLLOW_CONFIG[event], (current) => {
        const next = on ? [...current, ...slugs.filter((s) => !current.includes(s))] : current.filter((s) => !slugs.includes(s));
        return next.length > FOLLOW_MAX ? null : next;
      }),
    [event],
  );
  return { ...state, set };
}
