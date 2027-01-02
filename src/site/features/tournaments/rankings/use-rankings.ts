'use client';

import { useEffect } from 'react';

import type { Entry, Page, RankingsKind } from './listing';
import { startRankings } from './rankings-list';

/**
 * Works a page of rankings (DESIGN §78): starts the list (rankings-list.ts) on the server's rows, then fetches the map's code
 * (rankings-map.ts) once the browser has nothing better to do. It draws nothing itself, so without JavaScript, or without
 * the map's code, the page is still the whole list. `data` is what the server's page hands over, packed; the other two are
 * the module's own, the same at every render.
 */
export function useRankings<D, V extends string, E extends Entry<V>, P extends Page<V, E>>(data: D, unpackData: (data: D) => P, kind: RankingsKind<V, E, P>): void {
  // Moving server-rendered rows is DOM work outside React's tree: an effect's job.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-rk="root"]');
    if (!root) return;
    const page = unpackData(data);
    const list = startRankings(root, page, kind);
    let on = true;
    const load = () => {
      import('./rankings-map').then(
        ({ createMap }) => {
          if (on) list.attach((events) => createMap(root, page, kind, events));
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
  }, [data, unpackData, kind]);
}
