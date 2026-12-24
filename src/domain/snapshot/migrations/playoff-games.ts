/**
 * Upgrade "bracket games". `playoffs.games` is derived from `games` (../postseason/ccs-bracket-games.ts: the 'ccs'
 * games on or after the quarterfinals, or marked published by MaxPreps' feed). A file that holds anything else, because
 * it is older than the derivation or a tag has just changed, gets it rebuilt.
 */

import { requireCcs } from '../../../catalog/leagues/config/sections';
import type { Game } from '../../../model/game';
import type { CcsPlayoffs } from '../../../model/postseason';
import type { Snapshot } from '../../../model/snapshot';
import { ccsBracketGames, playoffGamesStale } from '../../postseason/ccs-bracket-games';
import { isObject } from './shape';

/**
 * A v2 object whose `playoffs.games` (by contestId, in order) is not what src/domain/postseason/ccs-bracket-games.ts
 * `ccsBracketGames` derives from its `games` under the current config: a file written before the derivation existed, or
 * whose tags have just been reclassified. False for anything else, including a file `parseSnapshot` would reject for
 * another reason. Runs AFTER `reclassify`, so it reads the current tags.
 */
export function needsPlayoffGames(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2 || !Array.isArray(raw.games) || !isObject(raw.playoffs) || !Array.isArray(raw.playoffs.games)) return false;
  try {
    return playoffGamesStale(raw.games as Game[], raw.playoffs.games as Game[], requireCcs().keyDates);
  } catch {
    return false;
  }
}

/**
 * The same file with `playoffs.games` rebuilt from `games` (the same objects, in `byDateThenId` order). Nothing
 * else moves: a bracket game is already in `games`, its tags and counts are already right. Throws on input that
 * `needsPlayoffGames` rejects.
 */
export function rebuildPlayoffGames(raw: unknown): unknown {
  if (!needsPlayoffGames(raw)) throw new Error('src/domain/snapshot/migrations/playoff-games.ts: not a v2 snapshot whose playoffs.games need rebuilding');
  const v2 = raw as unknown as Snapshot & { playoffs: CcsPlayoffs };
  return { ...v2, playoffs: { ...v2.playoffs, games: ccsBracketGames(v2.games, requireCcs().keyDates) } };
}
