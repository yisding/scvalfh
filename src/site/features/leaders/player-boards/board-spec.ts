/**
 * What a /leaders player board is (its stat, its columns, what it ranks on) and the entries it ranks. The boards
 * themselves are the sport's: goals.ts, basketball.ts, volleyball.ts.
 */

import type {
  FieldStatKey,
  GoalieStatKey,
  PlayerStatLine,
  TeamPlayerStats,
} from '../../../../domain/players/player-stats-schema';
import type { Team } from '../../../../model/team';
import { num } from '../board-kit';
import type { LeaderColumnSpec } from '../types';

type StatRef = { block: 'field'; key: FieldStatKey } | { block: 'goalkeeping'; key: GoalieStatKey };

/** One player with stats, as every board reads them. */
export interface PlayerEntry {
  player: PlayerStatLine;
  stats: TeamPlayerStats;
  team: Team;
  /** LeaderRow.facts: the grade and position on the player's roster row. */
  facts: string[];
  /** The roster row's anchor on the team page (`#player-jane-doe`), or the stats section's where none joins. */
  anchor: string;
  /**
   * The team's schedule factor (src/domain/ratings/adjusted-scoring.ts), or null when the team is under the Elo
   * board's minimum: too few games for one.
   */
  factor: number | null;
}

/** A team with player stats, and its schedule factor as PlayerEntry has it. */
export interface StatTeam {
  stats: TeamPlayerStats;
  team: Team;
  factor: number | null;
}

export interface PlayerBoardSpec {
  id: string;
  title: string;
  /** The stat in a sentence: "assists", "clean sheets". */
  statWord: string;
  /** Who can lead it: "player" or "goalkeeper". */
  who: [string, string];
  stat: StatRef;
  columns: LeaderColumnSpec<PlayerEntry>[];
  rankedBy: number;
  /** Said under the board before the coverage sentence. */
  lead: string;
  /** A sentence under the board where a listed row's cells need one, said once however many rows need it. */
  aside?: (e: PlayerEntry) => string | null;
  /** LeaderBoard.method: how a derived number is worked out. */
  method?: string;
  /** What the board ranks on, when it is not `stat` itself; null leaves the player off. */
  value?: (e: PlayerEntry) => number | null;
  /**
   * An Elo-adjusted board: it ranks only players whose team has a schedule factor, and names the teams
   * without one.
   */
  adjusted?: boolean;
}

/** The entered number a board counts, or null where the player has none. */
export const statOf = (p: PlayerStatLine, ref: StatRef): number | null =>
  ref.block === 'field' ? (p.field?.[ref.key] ?? null) : (p.goalkeeping?.[ref.key] ?? null);

/** Whether a team’s coach enters the stat at all: only such a team can be on its board. */
export const tracks = (t: TeamPlayerStats, ref: StatRef): boolean =>
  ref.block === 'field'
    ? t.tracked.field.includes(ref.key)
    : t.tracked.goalkeeping.includes(ref.key);

/** `v` to one decimal place: a worked-out number is ranked, and ties are shared, as printed. */
export const tenths = (v: number) => Math.round(v * 10) / 10;

/** The cell of an entered total. */
export const field = (key: FieldStatKey) => (e: PlayerEntry) => num(e.player.field?.[key] ?? null);
