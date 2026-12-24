/**
 * What a freshman file (data/<sport>/freshman.json) may hold, and which of its rows the site lists. It has the JV
 * file's shape (src/domain/levels/level-file-schema.ts), read from MaxPreps alone; src/store/levels/freshman.ts reads
 * it.
 */

import { FRESHMAN_SPORT_SEASON_ID } from '../../catalog/sports/current-season';
import type { Game } from '../../model/game';
import { JvFileSchema, type JvFile } from './level-file-schema';

/** The freshman file: the JV file's shape, read from MaxPreps alone, with this build's freshman season id. */
export const FreshmanFileSchema = JvFileSchema.refine((f) => f.sblive.length === 0, 'a freshman file holds no si.com rows')
  .refine((f) => f.teams.every((t) => t.sblive.status === 'unavailable'), 'si.com is unavailable for every freshman team')
  .refine((f) => f.sportSeasonId === FRESHMAN_SPORT_SEASON_ID, "the file was not read with this build's freshman season id");

export type FreshmanFile = JvFile;

/**
 * MaxPreps placeholders that stand for an opponent not set yet, never a team: a game against one is not listed (the
 * varsity pipeline drops "Tournament Opponent" the same way, src/catalog/leagues/config/data-quality.ts
 * `ghostTeamIds`). Read 2026-11-25: Westmoor's three basketball freshman rows of Dec 28-30 are against "Freshman
 * Opponent" (city "Intl"). "Non Freshman Opponent" is not one of them: that game was played against a side MaxPreps
 * does not name (src/domain/games/cross-level.ts).
 */
export const FRESHMAN_PLACEHOLDER_IDS: Readonly<Record<string, string>> = {
  'b51244ab-a965-47e5-addb-4f44f26c49ed': '“Freshman Opponent”: a MaxPreps placeholder for a freshman game whose opponent is not set, not a school',
  'b6e1f3f8-f345-4829-80a4-0653a9a36a1d': '“Tournament Opponent”: a MaxPreps placeholder for a tournament game whose opponent is not set, not a school',
};

/** A row of the file the site does not list, and why. */
export interface UnlistedGame {
  game: Game;
  reason: string;
}

/** The file's games to list, and those against an opponent not set yet (FRESHMAN_PLACEHOLDER_IDS), left out. */
export function withoutUnsetOpponents(games: readonly Game[]): { listed: Game[]; dropped: UnlistedGame[] } {
  const listed: Game[] = [];
  const dropped: UnlistedGame[] = [];
  for (const game of games) {
    const reason = [game.home.teamId, game.away.teamId].map((id) => (id === null ? undefined : FRESHMAN_PLACEHOLDER_IDS[id])).find((r) => r !== undefined);
    if (reason === undefined) listed.push(game);
    else dropped.push({ game, reason });
  }
  return { listed, dropped };
}
