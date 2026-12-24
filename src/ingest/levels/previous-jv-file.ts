/**
 * What a run may keep of the previous level file. It is salvaged row by row, as the varsity rosters and stats are
 * (src/ingest/team-files/team-scope.ts): each team, game and si.com row is held to its own schema, and one that fails
 * costs only itself, named in the log. The whole-file schema fails whenever the registry grows, and must not cost every
 * school its games.
 */

import type { ZodType } from 'zod';
import { SEASON_YEAR } from '../../catalog/sports/current-season';
import type { JvFile, JvSbliveRow, JvTeam } from '../../domain/levels/level-file-schema';
import {
  JvFileSchema,
  JvGameSchema,
  JvSbliveRowSchema,
  JvTeamSchema,
} from '../../domain/levels/level-file-schema';
import type { Game } from '../../model/game';
import type { PreviousRows } from '../team-files/team-scope';
import { describeIssues, describePrevious, readPreviousFile } from '../team-files/team-scope';

/** What a run may take from the previous file: its team rows (PreviousRows), games and si.com rows. */
export interface PreviousJv extends PreviousRows<JvTeam, JvFile> {
  readable: true;
  games: Game[];
  sblive: JvSbliveRow[];
  /** The log lines naming every row, game and si.com row not kept. */
  log: string[];
}

/**
 * One list of the previous file salvaged entry by entry: an entry that fails `schema` on its own, or
 * whose id two entries claim, is dropped and named in `log`; the rest are kept in file order.
 */
function salvageList<T>(
  list: unknown,
  schema: ZodType<T>,
  idOf: (row: T) => string,
  label: string,
  log: string[],
): T[] {
  if (!Array.isArray(list)) {
    log.push(`WARN previous ${label}: not a list; nothing is carried from it`);
    return [];
  }
  const kept: T[] = [];
  list.forEach((entry, i) => {
    const parsed = schema.safeParse(entry);
    if (parsed.success) kept.push(parsed.data);
    else log.push(`WARN previous ${label}[${i}] does not validate and is dropped: ${describeIssues(parsed.error.issues)}`);
  });
  const times = new Map<string, number>();
  for (const row of kept) times.set(idOf(row), (times.get(idOf(row)) ?? 0) + 1);
  for (const [id, n] of times) if (n > 1) log.push(`WARN previous ${label}: ${n} entries claim ${id}; none is kept`);
  return kept.filter((row) => times.get(idOf(row)) === 1);
}

/**
 * The previous file's text, salvaged (see the header): `readable: false` when the run must stop.
 * Its log names every row, game and si.com row not kept.
 */
export function readPreviousJvFile(text: string, label: string, seasonId: string): PreviousJv | { readable: false; reason: string } {
  const read = readPreviousFile(text, { season: SEASON_YEAR, row: JvTeamSchema, file: JvFileSchema });
  if (!read.readable) return { readable: false, reason: read.reason };
  const json = JSON.parse(text) as Record<string, unknown>;
  // This season's year with another JV (or freshman) season id is another season's games, as readPreviousFile treats
  // another year: every row is ignored and named.
  const rows: PreviousRows<JvTeam, JvFile> =
    read.otherSeason === null && json.sportSeasonId !== seasonId
      ? {
          rows: new Map(),
          dropped: [
            ...read.dropped,
            ...[...read.rows.keys()].map((slug) => ({
              slug,
              team: slug,
              reason: `season id ${String(json.sportSeasonId)}, not ${seasonId}`,
            })),
          ],
          otherSeason: `${String(json.season)} (JV season id ${String(json.sportSeasonId)})`,
          whole: null,
          problems: [],
        }
      : read;
  const log = describePrevious(rows, label);
  if (rows.otherSeason !== null) return { ...rows, readable: true, games: [], sblive: [], log };
  const games = salvageList(json.games, JvGameSchema, (g) => g.contestId, `${label} games`, log);
  const sblive = salvageList(json.sblive, JvSbliveRowSchema, (r) => r.sbliveGameId, `${label} sblive`, log);
  return { ...rows, readable: true, games, sblive, log };
}
