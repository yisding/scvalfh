/**
 * The two orders a list of games comes in.
 */

/**
 * The canonical game order: oldest first by `dateLocal`; a contest id breaks a tie so the order never
 * depends on how the pipeline built the array.
 */
export function byDateThenId(
  a: { dateLocal: string; contestId: string },
  b: { dateLocal: string; contestId: string },
): number {
  return a.dateLocal.localeCompare(b.dateLocal) || a.contestId.localeCompare(b.contestId);
}

/** Cross-check and backfill rows oldest first by date key, then by contest id. */
export function byDateKey(
  a: { dateKey: string; contestId: string },
  b: { dateKey: string; contestId: string },
): number {
  return a.dateKey.localeCompare(b.dateKey) || a.contestId.localeCompare(b.contestId);
}
