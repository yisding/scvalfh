/**
 * Step 08, sblive: si.com's scores, where MaxPreps has none or has another.
 *
 * Reads   the statewide scoreboards of the trailing 14 days, the league scoreboards of the days those cut short
 *         (./sblive/scoreboards.ts), and the team pages the backfill still needs (./sblive/team-pages.ts).
 * Decides owner decision D2's fills (src/ingest/crosscheck/backfill.ts), then the agreements, conflicts and si.com-only
 *         rows over what they left (src/ingest/crosscheck/sblive-crosscheck.ts).
 * Writes  its decisions by contest, the games only si.com has, the fixtures still unmatched, `sbliveCrossCheck` and a
 *         source row per page. The run keeps the fills as claims.
 * Fails   SOURCE STALE, never the run: a fill whose page was not read this run is applied again while still eligible
 *         (rule 10), and that page's row is stale.
 *
 * A fill is decided again only by si.com data that covers it. The earlier fills, and the disagreements a run with no
 * si.com data keeps, come from the si.com claims, or from the previous snapshot where the context has no claim store (a
 * test's own). When nothing was read the previous report is carried with only the rows still true of this run's games:
 * it is run history, not a game's data. Held by tests/ingest/pipeline/sblive-step.test.ts,
 * sblive-league-scoreboards.test.ts and sblive-malformed.test.ts.
 */

import {
  carriedConflicts,
  conflictsFromSnapshot,
  storedConflictsOf,
  storedFillsOf,
} from '../../claims/sources/sblive-claims';
import type { SbliveStageDecisions } from '../../claims/sources/sblive-claims';
import { decideBackfill } from '../../crosscheck/backfill';
import {
  applyReconcile,
  carryCrossCheck,
  decideReconcile,
  emptyCrossCheck,
  withBackfill,
} from '../../crosscheck/sblive-crosscheck';
import type { Game, OfficialFixture } from '../../../model/game';
import type { SbliveCrossCheck } from '../../../model/run-report';
import type { RunContext, SbliveStep, SbliveStepResult } from '../contract';
import { applyBackfillDecision } from '../../crosscheck/backfill/apply';
import { earlierFillsOf } from '../../crosscheck/backfill/rule10-carry';
import { cleanSbliveRows, scoreboardCoverage } from '../../crosscheck/backfill/sblive-rows';
import type { BackfillDecisions, BackfillInput, BackfillResult } from '../../crosscheck/backfill/types';
import { dedupeSbliveGames, SBLIVE_GAME_PATH_PREFIX } from '../../sources/sblive/games';
import type { SbliveGame } from '../../sources/sblive/games';
import { record } from './sblive/attempts';
import { readScoreboards } from './sblive/scoreboards';
import { readTeamPages } from './sblive/team-pages';

/** D2 over the stage's input (rules 2-4 and 10), with the earlier fills from the claims, and the games it leaves. */
function backfillOf(
  ctx: RunContext,
  input: Omit<BackfillInput, 'previous' | 'earlier' | 'today' | 'fetchedAt' | 'moves'>,
): { decided: BackfillDecisions; result: BackfillResult } {
  const decided = decideBackfill({
    ...input,
    today: ctx.today,
    previous: null,
    earlier: ctx.claims ? storedFillsOf(ctx.claims) : earlierFillsOf(ctx.previous),
    fetchedAt: ctx.fetchedAt,
    moves: ctx.editor?.moves,
  });
  const games = [...input.games.map((g) => applyBackfillDecision(g, decided.byContestId.get(g.contestId))), ...decided.created.map((c) => c.game)];
  const { byContestId: _byContestId, created: _created, consumed: _consumed, ...report } = decided;
  void [_byContestId, _created, _consumed];
  return { decided, result: { games, ...report } };
}

/**
 * What the step hands the run beside its games: whether si.com was read and the rows read (`rows` null: not read),
 * and the stage's decisions (D2's, and the disagreement each game carries). Each is left out when it holds nothing, so a step that read and
 * decided nothing returns only its games, fixtures and report.
 */
function handover(rows: SbliveGame[] | null, decided: BackfillDecisions, reconcile: SbliveStageDecisions['reconcile']): Partial<SbliveStepResult> {
  const decisions: SbliveStageDecisions = { backfill: decided.byContestId, reconcile, created: decided.created.map((c) => c.game) };
  const any = decisions.backfill.size > 0 || decisions.reconcile.size > 0 || decisions.created.length > 0;
  return { ...(rows ? { read: true } : {}), ...(rows?.length ? { rows } : {}), ...(any ? { decisions } : {}) };
}

/**
 * A run that read no si.com data: the earlier fills are re-applied where still eligible, each game keeps the
 * disagreement it published while it still shows the same scores, and the previous cross-check is carried with
 * only the rows still true of this run's games.
 */
