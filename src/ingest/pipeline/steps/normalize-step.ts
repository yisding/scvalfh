/**
 * Step 06, normalize: the schedule rows become this run's games, and the view starts from them.
 *
 * Reads   `state.rows`, the stored MaxPreps claims and the editor's claims.
 * Decides in src/ingest/claims/sources/maxpreps-claims.ts: one claim per contest onto its fixture; the ledger's day and
 *         host; which contests are excluded or are phantom pairs, each of which goes to the published `dropped` list;
 *         and which stored games are carried for a team whose feed was not read.
 * Writes  the view's order and decisions, the dropped rows, and `carried` on each feed the previous publication
 *         covered.
 *
 * The carry has two guards against counting one fixture twice: a contest another feed reported Deleted this run is
 * never carried, and the same-division phantom check runs again over this run's games plus the carried ones, keeping
 * this run's row. A carried game is folded from its fixture's stored claims (src/ingest/claims/resolve.ts
 * resolveCarriedClaims) with its classification cleared: what other sources added to it stays while its feed is not
 * read, even where one of them was read this run and would now decide otherwise. Held by
 * tests/ingest/pipeline/carry.test.ts and tests/ingest/claims/.
 */

import { attachEditorClaims } from '../../claims/editor';
import { collectMaxprepsClaims, matchMaxpreps } from '../../claims/sources/maxpreps-claims';
import type { PipelineContext } from '../context';
import type { RunState } from '../state';

export function stepNormalize(ctx: PipelineContext, state: RunState): void {
  const { claims: fresh, norm, periodScores } = collectMaxprepsClaims(state.rows, ctx.fetchedAt);
  for (const w of norm.warnings) ctx.warn(w);

  // Contests another feed reported Deleted this run (contestState 1) are gone, not missing.
  const deletedThisRun = new Set(state.rows.filter((r) => r.calculatedFields.contestState === 1).map((r) => r.contest.contestId));
  const m = matchMaxpreps({
    store: ctx.claims,
    fresh,
    periodScores,
    editor: ctx.editor,
    feeds: state.feeds,
    deletedThisRun,
    tbaDropped: state.tbaDropped,
    normDropped: norm.dropped,
    lastRun: ctx.claimsAsRead.fetchedAt,
  });
  attachEditorClaims(ctx.claims, ctx.editorClaims);
  for (const id of m.unusedExclusions) ctx.log(`  exclusion no longer needed: ${id}`);
  for (const id of m.loneDuplicates) ctx.warn(`ledger: contest ${id} is published, though its entry calls it a second row of ${ctx.editor.duplicates[id]}: MaxPreps no longer lists that one`);
  for (const row of m.dropped) ctx.drop(row);

  const missing = [...state.feeds.values()].filter((f) => f.status === 'failed' || f.status === 'not-fetched');
  if (missing.length > 0 && ctx.previous) {
    // A feed counts as carried when the previous snapshot covered its team, whether its games came
    // back from the carry or from an opponent's feed this run.
    for (const f of missing) {
      if (ctx.previous.games.some((g) => g.home.teamId === f.teamId || g.away.teamId === f.teamId)) f.carried = true;
    }
    const n = m.carried.length;
    if (n > 0) ctx.log(`  carried forward ${n} ${n === 1 ? 'game' : 'games'} from the previous run's claims`);
  }

  ctx.view.start(m.view, m.decisions);
  const games = ctx.view.games('primary');
  if (ctx.trace) {
    ctx.trace.push({
      stage: 'primary',
      input: { rows: [...state.rows], feeds: [...state.feeds.values()].map((f) => ({ teamId: f.teamId, status: f.status })) },
      view: [...m.view],
      games,
      carried: [...m.carried],
    });
  }
  ctx.log(
    `  normalized: ${norm.stats.rows} rows → ${norm.games.length} contests · ` +
      `dropped ${m.droppedByConfig} by config/dedupe · ${games.length} games`,
  );
}
