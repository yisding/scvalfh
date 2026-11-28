'use client';

import { useEffect, useState } from 'react';

/**
 * The clubs list's order (DESIGN §35, §37; owner ask, 2026-11-28): A–Z, as the server writes it, or by win rate.
 * The server prints every club row (`[data-fest-club]`) in A–Z order with its place in the win-rate order of its
 * group (`data-win-rank`, club-index-view.ts byWinRate), so this only moves rows inside their own list
 * (`[data-fest-club-list]`); the groups (California first on the festival's list) stay as they are. A–Z restores the
 * written order (`data-az`). Two option buttons with `aria-pressed` (the site's option-row face, `.sx-seg`), as
 * MyTeamsFilter; nothing in the URL or in storage (DESIGN decision 7: pages stay static). Without JS the list is A–Z
 * and the control is not shown (`sx-js-only`). Plain props only (tests/ui/client-boundary.test.ts).
 */
export type ClubOrder = 'az' | 'win';

export function ClubSort() {
  const [order, setOrder] = useState<ClubOrder>('az');

  // Moving server-rendered rows is DOM work outside React's tree: an effect's job.
  useEffect(() => {
    const key = order === 'win' ? 'winRank' : 'az';
    for (const list of document.querySelectorAll<HTMLElement>('[data-fest-club-list]')) {
      const rows = [...list.querySelectorAll<HTMLElement>(':scope > [data-fest-club]')];
      rows.sort((a, b) => Number(a.dataset[key]) - Number(b.dataset[key]));
      for (const row of rows) list.appendChild(row);
    }
  }, [order]);

  return (
    <div className="sx-js-only mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="sx-seg" role="group" aria-label="Order of the clubs">
        <button type="button" className="sx-opt min-h-11" aria-pressed={order === 'az'} onClick={() => setOrder('az')}>
          A–Z
        </button>
        <button type="button" className="sx-opt min-h-11" aria-pressed={order === 'win'} onClick={() => setOrder('win')}>
          Win rate
        </button>
      </div>
      <p aria-live="polite" className="m-0 text-cell text-ink-2">
        {order === 'win' ? 'Highest win rate in pool games first; ties count half.' : ''}
      </p>
    </div>
  );
}

export default ClubSort;
