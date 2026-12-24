/**
 * A CCS league's crossover or play-in game, named for what it is (2026-10-31, postseason consistency pass).
 *
 * src/domain/games/classify.ts tags every SCVAL crossover-day game 'scval-crossover', the 4th-place play-in included: the tag
 * says which league's postseason a game is, not which of its games. The pairings say which (src/store/season/postseason.ts
 * getLeaguePairings: config seats resolved against today's tables, matched to the game MaxPreps lists), so this
 * module is the one place a chip or a game page learns that the Fri Oct 30 Santa Clara at Los Altos
 * game is the SCVAL play-in, not a crossover. Server-only (it reads the snapshot through src/store/season/postseason).
 */

import { getLeaguePairings } from './postseason';
import { CCS_LEAGUE_IDS, getLeague } from '../../catalog/leagues/leagues';
import type { ContestId, LeagueId } from '../../model/ids';
import type { Game } from '../../model/game';

export interface PairingRound {
  leagueId: LeagueId;
  /** 'SCVAL play-in' | 'SCVAL crossover' | 'BVAL play-in' */
  label: string;
  isPlayIn: boolean;
}

let byContest: Map<ContestId, PairingRound> | null = null;

function index(): Map<ContestId, PairingRound> {
  if (byContest) return byContest;
  const map = new Map<ContestId, PairingRound>();
  for (const leagueId of CCS_LEAGUE_IDS) {
    const short = getLeague(leagueId).shortName;
    for (const p of getLeaguePairings(leagueId)) {
      if (!p.game) continue;
      map.set(p.game.contestId, {
        leagueId,
        label: `${short} ${p.isPlayIn ? 'play-in' : 'crossover'}`,
        isPlayIn: p.isPlayIn,
      });
    }
  }
  byContest = map;
  return map;
}

/** The crossover or play-in a game is, from the league's pairings; null for any other game. */
export function pairingRoundOf(game: Pick<Game, 'contestId' | 'postseason'>): PairingRound | null {
  const kind = game.postseason?.kind;
  if (kind !== 'scval-crossover' && kind !== 'bval-play-in') return null;
  return index().get(game.contestId) ?? null;
}
