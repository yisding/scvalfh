/**
 * Step 07 for a league whose schedule is read live, from its grid PDFs (the SCVAL): each division's grid text
 * ('scval-pdf-text') parsed, its membership compared with the registry's (warnings only: alignment stays the
 * registry's), and matched with the 'legacy' matcher. Then the standings index is polled ('scval-standings-index').
 *
 * A grid that fails or parses to nothing counts as not read, and its division gets the last publication's annotations
 * back. Publishing an empty division on the strength of a 200 would blank it.
 */

import type { LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { divisionDisplay } from '../../../../catalog/leagues/league-names';
import type { DocumentDivision } from '../../../../catalog/leagues/official-documents';
import type { OfficialFixture } from '../../../../model/game';
import type { DivisionId } from '../../../../model/ids';
import type { SourceStatus } from '../../../../model/run-report';
import { diffMembership } from '../../../official/membership';
import { SCVAL_STANDINGS_INDEX, findStandingsPdfLink, listFieldHockeyLinks } from '../../../sources/scval/requests';
import { parseSchedulePdfText } from '../../../sources/scval/schedule-grid';
import type { RunContext } from '../../contract';
import { carriedFromOf } from '../../previous';
import { fetchResource } from './fetch';
import type { StepState } from './match-league';
import { carryDivision, matchLeague } from './match-league';

export async function runLivePdfLeague(ctx: RunContext, league: LeagueConfig, divisions: readonly DocumentDivision[], state: StepState): Promise<void> {
  const fixtures: OfficialFixture[] = [];
  const read = new Set<DivisionId>();
  const rows = new Map<DivisionId, SourceStatus>();

  for (const d of divisions) {
    const base = {
      id: d.official.source,
      kind: 'official-schedule' as const,
      scope: { league: league.id, division: d.id },
      label: `${divisionDisplay(d.id)} official schedule (PDF)`,
      url: d.official.scheduleUrl,
      fetchedAt: ctx.fetchedAt,
    };
    if (!ctx.args.official) {
      rows.set(d.id, { ...base, status: 'skipped', error: 'disabled (--no-official)' });
      continue;
    }
    const res = await fetchResource(ctx, { kind: 'scval-pdf-text', division: d.id });
    if ('failed' in res) {
      if (res.failed.status === 'error') ctx.warn(`${d.id} official schedule PDF failed: ${res.failed.error}`, base.scope);
      else ctx.log(`  ${d.id} official schedule PDF skipped: ${res.failed.error}`);
      rows.set(d.id, { ...base, ...res.failed });
      continue;
    }
    const schedule = parseSchedulePdfText(res.ok.body, d.id);
    for (const w of schedule.warnings) ctx.warn(`${league.shortName.toLowerCase()} ${d.id}: ${w}`, base.scope);
    // Membership diff: a WARNING only. Alignment stays the registry's.
    for (const w of diffMembership(schedule).warnings) ctx.warn(`${league.shortName.toLowerCase()} ${w}`, base.scope);
    // Only a grid that yielded rows counts as read: a 200 that parses to nothing is a structural
    // change upstream, and publishing an empty division on the strength of it would blank it.
    if (schedule.fixtures.length > 0) {
      read.add(d.id);
      fixtures.push(...schedule.fixtures);
      rows.set(d.id, { ...base, status: 'ok', httpStatus: res.ok.httpStatus, rowCount: schedule.fixtures.length });
    } else {
      rows.set(d.id, { ...base, status: 'error', httpStatus: res.ok.httpStatus, rowCount: 0, error: 'the schedule PDF held no fixtures' });
    }
    ctx.log(`  ${d.id}: ${schedule.fixtures.length} official fixtures, crossover ${schedule.crossoverDate ?? 'n/a'}`);
  }

  for (const d of read) state.readDivisions.add(d);
  state.fixtures.push(...fixtures);
  if (fixtures.length > 0) matchLeague(ctx, league, fixtures, state);

  // Per division: a grid that was not read gets its previous annotations back, stamped with when
  // that grid was last read (carriedFromOf follows a row that was itself carried).
  for (const d of divisions) {
    if (read.has(d.id)) continue;
    const carried = carryDivision(ctx, state, league.id, d.id);
    const row = rows.get(d.id);
    const carriedFrom = carriedFromOf(ctx.previous, (r) => r.kind === 'official-schedule' && r.scope?.division === d.id);
    if (carried && row && row.status === 'error' && carriedFrom) {
      rows.set(d.id, { ...row, status: 'stale', carriedFrom });
    } else if (carried && row && carriedFrom) {
      rows.set(d.id, { ...row, carriedFrom });
    }
  }
  for (const d of divisions) {
    const row = rows.get(d.id);
    if (row) ctx.source(row);
  }

  // The standings-index poll (a 2026-27 standings PDF, none yet).
  const indexBase = {
    id: divisions[0]?.official.source ?? 'scval-pdf',
    kind: 'standings-index' as const,
    scope: { league: league.id },
    label: `${league.shortName} standings index`,
    url: SCVAL_STANDINGS_INDEX,
    fetchedAt: ctx.fetchedAt,
  };
  if (!ctx.args.official) {
    ctx.source({ ...indexBase, status: 'skipped', error: 'disabled (--no-official)' });
    return;
  }
  const idx = await fetchResource(ctx, { kind: 'scval-standings-index' });
  if ('failed' in idx) {
    if (idx.failed.status === 'error') ctx.warn(`${league.shortName.toLowerCase()} standings index failed: ${idx.failed.error}`, indexBase.scope);
    ctx.source({ ...indexBase, ...idx.failed });
    return;
  }
  const link = findStandingsPdfLink(idx.ok.body);
  const links = listFieldHockeyLinks(idx.ok.body);
  state.officialStandingsPdfUrl = link?.url ?? null;
  ctx.source({ ...indexBase, status: 'ok', httpStatus: idx.ok.httpStatus, rowCount: links.length });
  ctx.log(`  ${league.shortName.toLowerCase()} standings index: ${links.length} field-hockey link(s); standings PDF ${link ? link.href : 'not published yet'}`);
}
