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

/** A rate per game, or per set; null where either half is missing or none is counted. */
export function perGameRate(total: number | null | undefined, games: number | null | undefined): number | null {
  return typeof total === 'number' && typeof games === 'number' && games > 0 ? total / games : null;
}

/** A stat line's counts by key; a stat its team does not track is null, or absent. */
export type StatCounts = Readonly<Record<string, number | null | undefined>>;

/**
 * A player's season line with `played` (games, or sets) counted only where the season counts `stat`: a box score whose
 * `stat` came off the season (`BoxScore.uncounted`) is a game the player was in and none of the total is of, so a rate
 * over it would be too low.
 */
export function overCountedGames(
  player: PlayerStatLine,
  team: Pick<TeamPlayerStats, 'players' | 'games'>,
  stat: string,
  played: 'gamesPlayed' | 'setsPlayed',
): StatCounts {
  const line = (player.field ?? {}) as StatCounts;
  const all = line[played];
  if (typeof all !== 'number') return line;
  const at = team.players.indexOf(player);
  let counted = all;
  for (const box of team.games ?? []) {
    if (!box.uncounted?.includes(stat)) continue;
    for (const own of box.players) {
      // A box score has no games-played column: being in it is the game.
      if (lineOf(team.players, own) === at) counted -= played === 'gamesPlayed' ? 1 : ((own.field as StatCounts | null)?.[played] ?? 0);
    }
  }
  return counted === all ? line : { ...line, [played]: counted };
}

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
 * A player's season line with `made` and `attempts` counted only over the games both were entered for. A coach can enter
 * what a player made in a game and not the attempts, for the whole team or for one player, so a season's makes over its
 * attempts would be of different games. A game whose own line has more made than attempted is one of those, and all of
 * the line comes off.
 *
 * The team's box scores (`TeamPlayerStats.games`) say which games those are. What the season has beside them is of games
 * with no box score here, and is taken for one more. Where that has more made than attempted, or less made than none,
 * nothing says which makes go with the attempts, so what was made is null and there is no percentage.
 */
export function overAttemptedGames(
  player: PlayerStatLine,
  team: Pick<TeamPlayerStats, 'players' | 'games'>,
  { made, attempts }: Attempted,
): StatCounts {
  const season = (player.field ?? {}) as StatCounts;
  const keys = [...made, attempts];
  const at = team.players.indexOf(player);
  if (at < 0 || keys.some((key) => typeof season[key] !== 'number')) return season;
  const countsIn = (line: StatCounts | null) => Object.fromEntries(keys.map((key) => [key, line?.[key] ?? 0]));
  const moreMade = (counts: Readonly<Record<string, number>>) => made.reduce((n, key) => n + counts[key], 0) > counts[attempts];
  const counted = countsIn(season);
  const elsewhere = countsIn(season);
  for (const box of team.games ?? []) {
    for (const own of box.players) {
      if (lineOf(team.players, own) !== at) continue;
      const game = countsIn(own.field as StatCounts | null);
      const left = moreMade(game);
      for (const key of keys) {
        elsewhere[key] -= game[key];
        if (left) counted[key] -= game[key];
      }
    }
  }
  const unmatched = moreMade(elsewhere) || made.some((key) => elsewhere[key] < 0);
  return { ...season, ...counted, ...(unmatched ? Object.fromEntries(made.map((key) => [key, null])) : {}) };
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
