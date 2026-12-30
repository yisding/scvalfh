/**
 * The refresh timer: a Cloudflare Worker that sees to it that the tournament refreshes, the NCVA league's and the hourly
 * check of all the workflows run, for two reasons.
 *
 * - **GitHub drops scheduled runs.** On the qualifiers' game days of December 2026 it started 3, 2 and 29 of the 72 due.
 *   Every ten minutes the timer asks which were due in the last half hour (schedule.ts), and starts one that has not
 *   begun on `main` since.
 * - **A score should not wait for the next of the workflow's ten-minute lines.** So while a tournament is played, a job on
 *   GitHub asks TourneyMachine every minute (watch-tournaments.yml), and every two minutes the timer looks that it is there
 *   and starts it when it is not. The timer cannot ask itself: TourneyMachine turns away requests from Cloudflare.
 *
 * Either is started by hand, as the "Run workflow" button would. The timer reads no score and writes no file: the
 * workflow does what it always did, with its own checks. docs/operations/refreshes.md, "The timer", has the reasons, and
 * docs/operations/runbook.md, "The refresh timer", the setup.
 *
 * It has no address. A tick that fails throws, so it shows as an error in Cloudflare's dashboard; the next one tries
 * again unless a run has appeared, as one can after a start that seemed to fail.
 */

import { each, isUnderWay, runsSince, start } from './github';
import { GRACE_MINUTES, isLineTick, isPlaying, lastDue, TIMED_REFRESHES, WATCH, type TimedRefresh } from './schedule';

export interface Env {
  /** A fine-grained GitHub token for this repository alone, with Actions read and write. Set in Cloudflare, never here. */
  GITHUB_DISPATCH_TOKEN?: string;
}

/**
 * Starts the run of a line GitHub dropped. When GitHub cannot say what has run, nothing has: a spare run costs less than a
 * missed one.
 */
async function startDropped({ workflow, crons, inputs, title = '' }: TimedRefresh, tick: number, token: string): Promise<void> {
  const due = lastDue(crons, tick - GRACE_MINUTES * 60_000);
  if (!due) return;
  const at = due.toISOString().slice(0, 16);
  const runs = await runsSince(workflow, due, token).catch((e: unknown) => {
    console.warn(`${workflow}: could not read its runs, starting one anyway`, e);
    return [];
  });
  if (runs.some((run) => run.display_title.includes(title))) return console.log(`${workflow}: due ${at}, already started`);
  await start(workflow, inputs, token);
  console.log(`${workflow}: due ${at}, started`);
}

/** Starts the watch while a tournament is played, unless it is under way. */
async function keepWatching(tick: number, token: string): Promise<void> {
  if (!TIMED_REFRESHES.some((r) => isPlaying(r, tick)) || (await isUnderWay(WATCH, token))) return;
  await start(WATCH, undefined, token);
  console.log(`${WATCH}: started`);
}

const timer = {
  async scheduled({ scheduledTime }: { scheduledTime: number }, env: Env): Promise<void> {
    const token = env.GITHUB_DISPATCH_TOKEN;
    if (!token) throw new Error('GITHUB_DISPATCH_TOKEN is not set (docs/operations/runbook.md, "The refresh timer")');
    const dropped = isLineTick(scheduledTime) ? TIMED_REFRESHES.map((r) => () => startDropped(r, scheduledTime, token)) : [];
    await each([() => keepWatching(scheduledTime, token), ...dropped], (act) => act());
  },
};

export default timer;
