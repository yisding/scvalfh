/**
 * Which games are the CCS bracket: the one derivation of `playoffs.games` (src/model CcsPlayoffs).
 *
 * Every game tagged 'ccs' (src/domain/games/classify.ts rules 1c, 2 and 2b) that is dated on or after the quarterfinals
 * (CCS.keyDates), or that MaxPreps' own feed marks as a published bracket game (`Game.bracket.published`,
 * src/ingest/sources/maxpreps/games.ts): the committee enters the bracket on Mon Nov 2 and the games appear on the team
 * feeds that evening, five days before the first round, so the date alone would leave the bracket empty until Nov 7.
 * The result holds the SAME `Game` objects as `snapshot.games`, in `byDateThenId` order, so every `gameHref` resolves
 * and a score is written once.
 *
 * src/ingest/pipeline/steps/assemble-step.ts calls it when the snapshot is built.
 * src/domain/snapshot/migrations/playoff-games.ts rebuilds a committed file's `playoffs.games` on load when it no
 * longer matches, the way stale tags are reclassified, so a file written before this derivation existed heals itself.
 */

import { ccsFirstDay } from '../../catalog/leagues/config/sections';
import { byDateThenId } from '../games/game-order';
import type { CcsKeyDates } from '../../model/postseason';
import type { Game } from '../../model/game';

/**
 * The CCS bracket games among `games`: tagged 'ccs' and (dated on or after the quarterfinals, or marked
 * published by MaxPreps' feed). The same objects, sorted by date then id. A crossover or play-in is never one,
 * whatever its date: its tag is its league's.
 */
export function ccsBracketGames(games: readonly Game[], keyDates: Pick<CcsKeyDates, 'quarterfinals' | 'firstRound'>): Game[] {
  return games
    .filter((g) => g.postseason?.kind === 'ccs' && (g.bracket?.published === true || g.dateKey >= ccsFirstDay(keyDates)))
    .sort(byDateThenId);
}

/** True when `playoffs.games` (by contestId, in order) is not what `ccsBracketGames` derives from `games`. */
export function playoffGamesStale(
  games: readonly Game[],
  playoffGames: readonly Pick<Game, 'contestId'>[],
  keyDates: Pick<CcsKeyDates, 'quarterfinals'>,
): boolean {
  const derived = ccsBracketGames(games, keyDates).map((g) => g.contestId);
  return derived.length !== playoffGames.length || derived.some((id, i) => id !== playoffGames[i].contestId);
}
