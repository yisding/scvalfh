/**
 * Step 01, window: whether there is anything to fetch today.
 *
 * Reads   the run's day (`ctx.today`, the local day of `fetchedAt`, never the wall clock) and the sections' season
 *         windows.
 * Decides false outside the union of those windows, unless `--force`.
 * Writes  one log line. The run then exits 0 and writes no file, rather than rewriting the snapshot's stamp every day.
 *
 * Held by tests/data/fetch-data.test.ts.
 */

import { monthDay } from '../../../core/dates';
import { seasonWindowBounds } from '../../../catalog/leagues/league-rules';
import type { RunContext } from '../contract';

export function inSeasonWindow(today: string, bounds = seasonWindowBounds()): boolean {
  return today >= bounds.start && today <= bounds.end;
}

/** true = run the pipeline; false = out of season (already logged). */
export function stepWindow(ctx: RunContext): boolean {
  if (ctx.args.force || inSeasonWindow(ctx.today)) return true;
  const { start, end } = seasonWindowBounds();
  ctx.log(
    `out of season: ${ctx.today} is outside ${monthDay(start)} – ${monthDay(end)} Pacific. ` +
      'Nothing fetched, nothing written. Re-run with --force to override.',
  );
  return false;
}
