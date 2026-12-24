/**
 * The figures worked out from a player's totals: rates, percentages, and how far behind the totals are.
 */

import type { Game } from '../../model/game';

/**
 * Finals played after MaxPreps' "last updated" stamp: games the totals do not include yet. Both
 * stamps are naive local time in the same zone: on 2026-10-02 the finals at or before each team's
 * update matched MaxPreps' own games-played total on 9 of 10 teams (Palo Alto's total is one game
 * ahead of the snapshot). Compared whole, not by date, so a game later on the day of the update
 * counts (Santa Clara: updated 11:15, played at 16:00). Shared with the /leaders page, so both
 * pages say the same thing about the same team.
 */
export function gamesSinceUpdate(lastUpdated: string | null, games: readonly Game[]): number {
  const updatedAt = lastUpdated?.slice(0, 19) ?? null;
  if (!updatedAt) return 0;
  return new Set(
    games
      .filter((g) => g.status === 'final' && g.dateLocal.slice(0, 19) > updatedAt)
      .map((g) => g.contestId),
  ).size;
}

/** A per-game rate, or null where either half is missing or no game is counted. */
export function perGameRate(total: number | null | undefined, games: number | null | undefined): number | null {
  return typeof total === 'number' && typeof games === 'number' && games > 0 ? total / games : null;
}

/** Made over attempted as a percentage (0-100), or null where either is missing or nothing was attempted. */
export function shootingPercent(made: number | null | undefined, attempts: number | null | undefined): number | null {
  return typeof made === 'number' && typeof attempts === 'number' && attempts > 0 ? (made / attempts) * 100 : null;
}

/** Kills less errors over attempts, the hitting percentage volleyball prints to three places; null with no attempt. */
export function hittingPercent(kills: number | null | undefined, errors: number | null | undefined, attempts: number | null | undefined): number | null {
  return typeof kills === 'number' && typeof errors === 'number' && typeof attempts === 'number' && attempts > 0
    ? (kills - errors) / attempts
    : null;
}

/** Solo blocks plus half the block assists: MaxPreps' "total blocks", which a team's sheet adds up the same way. */
export function totalBlocks(solo: number | null | undefined, assists: number | null | undefined): number | null {
  if (typeof solo !== 'number' && typeof assists !== 'number') return null;
  return (solo ?? 0) + (assists ?? 0) / 2;
}
