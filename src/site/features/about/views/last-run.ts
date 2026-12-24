/**
 * What the most recent update took from si.com, and how each of its sources answered (/about#backfills, #freshness).
 */

import { gameHref } from '../../../../domain/games/game-id';
import type { BackfillRow, SourceStatus } from '../../../../model/run-report';
import { getGameById } from '../../../../store/season/games';
import { getSbliveCrossCheck, getSources } from '../../../../store/season/source-report';

/** A score taken from si.com, with the link to its game's page (null when the game is no longer listed). */
export type BackfillRowView = BackfillRow & { href: string | null };

export function buildBackfills(): BackfillRowView[] {
  return (getSbliveCrossCheck()?.backfilled ?? []).map((row) => {
    const game = getGameById(row.contestId);
    return { ...row, href: game ? gameHref(game) : null };
  });
}

/** The last run, by source status. */
export interface AboutFreshness {
  counted: Record<SourceStatus['status'], number>;
  erroring: SourceStatus[];
}

export function buildFreshness(): AboutFreshness {
  const sources = getSources();
  const counted: AboutFreshness['counted'] = { ok: 0, stale: 0, error: 0, skipped: 0 };
  for (const s of sources) counted[s.status] += 1;
  return { counted, erroring: sources.filter((s) => s.status === 'error') };
}
