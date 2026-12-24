/**
 * Stats lines joined to the team's roster on the career id.
 */

import { isPlaceholderName } from '../../../domain/names/placeholder-name';
import type { PlayerStatsPage } from './player-stats';
import type { StatsSheetPlayer } from './player-stats-records';

/** The roster fields the join reads (a subset of src/domain/players/roster-capture-schema.ts' RosterPlayer). */
export interface RosterJoinPlayer {
  careerId: string | null;
  athleteId: string | null;
  fullName: string;
}

export interface JoinedStatLine extends StatsSheetPlayer {
  athleteId: string | null;
  fullName: string;
  onRoster: boolean;
}

/**
 * Each stats-sheet player, joined to the team's roster on the career id: the roster's full name
 * and per-season athlete id when the join finds the player, the sheet's own short name otherwise.
 */
export function joinToRoster(
  page: PlayerStatsPage,
  roster: readonly RosterJoinPlayer[],
): { lines: JoinedStatLine[]; warnings: string[] } {
  const byCareer = new Map(
    roster.filter((p) => p.careerId !== null).map((p) => [p.careerId as string, p]),
  );
  const warnings: string[] = [];
  const lines = page.players.map((p): JoinedStatLine => {
    const r = p.careerId ? byCareer.get(p.careerId) : undefined;
    if (!r) {
      // MaxPreps' "Player #4" (src/domain/names/placeholder-name.ts) is never a roster row: a number with stats and no name.
      warnings.push(
        isPlaceholderName(p.shortName)
          ? `${p.shortName} has stats but names nobody (MaxPreps' placeholder for a number not on the roster)`
          : `${p.shortName} has stats but is not on the MaxPreps roster`,
      );
    }
    return {
      ...p,
      athleteId: r?.athleteId ?? null,
      fullName: r?.fullName ?? p.shortName,
      onRoster: r !== undefined,
    };
  });
  return { lines, warnings };
}
