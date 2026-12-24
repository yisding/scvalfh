/**
 * Step 03, metas: that each division's MaxPreps table is this season's, of this section.
 *
 * Reads   one league metadata document per configured division of every league in the run. A division MaxPreps has no
 *         table for (`maxprepsLeagueId: null`) is skipped with no request.
 * Decides that `sportSeasonId`, `year` and `sectionId` are config's. A URL slug that differs from config's only warns.
 * Writes  `state.divisions[].meta` and a source row per division.
 * Fails   LEAGUE FREEZE (a) on a mismatch: rows from another season are never published. A read error marks the
 *         division's meta 'error' and nothing else.
 *
 * Held by tests/ingest/pipeline/run.test.ts and guards.test.ts.
 */

import { z } from 'zod';

import { divisionsOf, getLeague, leagueOfDivision, sectionOf } from '../../../catalog/leagues/leagues';
import { divisionLabel } from '../../../catalog/leagues/league-names';
import { SEASON_YEAR, SPORT_SEASON_ID } from '../../../catalog/sports/current-season';
import type { DivisionId, LeagueId } from '../../../model/ids';
import { LeagueMetaSchema } from '../../sources/maxpreps/payload';
import type { PipelineContext } from '../context';
import { lastFreshStamp } from '../previous';
import { classifyFetchError, parseJsonBody } from '../read';
import type { RunState } from '../state';
import { resourceUrl } from '../transport';

const MetaEnvelope = z.looseObject({ data: LeagueMetaSchema });

/** The reason sentence for a league frozen by a mismatched division meta (freeze trigger (a)). */
export function metaMismatchReason(
  previous: PipelineContext['previous'],
  division: DivisionId,
  what: 'season' | 'section',
): string {
  const league = leagueOfDivision(division);
  const head = `MaxPreps moved the ${divisionLabel(division)} table to another ${what} this run`;
  const stamp = lastFreshStamp(previous, league.id);
  return stamp
    ? `${head}, so ${league.shortName} is shown as of ${stamp}.`
    : `${head}, so ${league.shortName} has no results to show until it is fixed.`;
}

/** `blossom-valley--santa-teresa` from `…/league/blossom-valley--santa-teresa/?leagueid=…`. */
export function canonicalLeagueSlug(url: string | null | undefined): string | null {
  const m = /\/league\/([^/?#]+)/.exec(url ?? '');
  return m ? m[1] : null;
}

async function readMeta(ctx: PipelineContext, state: RunState, leagueId: LeagueId, division: DivisionId): Promise<void> {
  const key = { kind: 'maxpreps-league-meta', division } as const;
  const url = resourceUrl(key);
  const base = {
    id: 'maxpreps-api' as const,
    kind: 'league-meta' as const,
    scope: { league: leagueId, division },
    label: `${division} league metadata`,
    url,
    fetchedAt: ctx.fetchedAt,
  };
  const info = state.divisions.get(division);
  const setMeta = (meta: 'ok' | 'error' | 'mismatch' | 'skipped') => {
    if (info) info.meta = meta;
  };

  let body: string;
  let httpStatus: number;
  try {
    const res = await ctx.transport.get(key);
    body = res.body;
    httpStatus = res.httpStatus;
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'skipped') {
      ctx.source({ ...base, ...failed });
      setMeta('skipped');
      return;
    }
    ctx.warn(`${division} league metadata unreadable: ${failed.error}`, base.scope);
    ctx.source({ ...base, ...failed });
    setMeta('error');
    return;
  }

  let meta: z.infer<typeof LeagueMetaSchema>;
  try {
    meta = parseJsonBody(body, MetaEnvelope).data;
  } catch (err) {
    const message = (err as Error).message;
    ctx.warn(`${division} league metadata unreadable: ${message}`, base.scope);
    ctx.source({ ...base, status: 'error', httpStatus, error: message });
    setMeta('error');
    return;
  }

  const section = sectionOf(leagueId);
  const problems: string[] = [];
  let what: 'season' | 'section' = 'season';
  if (meta.sportSeasonId !== SPORT_SEASON_ID) {
    problems.push(`sportSeasonId is ${meta.sportSeasonId}, expected ${SPORT_SEASON_ID}`);
  }
  if (meta.year !== SEASON_YEAR) problems.push(`year is ${meta.year}, expected ${SEASON_YEAR}`);
  if (meta.sectionId !== undefined && meta.sectionId !== null && meta.sectionId !== section.maxprepsSectionId) {
    if (problems.length === 0) what = 'section';
    problems.push(`sectionId is ${meta.sectionId}, expected ${section.maxprepsSectionId}`);
  } else if (!meta.sectionId) {
    ctx.warn(`${division} league metadata carries no sectionId; the section was not checked`, base.scope);
  }

  const slug = canonicalLeagueSlug(meta.canonicalUrl);
  const expectedSlug = divisionsOf(leagueId).find((d) => d.id === division)?.maxprepsSlug;
  if (slug !== null && expectedSlug && slug !== expectedSlug) {
    ctx.warn(`${division} league metadata: canonical URL slug is ${slug}, config says ${expectedSlug}`, base.scope);
  }

  if (problems.length > 0) {
    const message = `${division}: ${problems.join('; ')}`;
    ctx.warn(`league metadata mismatch — ${message}`, base.scope);
    ctx.source({ ...base, status: 'error', httpStatus, error: `mismatch: ${problems.join('; ')}` });
    setMeta('mismatch');
    ctx.leagues.degrade(
      leagueId,
      'frozen',
      metaMismatchReason(ctx.previous, division, what),
      what === 'season' ? 'meta season mismatch' : 'meta section mismatch',
    );
    return;
  }
  ctx.source({ ...base, status: 'ok', httpStatus });
  setMeta('ok');
}

/**
 * The reason a division's MaxPreps reads are skipped: config sets `maxprepsLeagueId: null` for a
 * division MaxPreps publishes no table for (the San Diego Section's Valley division in 2026-27: none
 * of its six members carries a MaxPreps league, DATA-SOURCES §2). Steps 03 and 04 make no request for
 * it (never `/leagues/null/v1`), record its meta and reported table as 'skipped', and log this sentence;
 * the division's cross-check reads the same fact from config (src/domain/standings/cross-check.ts buildCrossCheck).
 */
export const NO_MAXPREPS_TABLE_REASON = 'MaxPreps publishes no table for this division';

export async function stepLeagueMeta(ctx: PipelineContext, state: RunState): Promise<void> {
  for (const leagueId of ctx.leaguesInRun()) {
    for (const division of getLeague(leagueId).divisions) {
      if (division.maxprepsLeagueId === null) {
        const info = state.divisions.get(division.id);
        if (info) info.meta = 'skipped';
        ctx.log(`  league metadata ${division.id}: skipped (${NO_MAXPREPS_TABLE_REASON})`);
        continue;
      }
      await readMeta(ctx, state, leagueId, division.id);
    }
  }
}
