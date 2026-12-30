'use client';

import { useLayoutEffect } from 'react';

declare global {
  interface Window {
    /** The head script's (day-behind.ts dayAheadScript). */
    sxDay?: (midnights: number[], targets: (string | 0)[]) => void;
  }
}

/**
 * The same as the script beside it (DayAhead.tsx), which a client-side navigation does not run, before the page is painted.
 * The days leave with the page: kept for a page without any, they would send its link to Scores to a day that a refresh
 * may have overtaken.
 */
export default function DayAheadNow({ data }: { data: string }) {
  useLayoutEffect(() => {
    const [midnights, targets] = JSON.parse(data) as [number[], (string | 0)[]];
    window.sxDay?.(midnights, targets);
    return () => window.sxDay?.([], []);
  }, [data]);
  return null;
}