function withoutSblive(ctx: RunContext, games: Game[], unmatched: OfficialFixture[], why: string): SbliveStepResult {
  const { decided, result } = backfillOf(ctx, { games, unmatched, sblive: [], sbliveFailed: true });
  for (const w of result.warnings) ctx.warn(`sblive: ${w}`);
  const conflicts = carriedConflicts(result.games, ctx.claims ? storedConflictsOf(ctx.claims) : conflictsFromSnapshot(ctx.previous));
  const carriedGames = result.games.map((g) => applyReconcile(g, conflicts.get(g.contestId)));
  const prior = ctx.previous?.sbliveCrossCheck;
  let crossCheck: SbliveCrossCheck | undefined;
  if (prior) crossCheck = carryCrossCheck(prior, carriedGames, result.rows);
  else if (result.rows.length) crossCheck = { ...emptyCrossCheck(ctx.fetchedAt), backfilled: result.rows };
  ctx.log(
    `  sblive: ${why} — ${prior ? 'carried the previous cross-check' : 'no earlier cross-check to carry'}` +
      ` and ${result.rows.length} earlier si.com ${result.rows.length === 1 ? 'score' : 'scores'} still eligible`,
  );
  ctx.trace?.push({ stage: 'sblive', kind: 'decide', input: { games, sblive: null }, games: carriedGames });
  return { games: carriedGames, unmatched: result.unmatched, sbliveCrossCheck: crossCheck, ...handover(null, decided, conflicts) };
}

export const stepSblive: SbliveStep = async (ctx, input): Promise<SbliveStepResult> => {
  const games = [...input.games];
  const unmatched = [...input.unmatched];
  if (!ctx.args.sblive) {
    ctx.log('  sblive: skipped (--no-sblive)');
    return withoutSblive(ctx, games, unmatched, 'not read (--no-sblive)');
  }

  // 1-2. The pages: the scoreboards, then the team pages D2 still needs.
  const boards = await readScoreboards(ctx, games, unmatched);
  const teams = await readTeamPages(ctx, games, unmatched, boards.rows);
  const attempts = [...boards.attempts, ...teams.attempts];
  const ok = attempts.filter((a) => a.outcome === 'ok').length;
  const failed = attempts.filter((a) => a.outcome === 'error').length;

  // 3a. every si.com request failed: re-apply what is still eligible, carry the previous report.
  if (ok === 0 && failed > 0) {
    record(ctx, attempts, true);
    ctx.warn('sblive: every request failed');
    return withoutSblive(ctx, games, unmatched, 'every request failed');
  }

  // 3b. nothing was read (nothing to read, or nothing in the corpus): no si.com data this run.
  if (ok === 0) {
    record(ctx, attempts, false);
    ctx.log('  sblive: no si.com page was read this run');
    return withoutSblive(ctx, games, unmatched, 'nothing read');
  }

  // What this run consulted: a scoreboard row of the pair near the date, or a team page of either side.
  const scoreboardCovers = scoreboardCoverage(boards.rows);
  const okPages = new Set(
    attempts.flatMap((a) => (a.outcome === 'ok' && a.row.kind === 'sblive-team-games' && a.row.scope?.team ? [a.row.scope.team] : [])),
  );
  const consulted = (pairKey: string, date: string): boolean =>
    scoreboardCovers(pairKey, date) || pairKey.split('~').some((slug) => okPages.has(slug));

  const cleaned = cleanSbliveRows([...boards.rows, ...teams.rows]);
  if (cleaned.junkPath.length) {
    ctx.log(`  sblive: ignored ${cleaned.junkPath.length} rows outside ${SBLIVE_GAME_PATH_PREFIX} (${cleaned.junkPath.map((g) => g.sbliveGameId).join(', ')})`);
  }
  if (cleaned.ignored.length) {
    ctx.log(`  sblive: dropped ${cleaned.ignored.length} JV-only/withdrawn rows (${cleaned.ignored.map((g) => g.sbliveGameId).join(', ')})`);
  }
  const { decided, result } = backfillOf(ctx, { games, unmatched, sblive: cleaned.rows, sbliveFailed: false, consulted });
  for (const w of result.warnings) ctx.warn(`sblive: ${w}`);
  // Failed pages are stale (not merely errors) when an earlier si.com score was carried in their place.
  record(ctx, attempts, result.carried.length > 0);
  for (const r of result.rows) ctx.log(`  sblive: published si.com ${r.rule} ${r.dateKey} ${r.label} (${r.sblive.away}-${r.sblive.home})`);

  // The statewide scoreboard is STATEWIDE: rows with no registry side can never join.
  const deduped = dedupeSbliveGames(cleaned.rows);
  const relevant = deduped.filter((g) => g.sides.some((s) => s.slug !== null));
  const rec = decideReconcile(result.games, relevant, { sbliveFetchedAt: ctx.fetchedAt, today: ctx.today, skipped: result.skipped });
  const out = result.games.map((g) => applyReconcile(g, rec.byContestId.get(g.contestId)));
  const crossCheck = withBackfill(rec.report, result);
  for (const c of crossCheck.conflicts) ctx.warn(`score conflict ${c.dateKey} ${c.label}: ${c.note}`);
  ctx.log(
    `  sblive: ${deduped.length} rows (${relevant.length} with a registry side) · ` +
      `matched ${crossCheck.compared} · agree ${crossCheck.agreements} · conflicts ${crossCheck.conflicts.length} · ` +
      `backfilled ${crossCheck.backfilled.length} · si.com-only ${crossCheck.sbliveOnlyScored.length} · unmatched ${rec.unmatched}`,
  );
  ctx.trace?.push({ stage: 'sblive', kind: 'decide', input: { games, sblive: cleaned.rows }, games: out });
  return { games: out, unmatched: result.unmatched, sbliveCrossCheck: crossCheck, ...handover(cleaned.rows, decided, rec.byContestId) };
};
