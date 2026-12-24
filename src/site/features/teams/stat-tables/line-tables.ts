/**
 * The team page's stat tables of a sport with one line per player and no goalkeepers: a column's kinds, and the builder
 * that lays a sport's tables (basketball.ts, volleyball.ts) over a team's lines. Each table keeps to five numeric
 * columns so it fits 320px without a scroller (DESIGN §10.8), which is why one wide stat sheet is several tables here.
 */

import type { PlayerStatLine, TeamPlayerStats } from '../../../../domain/players/player-stats-schema';
import { overCountedGames, perGameRate, type StatCounts } from '../../../../domain/players/stat-rates';
import { shownNameOf } from '../../../../store/players/rosters';
import {
  type StatColumn,
  type StatRow,
  type StatTable,
  oneDecimal,
  statText,
  threeDecimals,
} from '../../../shared/players/stat-table';

/** One of a team's stat tables, with its heading and its screen-reader caption. */
export interface NamedStatTable {
  id: string;
  kicker: string;
  /** "Palo Alto scoring, this season" */
  caption: string;
  table: StatTable;
}

/**
 * What a stat line's row reads from its player's roster row: the link to it, its grade and position, and the
 * name the row shows, which wins over the name-only lookup (`shownNameOf`) a row's `name` starts from. Nothing
 * where the line joins no row.
 */
export type PlayerLink = (p: PlayerStatLine) => Partial<Pick<StatRow, 'href' | 'facts' | 'name'>>;

/** A line that joins no roster row. */
export const NO_LINK: PlayerLink = () => ({});

export interface LineColumn extends StatColumn {
  /** The stats the column needs the team to track. */
  needs: readonly string[];
  /** The cell's number, from a player's line. */
  value: (f: StatCounts) => number | null;
  /** The line the cell reads, where not the season's: a rate's or a percentage's, over only the games it can be of. */
  over?: (p: PlayerStatLine, team: Pick<TeamPlayerStats, 'players' | 'games'>) => StatCounts;
  /** Worked out here (a rate, a percentage) and printed to one decimal, rather than entered and printed whole. */
  derived?: boolean;
  /** The decimals a derived cell prints, where not one: a hitting percentage is '.214'. */
  digits?: number;
}

/** What a sport with one line per player brings: its tables, and the order of the rows in every one of them. */
export interface LineModel {
  tables: ReadonlyArray<{ id: string; kicker: string; captionWords: string; columns: readonly LineColumn[] }>;
  order: (a: PlayerStatLine, b: PlayerStatLine) => number;
}

/** A column of an entered total. */
export const totalOf = (key: string): Pick<LineColumn, 'needs' | 'value'> => ({ needs: [key], value: (f) => f[key] ?? null });

/** A column of a total over the games, or the sets, the player played. */
export const perAppearance = (key: string, appearances: 'gamesPlayed' | 'setsPlayed'): Pick<LineColumn, 'needs' | 'over' | 'value' | 'derived'> => ({
  needs: [key, appearances],
  over: (p, team) => overCountedGames(p, team, key, appearances),
  value: (f) => perGameRate(f[key], f[appearances]),
  derived: true,
});

/** The order of two lines by these totals, each most first; the name breaks what is left. */
export function byTotals(...keys: string[]): LineModel['order'] {
  const total = (p: PlayerStatLine, key: string) => (p.field as StatCounts | null)?.[key] ?? -1;
  return (a, b) => {
    for (const key of keys) {
      const apart = total(b, key) - total(a, key);
      if (apart) return apart;
    }
    return a.fullName.localeCompare(b.fullName);
  };
}

function cellText(column: LineColumn, value: number | null): string | null {
  if (value === null || !column.derived) return statText(value);
  return column.digits === 3 ? threeDecimals(value) : oneDecimal(value);
}

/**
 * A team's tables: every player with a line, in the same order in every table so a reader can follow one player down
 * the page. A column appears only when the team tracks every stat it needs, and a table with no column is left out.
 */
export function lineTables(
  team: Pick<TeamPlayerStats, 'name' | 'tracked' | 'players' | 'games'> & { slug?: string },
  model: LineModel,
  link: PlayerLink = NO_LINK,
): NamedStatTable[] {
  const tracked = new Set<string>(team.tracked.field);
  const players = team.players.filter((p) => p.field !== null).sort(model.order);
  const out: NamedStatTable[] = [];
  for (const spec of model.tables) {
    const columns = spec.columns.filter((c) => c.needs.every((k) => tracked.has(k)));
    if (columns.length === 0) continue;
    const rows: StatRow[] = players.map((p, i) => {
      const values = columns.map((c) => c.value(c.over ? c.over(p, team) : (p.field as StatCounts)));
      return {
        key: p.careerId ?? `${p.shortName}-${i}`,
        name: shownNameOf(p.fullName, team.slug),
        ...link(p),
        jersey: p.jersey,
        values,
        texts: columns.map((c, at) => cellText(c, values[at])),
        noted: false,
      };
    });
    if (rows.length === 0) continue;
    out.push({
      id: spec.id,
      kicker: spec.kicker,
      caption: `${team.name} ${spec.captionWords}, this season`,
      table: { columns: columns.map(({ key, label, title }) => ({ key, label, title })), rows },
    });
  }
  return out;
}

/** Whether some table shows a figure worked out here rather than entered. */
export function showsDerived(tables: readonly NamedStatTable[], model: LineModel): boolean {
  const derived = new Set(model.tables.flatMap((t) => t.columns.filter((c) => c.derived).map((c) => c.key)));
  return tables.some((t) => t.table.columns.some((c) => derived.has(c.key)));
}
