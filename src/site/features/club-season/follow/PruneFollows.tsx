'use client';

import { useEffect } from 'react';

import { pruneFollows } from './follow-script';
import { useClubFollows } from './use-club-follows';

/** A card as the page carries it: `data-club-card` (the team's current entry) and `data-club-former` (its earlier ones). */
export interface PageCard {
  entry: string;
  former: string[];
}

/** The cards of the page, read from the DOM. */
function cardsOnPage(): PageCard[] {
  return [...document.querySelectorAll<HTMLElement>('[data-club-card]')].map((el) => ({
    entry: el.getAttribute('data-club-card') ?? '',
    former: (el.getAttribute('data-club-former') ?? '').split(' ').filter(Boolean),
  }));
}

/**
 * The effect's rule, with no hook and no DOM, so tests/site/features/club-season/club-follow.test.ts holds its gating: nothing is read or
 * written before the stored list has been read (`ready`) or when storage is unavailable; otherwise the list AS STORED
 * WHEN IT WRITES (`update`, the hook's read-change-write) is pruned against the page's cards and written back only when
 * that changes it. The first version pruned the list it rendered with, so a follow another tab stored between that
 * render and the effect was dropped (the pull request's review of item 5b). Returns whether it wrote.
 */
export function pruneOnPage(state: {
  ready: boolean;
  available: boolean;
  cards: () => readonly PageCard[];
  update: (change: (stored: readonly string[]) => readonly string[] | null) => boolean;
}): boolean {
  if (!state.ready || !state.available) return false;
  const cards = state.cards();
  return state.update((stored) => pruneFollows(stored, cards));
}

/**
 * Keeps the stored list to teams this build has (DESIGN §41.8), on the one page that holds every team's card: a stored
 * entry of a card's former slug becomes its current entry (in its own season: every entry carries one), one that names
 * no card is dropped (pruneFollows). It reads the cards from the page (`[data-club-card]`, with `data-club-former` for
 * the entries a team had) and not from props, so the page's HTML does not carry the list twice. Renders nothing. A page
 * with no card changes nothing.
 */
export function PruneFollows() {
  const { follows, ready, available, update } = useClubFollows();
  // The list is read again where it is written; `key` runs the effect again whenever the list changes (another tab's write too).
  const key = follows.join(' ');
  useEffect(() => {
    pruneOnPage({ ready, available, cards: cardsOnPage, update });
  }, [ready, available, key, update]);
  return null;
}

export default PruneFollows;
