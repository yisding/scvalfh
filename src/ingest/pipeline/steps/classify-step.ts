/**
 * Step 10, classify: THE classification, decided once and stored.
 *
 * Reads   the games so far and the divisions the official step degraded.
 * Decides per game, in src/ingest/claims/resolve.ts: `postseason`, then `countsFor` (src/domain/games/classify.ts; a
 *         degraded division goes by contest type, never by membership alone); then a level final marked W and L in a
 *         game that must have a winner becomes the marked side's win (src/domain/postseason/tied-final.ts), before the
 *         standings count it.
 * Writes  the log lines here: what the stage did.
 *
 * Both are rules of one game, so the stage takes no decision across games. Held by tests/ingest/pipeline/run.test.ts.
 */

import type { DivisionId } from '../../../model/ids';
import type { Game } from '../../../model/game';
import type { RunContext } from '../contract';

/** The stage's log lines, `out` being `input` classified and settled game by game. */
export function logClassification(
  ctx: Pick<RunContext, 'log'>,
  input: readonly Game[],
  out: readonly Game[],
  degradedDivisions: ReadonlySet<DivisionId>,
): void {
  // Classification never sets a decider: a game that is 'SO' now and was not is one settleLevelFinal settled.
  for (const [i, g] of out.entries()) {
    if (g.decider !== 'SO' || input[i].decider === 'SO') continue;
    const winner = g.home.result === 'W' ? g.home : g.away;
    ctx.log(`  classify: ${g.contestId} level at ${g.home.score}-${g.away.score} and marked W/L, and the game needs a winner: counted as ${winner.name}'s win`);
  }
  const counted = out.filter((g) => g.countsFor !== null).length;
  const post = out.filter((g) => g.postseason !== null).length;
  ctx.log(
    `  classify: ${counted} league ${counted === 1 ? 'game' : 'games'} · ${post} postseason` +
      (degradedDivisions.size ? ` · contest-type fallback for ${[...degradedDivisions].join(', ')}` : ''),
  );
}

