/**
 * The figures worked out from a player's totals: rates, percentages, and how far behind the totals are.
 */

import type { Game } from '../../model/game';
import type { PlayerStatLine, TeamPlayerStats } from './player-stats-schema';
import { lineOf } from './season-lines';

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

/** A stat line's counts by key; a stat its team does not track is null, or absent. */
export type StatCounts = Readonly<Record<string, number | null | undefined>>;

/** What a percentage is worked out from: the counts that are of attempts, and the attempts. */
export interface Attempted {
  made: readonly string[];
  attempts: string;
}

export const FIELD_GOALS: Attempted = { made: ['fieldGoalsMade'], attempts: 'fieldGoalAttempts' };
export const THREE_POINTERS: Attempted = { made: ['threePointsMade'], attempts: 'threePointAttempts' };
export const FREE_THROWS: Attempted = { made: ['freeThrowsMade'], attempts: 'freeThrowAttempts' };
export const ATTACKS: Attempted = { made: ['kills', 'attackErrors'], attempts: 'attackAttempts' };

/**
 * A player's season line with `made` counted only over the games that have attempts. Some coaches enter a game's makes
 * and nobody's attempts, so a season's makes over its attempts would be of different games, and can pass 100%. The
 * team's box scores (`TeamPlayerStats.games`) say which games those are: what the player made in one comes off. Null
 * for a stat the line holds less of than those games do, since it is not of the same games then.
 */
export function overAttemptedGames(
  player: PlayerStatLine,
  team: Pick<TeamPlayerStats, 'players' | 'games'>,
  { made, attempts }: Attempted,
): StatCounts {
  const line: Record<string, number | null | undefined> = { ...player.field };
  const at = team.players.indexOf(player);
  if (at < 0) return line;
  for (const box of team.games ?? []) {
    const sum = (key: string) => box.players.reduce((n, l) => n + ((l.field as StatCounts | null)?.[key] ?? 0), 0);
    if (sum(attempts) > 0 || made.every((key) => sum(key) === 0)) continue;
    for (const own of box.players) {
      if (lineOf(team.players, own) !== at) continue;
      for (const key of made) {
        const left = (line[key] ?? 0) - ((own.field as StatCounts | null)?.[key] ?? 0);
        if (typeof line[key] === 'number') line[key] = left < 0 ? null : left;
      }
    }
  }
  return line;
}

/** Made over attempted as a percentage (0-100); null where either is missing, nothing was attempted, or more was made. */
export function shootingPercent(made: number | null | undefined, attempts: number | null | undefined): number | null {
  return typeof made === 'number' && typeof attempts === 'number' && attempts > 0 && made <= attempts ? (made / attempts) * 100 : null;
}

/**
 * Kills less errors over attempts, the hitting percentage volleyball prints to three places; null with no attempt, or
 * with fewer attempts than kills and errors, each of which is one.
 */
export function hittingPercent(kills: number | null | undefined, errors: number | null | undefined, attempts: number | null | undefined): number | null {
  return typeof kills === 'number' && typeof errors === 'number' && typeof attempts === 'number' && attempts > 0 && kills + errors <= attempts
    ? (kills - errors) / attempts
    : null;
}

/** Solo blocks plus half the block assists: MaxPreps' "total blocks", which a team's sheet adds up the same way. */
export function totalBlocks(solo: number | null | undefined, assists: number | null | undefined): number | null {
  if (typeof solo !== 'number' && typeof assists !== 'number') return null;
  return (solo ?? 0) + (assists ?? 0) / 2;
}
