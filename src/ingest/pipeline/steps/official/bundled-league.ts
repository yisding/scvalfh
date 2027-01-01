/**
 * Step 07 for a league whose schedule is a file this repo holds (data/<sport>/official/; the BVAL, PCAL and MCAL):
 * loaded and validated (schema, config, assertDoubleRoundRobin), checked for a later revision, and matched with the
 * 'two-phase' matcher.
 *
 * A file that fails puts its divisions in `degradedDivisions` (classified by MaxPreps' league flag this run, the league
 * `degraded`). A document whose hash is not `bundledSha256` was revised after our copy: a BVAL one is read live
 * ('official-text', src/ingest/official/bval-live.ts) and its fixtures replace the division's, with no warning. Any
 * other revised document, or a posted change ('official-changes'), marks the row stale, the division `revisedUpstream`
 * and the league `partial`, with one warning, and the bundled fixtures are still used.
 *
 * A division last published from its live document is known to differ from the file, so while that document cannot be
 * checked or read it gets the last publication's annotations back, as a live grid does (./live-pdf-league.ts).
 */

import type { DivisionConfig, LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { divisionDisplay } from '../../../../catalog/leagues/league-names';
import type { DocumentDivision } from '../../../../catalog/leagues/official-documents';
import type { OfficialFixture } from '../../../../model/game';
import type { DivisionId } from '../../../../model/ids';
import type { SourceStatus } from '../../../../model/run-report';
import { googleDocTextUrl, readLiveBvalSchedule } from '../../../official/bval-live';
import { loadBundledFixtures } from '../../../official/official-schema';
import { assertDoubleRoundRobin } from '../../../official/validate';
import type { RunContext } from '../../contract';
import { carriedFromOf } from '../../previous';
import { fetchResource } from './fetch';
import type { StepState } from './match-league';
import { carryDivision, matchLeague } from './match-league';
import { changesReason, revisionReason, validationReason } from './reasons';

/** A division's source row, by what its fixtures were read from. The next run tells by it which it was. */
const scheduleLabel = (d: DocumentDivision, from: 'live document' | 'bundled copy'): string => `${divisionDisplay(d.id)} official schedule (${from})`;

/**
 * A revised BVAL division's live document (its Google Doc's text export), read by the build's own parser
 * (src/ingest/official/bval-live.ts): its fixtures, or why it could not be read (`null`: the league has no live document).
 */
async function readRevisedDivision(
  ctx: RunContext,
  league: LeagueConfig,
  d: DocumentDivision,
): Promise<{ fixtures: OfficialFixture[] } | { error: string | null }> {
  if (league.id !== 'bval' || googleDocTextUrl(d.official.scheduleUrl) === null) return { error: null };
  const res = await fetchResource(ctx, { kind: 'official-text', division: d.id });
  if ('failed' in res) return { error: res.failed.error };
  try {
    return { fixtures: readLiveBvalSchedule(d.id, res.ok.body) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export async function runBundledLeague(ctx: RunContext, league: LeagueConfig, divisions: readonly DocumentDivision[], state: StepState): Promise<void> {
  const scopeOf = (d: DivisionConfig) => ({ league: league.id, division: d.id });

  // 1. Load + validate. Any failure degrades every division of the file.
  let fixtures: OfficialFixture[] = [];
  let failure: string | null = null;
  try {
    fixtures = loadBundledFixtures(league.id).filter((f) => divisions.some((d) => d.id === f.division));
    for (const d of divisions) assertDoubleRoundRobin(fixtures.filter((f) => f.division === d.id), d.id);
  } catch (err) {
    failure = err instanceof Error ? err.message : String(err);
  }
  // 2. Revision checks. A BVAL document revised after our copy is read live (readRevisedDivision) and its fixtures
  //    replace the bundled ones for that division: no warning, the revision is simply used. Any other revised
  //    document, or a BVAL one that cannot be read, keeps the bundled fixtures with ONE warning, the row stale, the
  //    division `revisedUpstream` and the league `partial`.
  const revisionRows: SourceStatus[] = [];
  const liveFixtures = new Map<DivisionId, OfficialFixture[]>();
  /** The divisions whose document is still the one the file was made from. */
  const unrevised = new Set<DivisionId>();
  for (const d of divisions) {
    const base = {
      id: d.official.source,
      kind: 'official-revision-check' as const,
      scope: scopeOf(d),
      label: `${divisionDisplay(d.id)} official schedule revision check`,
      url: d.official.revisionCheckUrl ?? d.official.scheduleUrl,
      fetchedAt: ctx.fetchedAt,
    };
    if (!ctx.args.official) {
      revisionRows.push({ ...base, status: 'skipped', error: 'disabled (--no-official)' });
      continue;
    }
    const res = await fetchResource(ctx, { kind: 'official-revision', division: d.id });
    if ('failed' in res) {
      if (res.failed.status === 'error') ctx.warn(`${d.id} revision check failed: ${res.failed.error}`, base.scope);
      revisionRows.push({ ...base, ...res.failed });
      continue;
    }
    const hash = res.ok.body.trim().toLowerCase();
    if (hash === d.official.bundledSha256) {
      unrevised.add(d.id);
      revisionRows.push({ ...base, status: 'ok', httpStatus: res.ok.httpStatus });
      continue;
    }
    const live = failure === null ? await readRevisedDivision(ctx, league, d) : { error: null };
    if ('fixtures' in live) {
      liveFixtures.set(d.id, live.fixtures);
      revisionRows.push({ ...base, status: 'ok', httpStatus: res.ok.httpStatus });
      ctx.log(`  ${d.id}: ${league.shortName} revised the schedule after our copy; using the live document (${live.fixtures.length} fixtures)`);
      continue;
    }
    const reason = revisionReason(d, league);
    revisionRows.push({ ...base, status: 'stale', httpStatus: res.ok.httpStatus, error: reason });
    state.revisedUpstream.add(d.id);
    const why = live.error === null ? '' : ` (the new document could not be read: ${live.error})`;
    ctx.warn(`${d.id}: ${reason}${why}`, base.scope);
    ctx.degrade(league.id, 'partial', reason, 'upstream revised');
  }
  const carried = new Set<DivisionId>();
  for (const d of failure === null ? divisions : []) {
    const wasLive = ctx.previous?.sources.some((r) => r.label === scheduleLabel(d, 'live document')) ?? false;
    if (wasLive && !liveFixtures.has(d.id) && !unrevised.has(d.id) && carryDivision(ctx, state, league.id, d.id)) carried.add(d.id);
  }
  if (liveFixtures.size > 0 || carried.size > 0) {
    // Division by division in config order, as the bundle is (each live division's own rows are in bundle order).
    const bundled = fixtures.filter((f) => !carried.has(f.division));
    fixtures = divisions.flatMap((d) => liveFixtures.get(d.id) ?? bundled.filter((f) => f.division === d.id));
  }

  for (const d of divisions) {
    const label = scheduleLabel(d, liveFixtures.has(d.id) || carried.has(d.id) ? 'live document' : 'bundled copy');
    const base = {
      id: d.official.source,
      kind: 'official-schedule' as const,
      scope: scopeOf(d),
      label,
      url: d.official.scheduleUrl,
      fetchedAt: ctx.fetchedAt,
    };
    ctx.source(
      failure !== null
        ? { ...base, status: 'error', error: failure }
        : carried.has(d.id)
          ? { ...base, status: 'stale', carriedFrom: carriedFromOf(ctx.previous, (r) => r.label === label), error: 'the document could not be read; its games are as last read' }
          : { ...base, status: 'ok', rowCount: fixtures.filter((f) => f.division === d.id).length },
    );
  }
  if (failure !== null) {
    ctx.warn(`${league.shortName.toLowerCase()} official file: ${failure}`, { league: league.id });
    for (const d of divisions) {
      state.degradedDivisions.add(d.id);
      carryDivision(ctx, state, league.id, d.id);
    }
    ctx.degrade(league.id, 'degraded', validationReason(league), 'official file invalid');
  }
  for (const row of revisionRows) ctx.source(row);

  // 3. The league's posted-changes page (MCAL Schedir.htm).
  if (league.officialChanges !== null) {
    const changes = league.officialChanges;
    const base = {
      id: divisions[0].official.source,
      kind: 'official-revision-check' as const,
      scope: { league: league.id },
      label: `${league.shortName} schedule changes`,
      url: changes.url,
      fetchedAt: ctx.fetchedAt,
    };
    if (!ctx.args.official) {
      ctx.source({ ...base, status: 'skipped', error: 'disabled (--no-official)' });
    } else {
      const res = await fetchResource(ctx, { kind: 'official-changes', league: league.id });
      if ('failed' in res) {
        if (res.failed.status === 'error') ctx.warn(`${league.id} changes check failed: ${res.failed.error}`, base.scope);
        ctx.source({ ...base, ...res.failed });
      } else if (res.ok.body.trim().toLowerCase() === changes.sha256) {
        ctx.source({ ...base, status: 'ok', httpStatus: res.ok.httpStatus });
      } else {
        const reason = changesReason(league);
        ctx.source({ ...base, status: 'stale', httpStatus: res.ok.httpStatus, error: reason });
        for (const d of divisions) state.revisedUpstream.add(d.id);
        ctx.degrade(league.id, 'partial', reason, 'schedule changes posted');
      }
    }
  }

  // 4. Match.
  if (failure !== null) return;
  for (const d of divisions) if (!carried.has(d.id)) state.readDivisions.add(d.id);
  state.fixtures.push(...fixtures);
  matchLeague(ctx, league, fixtures, state);
}
