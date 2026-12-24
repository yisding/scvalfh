'use client';

import { useCallback } from 'react';

import { updateFollowList, useFollowList, type FollowListState } from '../../../prefs/use-follow-list';
import { CLUB_FOLLOWS, withFollow } from './follow-script';

/** The followed club teams (DESIGN §41.8), the client half (src/site/prefs/use-follow-list.ts). */
export interface ClubFollows extends FollowListState {
  /**
   * Follow (`on`) or unfollow a team by its entries (`<season>/<slug>`), current first; returns false, changing
   * nothing, when storage is unavailable or full.
   */
  set: (aliases: readonly string[], on: boolean) => boolean;
  /**
   * Rewrite the list as stored when called (the "Your teams" page's pruning): `change` gets the stored list, read and
   * checked now, and returns the new one, or null to leave it; false, changing nothing, when storage is unavailable or
   * `change` returns null.
   */
  update: (change: (stored: readonly string[]) => readonly string[] | null) => boolean;
}

/** `update`, outside the hook: tests/site/features/club-season/club-follow.test.ts writes through it. */
export function updateFollows(change: (stored: readonly string[]) => readonly string[] | null): boolean {
  return updateFollowList(CLUB_FOLLOWS, change);
}

export function useClubFollows(): ClubFollows {
  const state = useFollowList(CLUB_FOLLOWS);
  const set = useCallback((aliases: readonly string[], on: boolean) => updateFollows((stored) => withFollow(stored, aliases, on)), []);
  return { ...state, set, update: updateFollows };
}
