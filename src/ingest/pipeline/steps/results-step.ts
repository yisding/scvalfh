/**
 * Step 11c, results: every final's recorded result, after the last step that can bring evidence about a game and before
 * the standings count it.
 *
 * Reads   the games through the guards, the corrections ledger (as the editor's claims), and the cifsshome.org and
 *         box-score evidence the claims hold.
 * Decides here: which of the ledger's listings to add, as no feed lists them. Per game, src/ingest/claims/resolve.ts
 *         calls `finalizeResult` (src/domain/results/result.ts) with the ledger's results.
 * Writes  the added games, a warning for each ledger fixture whose linked contest is not the game it states (reported,
 *         never applied), and a log line per game whose score, winner or tally moved.
 *
 * The box scores are the player-stats file's on disk, so one entered since that file was fetched reaches the stored
 * record a run later; the site reads the current file when it loads the snapshot (src/store/season/snapshot.ts). A
 * corpus run has none, so its output depends on the corpus alone. Held by tests/site/shared/games/results.test.ts and
 * tests/ingest/claims/.
 */

import type { EditorView } from '../../claims/editor';
import { ledgerProblems } from '../../../domain/corrections/ledger';
import { correctionProblems } from '../../../domain/results/result-correction';
import { decideAddedGames } from '../../../domain/results/added-games';
import type { ContestId } from '../../../model/ids';
import type { Game } from '../../../model/game';
import type { RunContext } from '../contract';

/** The stage's checks over `games` (each problem a warning) and the editor's listings to add, in the ledger's order. */
export function decideResults(ctx: RunContext, games: readonly Game[], editor: Pick<EditorView, 'byContest' | 'results' | 'listed'>): Game[] {
  for (const problem of [...ledgerProblems(games, editor), ...correctionProblems(games, editor.results)]) ctx.warn(problem);
  return decideAddedGames(games, ctx.fetchedAt, editor.listed);
}

/**
 * The stage's log lines: each game added from a listing, in the order the stage publishes them; each game whose
 * score, decider or tally finalizeResult changed (`input` is the stage's input, `out` what it publishes); the tally.
 */
export function logResults(ctx: RunContext, input: readonly Game[], out: readonly Game[], added: ReadonlySet<ContestId>): void {
  for (const g of out) if (added.has(g.contestId)) ctx.log(`  results: added ${g.contestId} (${g.away.name} at ${g.home.name}, ${g.dateKey}) from an official source`);
  const before = new Map(input.map((g) => [g.contestId, g]));
  const tally = { confirmed: 0, reported: 0, inferred: 0, disputed: 0 };
  for (const g of out) {
    if (!g.result) continue;
    tally[g.result.certainty] += 1;
    const was = before.get(g.contestId);
    if (!was) continue;
    const moved =
      was.home.score !== g.home.score || was.away.score !== g.away.score || was.decider !== g.decider || (was.shootout === null) !== (g.shootout === null);
    if (moved) {
      const so = g.shootout ? ` (${g.shootout.home}-${g.shootout.away} tiebreak)` : '';
      ctx.log(`  results: ${g.contestId} ${g.home.name} ${g.home.score}, ${g.away.name} ${g.away.score}${so}, ${g.result.ending}, ${g.result.certainty}: ${g.result.basis ?? ''}`);
    }
  }
  ctx.log(`  results: ${tally.confirmed} confirmed · ${tally.reported} reported · ${tally.inferred} inferred · ${tally.disputed} disputed`);
}
