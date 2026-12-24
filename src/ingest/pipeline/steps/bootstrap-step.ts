/**
 * Step 02, bootstrap: that MaxPreps is still in the season this build is for.
 *
 * Reads   the sport's MaxPreps page (`maxpreps-bootstrap`): its `sportSeasonId` and `allSeasonId`.
 * Decides that both equal config.
 * Writes  its source row.
 * Fails   RUN ABORT on a genuine mismatch, since a half-migrated season is never published. A page that cannot be read
 *         is no evidence that the season changed: a read error only warns, and a corpus without the page records the
 *         row as skipped.
 *
 * Held by tests/ingest/pipeline/run.test.ts.
 */

import { ALL_SEASON_ID, BOOTSTRAP_URL, HUB_SPORT_SEASON_ID } from '../../../catalog/sports/current-season';
import { parseBootstrap } from '../../sources/maxpreps/bootstrap';
import { RunAbort, type RunContext } from '../contract';
import { classifyFetchError } from '../read';

export async function stepBootstrap(ctx: RunContext): Promise<void> {
  const base = {
    id: 'maxpreps-html' as const,
    kind: 'bootstrap' as const,
    label: 'season bootstrap',
    url: BOOTSTRAP_URL,
    fetchedAt: ctx.fetchedAt,
  };
  let body: string;
  let httpStatus: number;
  try {
    const res = await ctx.transport.get({ kind: 'maxpreps-bootstrap' });
    body = res.body;
    httpStatus = res.httpStatus;
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'skipped') {
      ctx.source({ ...base, ...failed });
      ctx.log('  bootstrap: skipped (not in corpus)');
      return;
    }
    ctx.warn(`bootstrap unreadable: ${failed.error}`);
    ctx.source({ ...base, ...failed });
    return;
  }

  let boot: ReturnType<typeof parseBootstrap>;
  try {
    boot = parseBootstrap(body);
  } catch (err) {
    ctx.warn(`bootstrap unreadable: ${(err as Error).message}`);
    ctx.source({ ...base, status: 'error', httpStatus, error: (err as Error).message });
    return;
  }
  if (boot.sportSeasonId && boot.sportSeasonId !== HUB_SPORT_SEASON_ID) {
    throw new RunAbort(`sportSeasonId changed: page says ${boot.sportSeasonId}, we expect ${HUB_SPORT_SEASON_ID}`);
  }
  if (boot.allSeasonId && boot.allSeasonId !== ALL_SEASON_ID) {
    throw new RunAbort(`allSeasonId changed: page says ${boot.allSeasonId}, we expect ${ALL_SEASON_ID}`);
  }
  ctx.source({ ...base, status: 'ok', httpStatus });
  ctx.log(`  bootstrap ok · ssid ${boot.sportSeasonId ?? '(absent)'}`);
}
