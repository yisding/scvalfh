/**
 * The two keys every rule joins on: an unordered pair of registry teams, and a number of days.
 */

import { unorderedPairKey } from '../../../catalog/teams/team-keys';
import { dayDiff } from '../../../core/dates';
import type { Game, OfficialFixture } from '../../../model/game';

export function within(a: string, b: string, days: number): boolean {
  return Math.abs(dayDiff(a, b)) <= days;
}

export function gamePair(g: Pick<Game, 'home' | 'away'>): string | null {
  return g.home.slug && g.away.slug && g.home.slug !== g.away.slug ? unorderedPairKey(g.home.slug, g.away.slug) : null;
}

export function fixturePair(f: OfficialFixture): string | null {
  return f.homeSlug && f.awaySlug && f.homeSlug !== f.awaySlug ? unorderedPairKey(f.homeSlug, f.awaySlug) : null;
}
