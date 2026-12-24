/**
 * One si.com page read, and the source row it becomes. A page that failed is 'stale' when an earlier score was carried
 * in its place, else 'error'; one the corpus lacks is 'skipped'.
 */

import type { SourceStatus } from '../../../../model/run-report';
import type { SbliveGame } from '../../../sources/sblive/games';
import type { ResourceKey, RunContext } from '../../contract';
import { classifyFetchError } from '../../read';

export interface Attempt {
  row: Omit<SourceStatus, 'status'>;
  outcome: 'ok' | 'error' | 'skipped';
  httpStatus?: number;
  error?: string;
  rowCount?: number;
}

export async function read(
  ctx: RunContext,
  key: ResourceKey,
  base: Omit<SourceStatus, 'status'>,
  parse: (body: string, url: string) => SbliveGame[],
): Promise<{ attempt: Attempt; games: SbliveGame[] }> {
  try {
    const res = await ctx.transport.get(key);
    const games = parse(res.body, res.url);
    return {
      attempt: { row: { ...base, url: res.url || base.url }, outcome: 'ok', httpStatus: res.httpStatus, rowCount: games.length },
      games,
    };
  } catch (err) {
    const { status, ...failed } = classifyFetchError(err);
    if (status === 'skipped') return { attempt: { row: base, outcome: 'skipped', error: failed.error }, games: [] };
    ctx.warn(`${base.label} failed: ${failed.error}`, base.scope);
    return { attempt: { row: base, outcome: 'error', ...failed }, games: [] };
  }
}

/**
 * When this url was last fresh in the previous snapshot. Unlike carriedFromOf it matches by url (a
 * scoreboard row has no scope) and has no run-stamp fallback: a page the last run did not read
 * (a new scoreboard date) was never fresh, so it gets no carriedFrom at all.
 */
function lastFresh(ctx: RunContext, url: string): string | undefined {
  const prior = ctx.previous?.sources.find((r) => r.url === url && (r.status === 'ok' || r.status === 'stale'));
  if (!prior) return undefined;
  return prior.status === 'ok' ? prior.fetchedAt : prior.carriedFrom;
}

export function record(ctx: RunContext, attempts: readonly Attempt[], carried: boolean): void {
  for (const a of attempts) {
    const httpStatus = a.httpStatus !== undefined ? { httpStatus: a.httpStatus } : {};
    if (a.outcome === 'ok') {
      ctx.source({ ...a.row, status: 'ok', ...httpStatus, rowCount: a.rowCount ?? 0 });
    } else if (a.outcome === 'skipped') {
      ctx.source({ ...a.row, status: 'skipped', error: a.error });
    } else if (carried && ctx.previous) {
      const carriedFrom = lastFresh(ctx, a.row.url);
      ctx.source({
        ...a.row,
        status: 'stale',
        ...httpStatus,
        error: `${a.error ?? 'request failed'}; previous si.com scores carried forward`,
        ...(carriedFrom ? { carriedFrom } : {}),
      });
    } else {
      ctx.source({ ...a.row, status: 'error', ...httpStatus, error: a.error });
    }
  }
}
