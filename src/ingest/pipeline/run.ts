/**
 * One refresh, from the outside world to the snapshot: `runPipeline` is its table of contents. A line is a stage
 * (./stages.ts records what it decided), the stage's rules are its step's, and each step's header says what it reads,
 * decides and writes.
 *
 *   01     window      out of season: log, write nothing, exit 0 (unless --force)
 *   02-06  primary     the build's primary source (./primary.ts): MaxPreps' five steps, or a league's own schedule page
 *     02   bootstrap   season ids other than the config's → RUN ABORT
 *     03   metas       wrong season, year or section → LEAGUE FREEZE (a)
 *     04   reported    unreadable table → SOURCE STALE (carried)
 *     05   schedules   failed feed → carried; half of a league's feeds or more → LEAGUE FREEZE (b)
 *     06   normalize   rows → games: exclusions, phantom pairs, the carry from stored claims
 *   07     official    the leagues' own schedules
 *   08     sblive      si.com: missing results and the score cross-check
 *   09     secondary   the school calendars; CCS and the brackets; the San Diego Section's bracket sheet
 *   10     classify    which record each game counts for
 *   11     guards      finals regression → LEAGUE FREEZE (c); a frozen league's games; systemic outage → RUN ABORT
 *   11b    cifss       the cifsshome.org score cross-check (a report: it never changes a game)
 *   11c    results     the editor's listings and corrections, tallies, and every final's GameResult
 *   12     standings   the tables, the cross-check with the reported ones, each league's health
 *   13     assemble    the snapshot, held to its schema (a failure → RUN ABORT), and its meta file
 *
 * RUN ABORT writes nothing, so the previous snapshot stays. LEAGUE FREEZE publishes the league as the previous snapshot
 * had it. SOURCE STALE carries one source's previous answer. Held by tests/ingest/pipeline/run.test.ts.
 */

import type { PipelineContext } from './context';
import type { PipelineResult, PipelineSteps } from './contract';
import { ccsBrackets, cifss, classify, guards, official, primary, publishRun, results, sblive, schoolCalendars, sdsSheet, startRun } from './stages';
import { stepWindow } from './steps/window-step';

/** Runs the thirteen steps. Null when the season window stops the run: nothing was fetched, and there is nothing to write. */
export async function runPipeline(ctx: PipelineContext, steps: PipelineSteps): Promise<PipelineResult | null> {
  if (!stepWindow(ctx)) return null; // 01

  const run = startRun(ctx);
  await primary(run); // 02-06
  await official(run, steps.official); // 07
  await sblive(run, steps.sblive); // 08
  await schoolCalendars(run); // 09
  await ccsBrackets(run);
  await sdsSheet(run);
  classify(run); // 10
  guards(run); // 11, may throw RunAbort
  await cifss(run); // 11b
  results(run); // 11c
  return publishRun(run); // 12-13, may throw RunAbort
}
