/**
 * Step 04, reported: MaxPreps' own standings table per division, for the published cross-check only, never for order.
 *
 * Reads   one table per division; `maxprepsLeagueId: null` has none, is not requested, and its health says 'skipped'.
 * Decides which registry team each row is, by GUID and then by name. A member the table lacks warns unless config lists
 *         it (`maxprepsMissing`); a known non-member (`maxprepsExtraRows`: Red Bluff's 0-0-0 row in the EAL) is skipped
 *         without a warning; a row count other than `maxprepsTeamCount`, which counts those rows, warns.
 * Writes  `state.reported`, `state.divisions[].reportedTable` and `reportedRows`, and a source row. `reportedRows`
 *         counts the members resolved, as a carried table does, so a fresh read and a carried one print the same count;
 *         the source row's `rowCount` is the table as read.
 * Fails   SOURCE STALE on no rows, an HTTP error, another shape or no network: the previous snapshot's rows for the
 *         division are carried, or it is 'missing', and the league is `partial` with a reason.
 *
 * A row MaxPreps leaves undated (`modifiedOn` null) never sets the table's upstream date. Held by
 * tests/ingest/pipeline/eal.test.ts and run.test.ts.
 */

import { getLeague } from '../../../catalog/leagues/leagues';
import { divisionLabel } from '../../../catalog/leagues/league-names';
import { toReportedRecord } from '../../../domain/standings/records';
import { teamsInDivision } from '../../../catalog/teams/teams';
import { resolveTeam } from '../../../catalog/teams/resolve-team';
import type { DivisionConfig } from '../../../catalog/leagues/config/shape';
import type { LeagueId } from '../../../model/ids';
import type { SourceStatus } from '../../../model/run-report';
import { classifyFetchError, parseJsonBody } from '../read';
import { resourceUrl } from '../transport';
import { NO_MAXPREPS_TABLE_REASON } from './league-meta-step';
import { StandingsResponseSchema } from '../../sources/maxpreps/payload';
import type { StandingsRow } from '../../sources/maxpreps/payload';
import type { PipelineContext } from '../context';
import { asOfDay, carriedFromOf } from '../previous';
import type { RunState } from '../state';

function readFailedReason(division: DivisionConfig, carriedFrom: string | null): string {
  const head = `MaxPreps' ${divisionLabel(division.id)} table could not be read this run`;
  return carriedFrom
    ? `${head}; the cross-check uses the copy from ${asOfDay(carriedFrom)}. Scores and our computed table are current.`
    : `${head}, and there is no earlier copy to compare against. Scores and our computed table are current.`;
}

