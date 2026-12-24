/**
 * A MaxPreps team BOX SCORE, `GET /gatewayweb/react/team-contest-player-stats/v1?teamId=&contestId=` on the ghost API:
 * one team's player stats for one game, as the coach entered them. MaxPreps' own game pages carry none; this is the
 * call its team stats page makes for one game.
 *
 * It is the season rollup's shape (./player-stats.ts), with no GamesPlayed column, listing only players the coach
 * entered something for, and a column's `overallValue` is the team's total for the game. So parsePlayerStats reads it
 * unchanged, with the same rules: a stat is tracked when the game's team total, or the players' own numbers where
 * MaxPreps leaves the total blank, is above zero and some player holds it, per-game and percentage columns are dropped,
 * and drift throws. A game nothing was entered for answers the rollup's
 * 400 "No data was found" envelope.
 *
 * scripts/refresh/fetch-player-stats.ts reads it for each final whose row in the team's per-game table
 * (./game-stats.ts) has a count above zero, and again only when that row, or this reader's version, changes. Held by
 * tests/ingest/sources/maxpreps/box-score.test.ts.
 */

import type { BoxScore, BoxScoreLine } from '../../../domain/players/player-stats-schema';
import { MaxPrepsError } from './error';
import { parsePlayerStats, type PlayerStatsPage } from './player-stats';
import { isSharedFormLine, joinToRoster, type RosterJoinPlayer } from './player-stats-roster';
import { boxScoreUrl, type MaxPrepsClient } from './requests';

/**
 * This reader's version, kept on each box score it reads (`BoxScore.reader`). Raise it when the parser comes to read a box
 * score another way (a column, a group, what counts as tracked): the refreshes then read the stored ones again by
 * themselves, some each run (src/ingest/team-files/box-scores.ts OUTDATED_PER_RUN).
 */
export const BOX_SCORE_READER = 2;

/**
 * A parsed box score → what data/field-hockey/player-stats.json keeps: each line joined to the roster for its
 * name, and only the numbers the player has (a stat with no number for the player is left out
 * rather than stored as null). The game's team totals are not kept (src/domain/players/player-stats-schema.ts says
 * why). A line under MaxPreps' form text ("Player Name") that several of the roster's players share is nobody's and is
 * left out; null when no line is left.
 */
export function toBoxScore(
  page: PlayerStatsPage,
  roster: readonly RosterJoinPlayer[],
  contestId: string,
  rowKey: string,
): BoxScore | null {
  const { lines, warnings } = joinToRoster({ ...page, players: page.players.filter((p) => !isSharedFormLine(p, roster)) }, roster);
  const compact = (stats: Record<string, number | null> | null) =>
    stats ? Object.fromEntries(Object.entries(stats).filter(([, v]) => v !== null)) : null;
  const players: BoxScoreLine[] = lines.map((l) => ({
    name: l.fullName,
    jersey: l.jersey,
    field: compact(l.field) as BoxScoreLine['field'],
    goalkeeping: compact(l.goalkeeping) as BoxScoreLine['goalkeeping'],
  }));
  if (!players.length) return null;
  return {
    contestId,
    rowKey,
    reader: BOX_SCORE_READER,
    tracked: page.tracked,
    players,
    warnings: [...page.warnings, ...warnings],
  };
}

/**
 * Fetch one team's box score for one game: null when MaxPreps has none (the "No data was found"
 * envelope). `onRaw` sees the body as received, before it is decoded, as for the rollup.
 */
export async function fetchBoxScore(
  client: MaxPrepsClient,
  teamId: string,
  contestId: string,
  onRaw?: (body: string) => void,
  /**
   * The season the box score must be for: this season's varsity unless given. A JV contest's box score is the same
   * call with the school's own team id, and answers with the JV season id (scripts/refresh/fetch-jv.ts).
   */
  sportSeasonId?: string,
): Promise<PlayerStatsPage | null> {
  const url = boxScoreUrl(teamId, contestId);
  let body: string;
  try {
    body = (await client.text(url, 'application/json')).data;
  } catch (err) {
    if (!(err instanceof MaxPrepsError) || err.httpStatus !== 400 || !err.body) throw err;
    body = err.body;
  }
  onRaw?.(body);
  let raw: unknown;
  try {
    raw = JSON.parse(body) as unknown;
  } catch (err) {
    throw new MaxPrepsError(`box score: invalid JSON: ${(err as Error).message}`, { url });
  }
  return parsePlayerStats(raw, { expectedTeamId: teamId, url, ...(sportSeasonId ? { expectedSeasonId: sportSeasonId } : {}) });
}
