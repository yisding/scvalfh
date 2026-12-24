/**
 * Boards of a sport with one line per player (basketball.ts, volleyball.ts): a rate over the games, or in volleyball
 * the sets, a player appeared in, and a season total beside the same count.
 */

import type { FieldStatKey } from '../../../../domain/players/player-stats-schema';
import { overCountedGames, perGameRate } from '../../../../domain/players/stat-rates';
import { oneDecimal } from '../../../shared/players/stat-table';
import type { LeaderColumnSpec } from '../types';
import { field, tenths, type PlayerBoardSpec, type PlayerEntry } from './board-spec';

type PlayerColumn = LeaderColumnSpec<PlayerEntry>;

/** What a rate board divides by, as its column heads it: games played, or sets played (MaxPreps' "SP"). */
interface Appearances {
  key: 'gamesPlayed' | 'setsPlayed';
  label: string;
  title: string;
  /** "games" */
  noun: string;
}

interface BoardWords {
  id: string;
  title: string;
  statWord: string;
  key: FieldStatKey;
  column: PlayerColumn;
}

interface AppearanceBoards {
  /** Ranked by the rate. */
  rateBoard(spec: BoardWords & { per: { label: string; title: string } }): PlayerBoardSpec;
  /** Ranked by the season's total, with one more column where `extra` gives one. */
  totalBoard(spec: BoardWords & { extra?: PlayerColumn; lead: string }): PlayerBoardSpec;
}

export function boardsOver(appearances: Appearances): AppearanceBoards {
  const { key: played, label, title, noun } = appearances;
  const playedColumn: PlayerColumn = { key: played, label, title, cell: field(played) };
  const counted = (e: PlayerEntry, key: FieldStatKey) => overCountedGames(e.player, e.stats, key, played);
  const rateOf = (e: PlayerEntry, key: FieldStatKey) => perGameRate(e.player.field?.[key], counted(e, key)[played]);

  /**
   * A rate board lists a player credited with at least half the appearances of their team's busiest player (rounded
   * up), so two big nights do not lead a season board; before a team's sheet tracks appearances nobody on it has a
   * rate.
   */
  function appearedEnough(e: PlayerEntry): boolean {
    const count = e.player.field?.[played] ?? null;
    if (count === null || count <= 0) return false;
    const most = Math.max(0, ...e.stats.players.map((p) => p.field?.[played] ?? 0));
    return count >= Math.ceil(most / 2);
  }

  return {
    rateBoard: ({ key, per, column, ...words }) => ({
      ...words,
      who: ['player', 'players'],
      stat: { block: 'field', key },
      columns: [
        playedColumn,
        column,
        {
          key: 'perGame',
          label: per.label,
          title: per.title,
          cell: (e) => {
            const v = rateOf(e, key);
            return { text: v === null ? null : oneDecimal(v) };
          },
        },
      ],
      rankedBy: 2,
      aside: (e) =>
        counted(e, key)[played] === e.player.field?.[played]
          ? null
          : `A game of ${e.team.name}’s has another game’s ${words.statWord} on MaxPreps, so it is in the ${title.toLowerCase()} and not in the ${per.title.toLowerCase()}.`,
      lead: `${per.title} from the season totals the coach entered. A player needs at least half as many ${noun} as the teammate credited with the most.`,
      value: (e) => {
        const v = appearedEnough(e) ? rateOf(e, key) : null;
        return v === null ? null : tenths(v);
      },
    }),
    totalBoard: ({ key, column, extra, ...words }) => ({
      ...words,
      who: ['player', 'players'],
      stat: { block: 'field', key },
      columns: [playedColumn, column, ...(extra ? [extra] : [])],
      rankedBy: 1,
    }),
  };
}
