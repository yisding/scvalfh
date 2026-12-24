/**
 * What a row of the archive (src/domain/history/history-schema.ts, history-brackets-schema.ts) says once printed: a
 * school's and a section's name, a shared place, and who won a bracket game.
 */

import { getSection } from '../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { TeamSlug } from '../../model/ids';
import type { BracketSectionId, HistoryBracketGame, HistoryBracketSide } from './history-brackets-schema';
import type { HistoryRow } from './history-schema';

/**
 * The name the page prints for a school in the archive: the registry's canonical `name`, the one
 * every other page uses. The file keeps each source's own spelling ("Saint Ignatius" in the team
 * table, "St Ignatius" in the awards block, "MItty", "Presentation HS"), and `slug` is the join
 * key; only a school with no slug prints as the source wrote it.
 */
export function historySchoolName(slug: TeamSlug | null, sourceName: string): string {
  return (slug ? getTeamBySlug(slug)?.name : undefined) ?? sourceName;
}

/**
 * Whether another row of the same table shares this row's place (BVAL's sheets print "2, 2, 4"; the WBAL's tables rank
 * level teams alike).
 */
export function historyPlaceShared(rows: readonly HistoryRow[], row: HistoryRow): boolean {
  return rows.some((r) => r !== row && r.place === row.place);
}

/** The section's name for a bracket block ("Central Coast Section"). */
export function bracketSectionName(id: BracketSectionId): string {
  return getSection(id).name;
}

/** A game's winning and losing sides. */
export function bracketSides(game: HistoryBracketGame): { winner: HistoryBracketSide; loser: HistoryBracketSide } {
  return game.winner === 'top' ? { winner: game.top, loser: game.bottom } : { winner: game.bottom, loser: game.top };
}
