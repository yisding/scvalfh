'use client';

import { useEffect } from 'react';

import { FEST_LIVE_ATTR, watchLiveWindows, type LiveWindow } from './live-window';

/**
 * Stamps `<html data-fest-live>` while the reader's clock is inside one of the event's short-refresh windows
 * (src/site/features/tournaments/event/live-window.ts says why), so the pages' "Live" and "Now" words show only then.
 * Rendered in the head of each of the event's pages (EventChrome), and only when the file has a game in progress. `windows` is the list as one string
 * ('start-end,start-end', ms), so the effect runs once per list. Renders nothing.
 */
export function EventLiveWindow({ windows }: { windows: string }) {
  useEffect(() => {
    const list: LiveWindow[] = windows
      .split(',')
      .filter(Boolean)
      .map((pair) => {
        const [start, end] = pair.split('-').map(Number);
        return [start, end] as const;
      });
    return watchLiveWindows(list, {
      now: () => Date.now(),
      set: (on) => document.documentElement.toggleAttribute(FEST_LIVE_ATTR, on),
      onVisible: (fn) => {
        const listener = () => {
          if (document.visibilityState === 'visible') fn();
        };
        document.addEventListener('visibilitychange', listener);
        return () => document.removeEventListener('visibilitychange', listener);
      },
      setTimeout: (fn, ms) => window.setTimeout(fn, ms),
      clearTimeout: (id) => window.clearTimeout(id as number),
    });
  }, [windows]);
  return null;
}

export default EventLiveWindow;
