/**
 * Stats lines joined to the team's roster on the career id.
 *
 * MaxPreps can file two of a team's players under one career id, so an id with several roster rows is settled by what
 * else the stats sheet says of the player: the name, then the number (`rowOf`).
 */

import { slugifyName } from '../../../domain/games/game-slug';
import { isPlaceholderName } from '../../../domain/names/placeholder-name';
import { rosterPlayerOf } from '../../../domain/players/short-lines';
import type { PlayerStatsPage } from './player-stats';
import type { StatsSheetPlayer } from './player-stats-records';

/** The roster fields the join reads (a subset of src/domain/players/roster-capture-schema.ts' RosterPlayer). */
export interface RosterJoinPlayer {
  careerId: string | null;
  athleteId: string | null;
  fullName: string;
  jersey: string | null;
}

export interface JoinedStatLine extends StatsSheetPlayer {
  athleteId: string | null;
  fullName: string;
  onRoster: boolean;
}

/** What a stats sheet says of a player's identity. */
type SheetIdentity = Pick<StatsSheetPlayer, 'careerId' | 'careerUrl' | 'shortName' | 'jersey'>;

/**
 * MaxPreps' form text as a stats sheet writes it: "Player Name" shortened like any name
 * (src/domain/names/placeholder-name.ts). A real "P. Name" is possible, so it is read as form text only where the
 * career id is several players'.
 */
const isFormText = (shortName: string): boolean => isPlaceholderName(shortName) || /^P\. Name( [A-Z]'s)?$/i.test(shortName.trim());

const rowsOf = (p: SheetIdentity, roster: readonly RosterJoinPlayer[]): RosterJoinPlayer[] =>
  p.careerId === null ? [] : roster.filter((r) => r.careerId === p.careerId);

/** A line under MaxPreps' form text whose career id is several players': their entries added up, and nobody's own. */
export function isSharedFormLine(p: SheetIdentity, roster: readonly RosterJoinPlayer[]): boolean {
  return isFormText(p.shortName) && new Set(rowsOf(p, roster).map((r) => `${r.fullName}|${r.jersey}`)).size > 1;
}

/** Whether a roster row's name is the one the sheet shortens ("A. Lee") or links ("/athletes/ava-lee/"). */
function namesRow(p: SheetIdentity, row: RosterJoinPlayer): boolean {
  if (rosterPlayerOf({ name: p.shortName, jersey: null }, [{ fullName: row.fullName, listedAs: null, jersey: null }])) return true;
  const linked = /\/athletes\/([^/?]+)/.exec(p.careerUrl ?? '')?.[1];
  return slugifyName(row.fullName) === (linked ?? slugifyName(p.shortName));
}

/**
 * The roster row a line is: the career id's only row; of several, the last whose name the sheet gives, else the last on
 * the sheet's number, else none, unless they all spell one name. The last row wins because a caller that joins to two
 * lists puts the one whose spelling it wants last (src/ingest/levels/jv-box-scores.ts).
 */
function rowOf(p: SheetIdentity, roster: readonly RosterJoinPlayer[]): RosterJoinPlayer | undefined {
  const rows = rowsOf(p, roster);
  if (new Set(rows.map((r) => r.fullName)).size < 2) return rows.at(-1);
  if (isFormText(p.shortName)) return undefined;
  return rows.findLast((r) => namesRow(p, r)) ?? rows.findLast((r) => r.jersey !== null && r.jersey === p.jersey);
}

/**
 * Each stats-sheet player, joined to the team's roster on the career id (`rowOf`): the roster's full name
 * and per-season athlete id when the join finds the player, the sheet's own short name otherwise.
 */
export function joinToRoster(
  page: PlayerStatsPage,
  roster: readonly RosterJoinPlayer[],
): { lines: JoinedStatLine[]; warnings: string[] } {
  const warnings: string[] = [];
  const lines = page.players.map((p): JoinedStatLine => {
    const r = rowOf(p, roster);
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
