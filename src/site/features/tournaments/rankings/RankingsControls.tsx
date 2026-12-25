'use client';

import { useEffect } from 'react';

import { startRankings } from './rankings-list';
import { unpack, type RankingsData } from './rankings-view';

/**
 * Works /rankings (DESIGN §78): starts the list (rankings-list.ts) on the server's rows, then fetches the map's code
 * (rankings-map.ts) once the browser has nothing better to do. It draws nothing itself, so without JavaScript, or without
 * the map's code, the page is still the whole list. Plain props only (tests/architecture/client-boundary.test.ts).
 */
export default function RankingsControls({ data }: { data: RankingsData }) {
  // Moving server-rendered rows is DOM work outside React's tree: an effect's job.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-rk="root"]');
    if (!root) return;
    const page = unpack(data);
    const list = startRankings(root, page);
    let on = true;
    const load = () => {
      import('./rankings-map').then(
        ({ createMap }) => {
          if (on) list.attach((events) => createMap(root, page, events));
        },
        // The list works without its map.
        () => {},
      );
    };
    // Safari has no idle callback.
    if ('requestIdleCallback' in window) requestIdleCallback(load);
    else setTimeout(load, 200);
    return () => {
      on = false;
      list.stop();
    };
  }, [data]);

  return null;
}
