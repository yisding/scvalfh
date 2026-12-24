/**
 * Step 09, school calendars: venues and start times from the VNN and PlayOn sites of the schools whose calendar is
 * verified.
 *
 * Reads   one calendar per verified site whose team's league is in the run (`vnn-ics`).
 * Decides in src/ingest/crosscheck/school-calendars.ts: the venue to add and the start time to confirm for each varsity
 *         game. PER SITE carry: a school whose feed gave nothing this run keeps what it published before, from the VNN
 *         claims.
 * Writes  each game's decision by contest id (this run's events, then the carry), and a source row per site, stamped
 *         with when that school's own calendar was last fresh.
 * Fails   never the run: a failure is that site's source row.
 *
 * Held by tests/ingest/pipeline/school-calendars-step.test.ts.
 */

import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';
import type { ContestId } from '../../../model/ids';
import { vnnPublishedFrom } from '../../claims/sources/vnn-claims';
import type { VnnStageDecision } from '../../crosscheck/school-calendars';
import { applyVnnStageDecision, decideVnn, decideVnnCarry } from '../../crosscheck/school-calendars';
import { VNN_SITE_IDS, parseVnnIcs } from '../../sources/vnn-ics';
import type { VnnEvent } from '../../sources/vnn-ics';
import type { PipelineContext } from '../context';
import { carriedFromOf } from '../previous';
import { classifyFetchError } from '../read';
import { resourceUrl } from '../transport';

/** The calendars' stage: each game's decision by contest id, and the stage's input with them applied. */
export interface VnnStage {
  games: Game[];
  decisions: Map<ContestId, VnnStageDecision>;
}

export async function stepVnn(ctx: PipelineContext, input: readonly Game[]): Promise<VnnStage> {
  const decisions = new Map<ContestId, VnnStageDecision>();
  if (!ctx.args.vnn) {
    ctx.log('  vnn: skipped (--no-vnn)');
    return { games: [...input], decisions };
  }
  const inRun = new Set(ctx.leaguesInRun());
  const sites = VNN_SITE_IDS.filter((s) => {
    const team = getTeamBySlug(s.slug);
    return team !== undefined && inRun.has(team.league);
  });
  /** The school calendars that actually answered with events this run. */
  const answered = new Set<string>();
  const events: VnnEvent[] = [];
  for (const site of sites) {
    const key = { kind: 'vnn-ics', team: site.slug } as const;
    const team = getTeamBySlug(site.slug);
    const base = {
      id: 'vnn-ics' as const,
      kind: 'school-calendar' as const,
      scope: { league: team?.league, team: site.slug },
      label: `${site.slug} school calendar`,
      url: resourceUrl(key),
      fetchedAt: ctx.fetchedAt,
    };
    try {
      const res = await ctx.transport.get(key);
      const parsed = parseVnnIcs(res.body, site.slug);
      events.push(...parsed);
      if (parsed.length) answered.add(site.slug);
      ctx.source({ ...base, status: 'ok', httpStatus: res.httpStatus, rowCount: parsed.length });
    } catch (err) {
      const failed = classifyFetchError(err);
      if (failed.status === 'error') ctx.warn(`vnn ${site.slug} calendar failed: ${failed.error}`);
      ctx.source({ ...base, ...failed });
    }
  }
  const decided = (games: readonly Game[]) => games.map((g) => applyVnnStageDecision(g, decisions.get(g.contestId)));
  if (events.length) {
    const d = decideVnn(input, events);
    for (const [id, events] of d.decisions) decisions.set(id, { events });
    for (const w of d.warnings) ctx.warn(`vnn: ${w}`);
    ctx.log(
      `  vnn: ${events.length} field-hockey events · venues added ${d.venuesAdded} · ` +
        `times confirmed ${d.timesConfirmed} · unmatched varsity ${d.unmatched}`,
    );
  }

  // PER SITE: the venues and confirmed start times already published stay published, read from the claims that
  // recorded what each game last showed (src/ingest/claims/sources/vnn-claims.ts).
  const missing = sites.filter((s) => !answered.has(s.slug)).map((s) => s.slug);
  if (missing.length && ctx.previous) {
    const carried = decideVnnCarry(missing, decided(input), vnnPublishedFrom(ctx.claims));
    for (const [id, fill] of carried) decisions.set(id, { ...decisions.get(id), carried: fill });
    const n = input.filter((g) => carried.has(g.contestId)).length;
    if (n) {
      for (const slug of missing) {
        const label = `${slug} school calendar`;
        const carriedFrom = carriedFromOf(
          ctx.previous,
          (r) => r.id === 'vnn-ics' && (r.scope?.team === slug || r.label === label),
        );
        ctx.sources.markStale(
          (r) => r.id === 'vnn-ics' && r.label === label,
          'carried forward from the previous snapshot',
          carriedFrom,
        );
      }
      ctx.warn(
        `vnn: ${missing.join(', ')} produced no calendar events — carried ${n} ` +
          `venue/start-time ${n === 1 ? 'annotation' : 'annotations'} forward from the previous snapshot`,
      );
    }
  }
  const games = decided(input);
  return { games, decisions };
}
