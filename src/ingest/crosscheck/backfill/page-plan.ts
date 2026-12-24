/**
 * Rule 8, the request budget: the few si.com team pages that cover what the statewide scoreboards did not. An item no
 * page covers waits for the next run.
 */

import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { TeamSlug } from '../../../model/ids';
import { eligibleItems, type EligibleItem } from './eligible';
import type { BackfillInput } from './types';

/** Rule 8: team-games pages per run, beyond the statewide scoreboards. */
export const BACKFILL_TEAM_PAGE_CAP = 8;

export interface BackfillPlan {
  eligible: EligibleItem[];
  /** Team-games pages to read, greedy set-cover order. */
  teamPagesNeeded: TeamSlug[];
  /** Eligible items neither the scoreboard nor the chosen pages cover (past the cap, or no si.com page known). They wait for the next run. */
  deferred: EligibleItem[];
}

/**
 * Rule 8: eligible items not covered by the scoreboard rows → a greedy set cover of team-games pages
 * (the page covering most uncovered (pair, date) items first, ties by slug), at most `cap` pages.
 * Only teams with a recorded si.com page are candidates.
 */
export function planBackfill(
  input: Omit<BackfillInput, 'sblive' | 'previous' | 'earlier' | 'sbliveFailed'>,
  scoreboardCovers: (pairKey: string, date: string) => boolean,
  cap: number = BACKFILL_TEAM_PAGE_CAP,
): BackfillPlan {
  const eligible = eligibleItems(input.games, input.unmatched, input.today, input.moves);
  const uncovered = eligible.filter((i) => !scoreboardCovers(i.pairKey, i.date));
  const remaining = new Map<string, EligibleItem[]>();
  for (const i of uncovered) {
    const key = `${i.pairKey}|${i.date}`;
    const list = remaining.get(key);
    if (list) list.push(i);
    else remaining.set(key, [i]);
  }
  const fetchable = (slug: string) => Boolean(getTeamBySlug(slug)?.external.sbliveGamesUrl);
  const pages: TeamSlug[] = [];
  while (remaining.size > 0 && pages.length < cap) {
    const counts = new Map<string, number>();
    for (const key of remaining.keys()) {
      for (const slug of key.split('|')[0].split('~')) {
        if (fetchable(slug)) counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
    }
    const best = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    if (!best) break;
    pages.push(best[0]);
    for (const key of [...remaining.keys()]) {
      if (key.split('|')[0].split('~').includes(best[0])) remaining.delete(key);
    }
  }
  return { eligible, teamPagesNeeded: pages, deferred: [...remaining.values()].flat() };
}
