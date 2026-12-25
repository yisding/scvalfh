/**
 * Step 11b, cifss: cifsshome.org's scores beside the ones the snapshot will publish, which is why it runs after the
 * guards.
 *
 * Reads   one listing per Section this sport compares with (CIFSS_SECTIONS_READ), season to date, every page of it
 *         (`cifss-scores`).
 * Decides in src/ingest/crosscheck/cifss-crosscheck.ts: agreements, conflicts, and games only it lists.
 * Writes  `state.cifssCrossCheck` and a source row per Section. It never changes a game; step 11c weighs the conflicts.
 * Fails   never the run. The report is all or nothing, so it never flaps with a single page: unless every Section was
 *         read in full, the previous report is carried with only the rows still true of this run's games, and a failed
 *         Section's row is stale. A Section the corpus lacks is 'skipped'.
 *
 * Held by tests/ingest/pipeline/cifss-step.test.ts.
 */

import { carryCifssCrossCheck, compareCifss } from '../../crosscheck/cifss-crosscheck';
import type { NonGame } from '../../crosscheck/cifss-crosscheck';
import { CIFSS_SECTIONS, CIFSS_SECTIONS_READ, CIFSS_SEASON_FROM, cifssListingUrl, parseCifssPage } from '../../sources/cifss';
import type { CifssRow } from '../../sources/cifss';
import { SPORT } from '../../../catalog/sports/current';
import type { CifssSectionKey } from '../../../catalog/sports/shape';
import { getTeamById } from '../../../catalog/teams/teams';
import { resolveTeam } from '../../../catalog/teams/resolve-team';
import { sideJoinKey, unorderedPairKey } from '../../../catalog/teams/team-keys';
import type { CifssCrossCheck, SourceStatus } from '../../../model/run-report';
import { classifyFetchError } from '../read';
import { dateKeyOf } from '../../sources/maxpreps/games';
import type { PipelineContext } from '../context';
import { carriedFromOf } from '../previous';
import type { RunState } from '../state';

/** A Section listing longer than this many pages is read no further (and warned about). */
export const CIFSS_MAX_PAGES = 60;

const label = (section: CifssSectionKey): string =>
  `cifsshome.org ${CIFSS_SECTIONS.find((s) => s.key === section)?.name ?? section} ${SPORT.noun}`;

interface SectionRead {
  section: CifssSectionKey;
  outcome: 'ok' | 'error' | 'skipped';
  rows: CifssRow[];
  httpStatus?: number;
  error?: string;
}

async function readSection(ctx: PipelineContext, section: CifssSectionKey): Promise<SectionRead> {
  const rows: CifssRow[] = [];
  let lastPage = 1;
  let httpStatus: number | undefined;
  for (let page = 1; page <= lastPage; page += 1) {
    try {
      const res = await ctx.transport.get({ kind: 'cifss-scores', section, page, through: ctx.today });
      const parsed = parseCifssPage(res.body, section, (m) => ctx.log(`  cifss ${section}: ${m}`));
      // A page the pagination named but that lists nothing is a truncated read, not the end of the listing.
      if (page > 1 && parsed.listed === 0) throw new Error('a listed page has no rows');
      rows.push(...parsed.rows);
      httpStatus = res.httpStatus;
      if (page === 1) {
        lastPage = Math.min(parsed.lastPage, CIFSS_MAX_PAGES);
        if (parsed.lastPage > CIFSS_MAX_PAGES) {
          ctx.warn(`cifss ${section}: ${parsed.lastPage} pages listed, reading the first ${CIFSS_MAX_PAGES}`);
        }
      }
    } catch (err) {
      const failed = classifyFetchError(err);
      const where = page === 1 ? '' : ` (page ${page} of ${lastPage})`;
      if (failed.status === 'error') ctx.warn(`${label(section)} failed${where}: ${failed.error}`);
      return { section, outcome: failed.status, rows: [], httpStatus: failed.httpStatus, error: `${failed.error}${where}` };
    }
  }
  return { section, outcome: 'ok', rows, httpStatus };
}

