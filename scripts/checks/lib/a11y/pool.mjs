/** Page loads side by side, printed as if one at a time; and which of them a sampled run makes. */
import { availableParallelism } from 'node:os';

import { direct, failRun } from './checker.mjs';

/**
 * How many page loads run at once: axe's own run is most of a load's time and is browser CPU, so one page per core.
 * SCVAL_A11Y_CONCURRENCY=1 runs them one by one.
 */
const CONCURRENCY = Math.max(1, Number(process.env.SCVAL_A11Y_CONCURRENCY) || availableParallelism());

/**
 * SCVAL_A11Y_SAMPLE=1 (ci on a pull request; a push to main and a manual run check everything) makes about half the
 * page loads. Every route and every follow run is still checked in both themes and at both widths, but not in all four
 * pairs: the n-th in light at 390 and dark at 1280 when n is even, in dark at 390 and light at 1280 when it is odd. A
 * contrast failure is a theme's and a layout failure a width's, so what a sample can miss is a failure of one theme at
 * one width only, which the full run on main reports. The runs per remembered league are each checked in one pair, the
 * j-th in pair j mod 4: they put each league's blocks through axe, the same components with other rows.
 */
export const SAMPLE = process.env.SCVAL_A11Y_SAMPLE === '1';

/**
 * Whether the page load `k` of a kind ('pairs': routes and follows; 'one': the runs per league) runs at this theme and
 * width.
 */
export function inSample(theme, width, kind, k) {
  if (!SAMPLE) return true;
  const pair = (theme === 'dark' ? 1 : 0) + (width === 1280 ? 2 : 0);
  if (kind === 'one') return pair === k % 4;
  return k % 2 === 0 ? pair === 0 || pair === 3 : pair === 1 || pair === 2;
}

/**
 * Runs `jobs` ({ label, run }, run an async function of a log) CONCURRENCY at a time. A job's lines are held and
 * printed whole, in the order the jobs were queued, once every job before it has finished. A job that throws is a
 * failure; the others still run.
 */
export async function runPool(jobs) {
  const logs = jobs.map(() => []);
  const done = jobs.map(() => false);
  let next = 0;
  let printed = 0;
  async function worker() {
    while (next < jobs.length) {
      const i = next++;
      const lines = logs[i];
      const log = { out: (line) => lines.push(['out', line]), err: (line) => lines.push(['err', line]) };
      try {
        await jobs[i].run(log);
      } catch (error) {
        failRun(jobs[i].label, error?.stack ?? String(error), log);
      }
      done[i] = true;
      for (; printed < jobs.length && done[printed]; printed += 1) {
        for (const [stream, line] of logs[printed]) direct[stream](line);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
}
