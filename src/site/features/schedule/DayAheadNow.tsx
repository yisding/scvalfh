'use client';

import { useLayoutEffect } from 'react';

declare global {
  interface Window {
    /** The head script's (day-behind.ts dayAheadScript). */
    sxDay?: (midnights: number[], targets: (string | 0)[]) => void;
  }
}

/** The same as the script beside it (DayAhead.tsx), which a client-side navigation does not run. Before the page is painted. */
export default function DayAheadNow({ data }: { data: string }) {
  useLayoutEffect(() => {
    const [midnights, targets] = JSON.parse(data) as [number[], (string | 0)[]];
    window.sxDay?.(midnights, targets);
  }, [data]);
  return null;
}