/** MaxPreps contests that are not games: reported Deleted this run, or dropped by the pipeline. */
function nonGamesOf(ctx: PipelineContext, state: RunState): NonGame[] {
  const out: NonGame[] = [];
  for (const r of state.rows) {
    if (r.calculatedFields.contestState !== 1 || r.contest.teams.length !== 2) continue;
    const [a, b] = r.contest.teams.map((t) =>
      sideJoinKey({ slug: (t.teamId ? getTeamById(t.teamId)?.slug : undefined) ?? null, name: t.name ?? '' }),
    );
    out.push({ dateKey: dateKeyOf(r.contest.date), pairKey: unorderedPairKey(a, b) });
  }
  for (const d of ctx.dropped.all()) {
    if (d.dateKey === null || d.teams.length !== 2) continue;
    const [a, b] = d.teams.map((name) => sideJoinKey({ slug: resolveTeam(name)?.slug ?? null, name }));
    out.push({ dateKey: d.dateKey, pairKey: unorderedPairKey(a, b) });
  }
  return out;
}

function carry(ctx: PipelineContext, state: RunState, why: string): CifssCrossCheck | undefined {
  const prior = ctx.previous?.cifssCrossCheck;
  ctx.log(`  cifss: ${why} — ${prior ? 'carried the previous cross-check' : 'no earlier cross-check to carry'}`);
  return prior ? carryCifssCrossCheck(prior, state.games) : undefined;
}

export async function stepCifss(ctx: PipelineContext, state: RunState): Promise<CifssCrossCheck | undefined> {
  if (!ctx.args.cifss) return carry(ctx, state, 'skipped (--no-cifss)');

  const reads: SectionRead[] = [];
  for (const { key } of CIFSS_SECTIONS_READ) reads.push(await readSection(ctx, key));

  const failed = reads.some((r) => r.outcome === 'error');
  const complete = reads.every((r) => r.outcome === 'ok');
  for (const r of reads) {
    const base: Omit<SourceStatus, 'status'> = {
      id: 'cifss',
      kind: 'cifss-scores',
      label: label(r.section),
      url: cifssListingUrl(r.section, { from: CIFSS_SEASON_FROM, to: ctx.today }),
      fetchedAt: ctx.fetchedAt,
    };
    const httpStatus = r.httpStatus !== undefined ? { httpStatus: r.httpStatus } : {};
    if (r.outcome === 'ok') ctx.source({ ...base, status: 'ok', ...httpStatus, rowCount: r.rows.length });
    else ctx.source({ ...base, status: r.outcome, ...httpStatus, error: r.error });
  }

  if (!complete) {
    const result = carry(ctx, state, failed ? 'a Section listing failed' : 'not every Section was read');
    if (failed && result) {
      for (const r of reads.filter((x) => x.outcome === 'error')) {
        const pick = (row: SourceStatus) => row.id === 'cifss' && row.label === label(r.section);
        ctx.sources.markStale(pick, 'previous cifsshome.org cross-check carried forward', carriedFromOf(ctx.previous, pick));
      }
    }
    return result;
  }

  const rows = reads.flatMap((r) => r.rows);
  const { report, ambiguous, nonGameMatches } = compareCifss(state.games, rows, {
    cifssFetchedAt: ctx.fetchedAt,
    nonGames: nonGamesOf(ctx, state),
  });
  for (const a of ambiguous) ctx.log(`  cifss: ${a}: two schools entered different scores, neither MaxPreps', not compared`);
  for (const c of report.conflicts) ctx.log(`  cifss conflict ${c.dateKey} ${c.label}: ${c.note}`);
  ctx.log(
    `  cifss: ${rows.length} rows · compared ${report.compared} · agree ${report.agreements} · ` +
      `conflicts ${report.conflicts.length} · MaxPreps unscored ${report.cifssOnlyScored.length} · ` +
      `not on MaxPreps ${report.notOnMaxPreps.length} · deleted or dropped on MaxPreps ${nonGameMatches}`,
  );
  return report;
}