async function readTable(ctx: PipelineContext, state: RunState, leagueId: LeagueId, division: DivisionConfig): Promise<void> {
  const key = { kind: 'maxpreps-standings', division: division.id } as const;
  const url = resourceUrl(key);
  const scope = { league: leagueId, division: division.id };
  const base = {
    id: 'maxpreps-api' as const,
    kind: 'reported-standings' as const,
    scope,
    label: `${division.id} reported standings`,
    url,
    fetchedAt: ctx.fetchedAt,
  };
  const info = state.divisions.get(division.id);

  let rows: StandingsRow[];
  let httpStatus: number | undefined;
  try {
    const res = await ctx.transport.get(key);
    httpStatus = res.httpStatus;
    rows = parseJsonBody(res.body, StandingsResponseSchema).data;
    if (rows.length === 0) throw new Error('standings returned 0 rows');
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'skipped') {
      ctx.source({ ...base, ...failed });
      if (info) info.reportedTable = 'skipped';
      return;
    }
    if (failed.httpStatus !== undefined) httpStatus = failed.httpStatus;
    carryReported(ctx, state, leagueId, division, base, failed.error, httpStatus);
    return;
  }

  // Rows resolve by GUID, then by name, against THIS division's members only.
  const members = teamsInDivision(division.id);
  const memberIds = new Set(members.map((t) => t.id));
  const seen = new Set<string>();
  let modifiedOn: string | undefined;
  for (const row of rows) {
    if (Object.hasOwn(division.maxprepsExtraRows, row.schoolId)) continue;
    const team = resolveTeam(row.schoolId) ?? resolveTeam(row.schoolName);
    if (!team || !memberIds.has(team.id)) {
      ctx.warn(`${division.id} standings: unknown school ${row.schoolName} (${row.schoolId})`, scope);
      continue;
    }
    state.reported.set(team.id, toReportedRecord(row));
    seen.add(team.id);
    if (row.modifiedOn && (!modifiedOn || row.modifiedOn > modifiedOn)) modifiedOn = row.modifiedOn;
  }
  for (const team of members) {
    if (!seen.has(team.id) && !division.maxprepsMissing.includes(team.slug)) {
      ctx.warn(`${division.id} standings: ${team.name} is missing from MaxPreps' table`, scope);
    }
  }
  if (rows.length !== division.maxprepsTeamCount) {
    ctx.warn(`${division.id} standings: ${rows.length} rows, config expects ${division.maxprepsTeamCount}`, scope);
  }
  if (info) {
    info.reportedTable = 'ok';
    info.reportedRows = seen.size;
  }
  ctx.source({
    ...base,
    status: 'ok',
    ...(httpStatus !== undefined ? { httpStatus } : {}),
    rowCount: rows.length,
    ...(modifiedOn ? { upstreamModifiedOn: modifiedOn } : {}),
  });
  ctx.log(`  standings ${division.id}: ${rows.length} rows`);
}

function carryReported(
  ctx: PipelineContext,
  state: RunState,
  leagueId: LeagueId,
  division: DivisionConfig,
  base: Omit<SourceStatus, 'status'>,
  message: string,
  httpStatus: number | undefined,
): void {
  const info = state.divisions.get(division.id);
  const prevRows = (ctx.previous?.standings ?? []).filter((s) => s.division === division.id && s.reported);
  ctx.warn(`${division.id} standings failed: ${message}`, base.scope);
  if (prevRows.length > 0) {
    const carriedFrom =
      carriedFromOf(
        ctx.previous,
        (r) => r.label === base.label || (r.kind === 'reported-standings' && r.scope?.division === division.id),
      ) ?? null;
    for (const prev of prevRows) if (prev.reported) state.reported.set(prev.teamId, prev.reported);
    if (info) {
      info.reportedTable = 'carried';
      info.reportedRows = prevRows.length;
    }
    ctx.source({
      ...base,
      status: 'stale',
      ...(httpStatus !== undefined ? { httpStatus } : {}),
      ...(carriedFrom ? { carriedFrom } : {}),
      error: `${message}; carried forward from the previous snapshot`,
    });
    ctx.leagues.degrade(leagueId, 'partial', readFailedReason(division, carriedFrom), 'reported table carried');
    return;
  }
  if (info) {
    info.reportedTable = 'missing';
    info.reportedRows = null;
  }
  ctx.source({ ...base, status: 'error', ...(httpStatus !== undefined ? { httpStatus } : {}), error: message });
  ctx.leagues.degrade(leagueId, 'partial', readFailedReason(division, null), 'reported table missing');
}

export async function stepReported(ctx: PipelineContext, state: RunState): Promise<void> {
  for (const leagueId of ctx.leaguesInRun()) {
    for (const division of getLeague(leagueId).divisions) {
      if (division.maxprepsLeagueId === null) {
        // No table to read (league-meta-step.ts NO_MAXPREPS_TABLE_REASON): no request, no source row (there
        // is no URL to cite), no carry and no degrade: the league stays fresh, its other divisions'
        // tables are read as usual, and this division's cross-check is 'skipped' from config.
        const info = state.divisions.get(division.id);
        if (info) {
          info.reportedTable = 'skipped';
          info.reportedRows = null;
        }
        ctx.log(`  standings ${division.id}: skipped (${NO_MAXPREPS_TABLE_REASON})`);
        continue;
      }
      await readTable(ctx, state, leagueId, division);
    }
  }
}
