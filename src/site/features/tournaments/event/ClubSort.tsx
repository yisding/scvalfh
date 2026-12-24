'use client';

import { useEffect, useState } from 'react';

/**
 * The clubs list's order (DESIGN §35, §37; owner asks, 2026-11-28): A–Z, as the server writes it, by win rate, or by
 * number of teams. The server prints every club row (`[data-fest-club]`) in A–Z order with its place in the win-rate
 * and team-count orders of its group (`data-win-rank`, `data-teams-rank`; club-index-view.ts byWinRate, byTeams), so
 * this only moves rows inside their own list
 * (`[data-fest-club-list]`); the groups (California first on the festival's list) stay as they are. A–Z restores the
 * written order (`data-az`). Two option buttons with `aria-pressed` (the site's option-row face, `.sx-seg`), as
 * MyTeamsFilter; nothing in the URL or in storage (DESIGN decision 7: pages stay static). Without JS the list is A–Z
 * and the control is not shown (`sx-js-only`). Plain props only (tests/architecture/client-boundary.test.ts).
 */
export type ClubOrder = 'az' | 'win' | 'teams';

const KEY: Record<ClubOrder, string> = { az: 'az', win: 'winRank', teams: 'teamsRank' };
const NOTE: Record<ClubOrder, string> = {
  az: '',
  win: 'Highest win rate in pool games first; ties count half.',
  teams: 'Most teams first.',
};

export function ClubSort() {
  const [order, setOrder] = useState<ClubOrder>('az');

  // Moving server-rendered rows is DOM work outside React's tree: an effect's job.
  useEffect(() => {
    const key = KEY[order];
    for (const list of document.querySelectorAll<HTMLElement>('[data-fest-club-list]')) {
      const rows = [...list.querySelectorAll<HTMLElement>(':scope > [data-fest-club]')];
      rows.sort((a, b) => Number(a.dataset[key]) - Number(b.dataset[key]));
      for (const row of rows) list.appendChild(row);
    }
  }, [order]);

  return (
    <div className="sx-js-only mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      {/* The spaces between the options are for the page's plain text; the grid draws none. */}
      <div className="sx-seg" role="group" aria-label="Order of the clubs">
        <button type="button" className="sx-opt min-h-11" aria-pressed={order === 'az'} onClick={() => setOrder('az')}>
          A–Z
        </button>{' '}
        <button type="button" className="sx-opt min-h-11" aria-pressed={order === 'win'} onClick={() => setOrder('win')}>
          Win rate
        </button>{' '}
        <button type="button" className="sx-opt min-h-11" aria-pressed={order === 'teams'} onClick={() => setOrder('teams')}>
          Teams
        </button>
      </div>
      <p aria-live="polite" className="m-0 text-cell text-ink-2">
        {NOTE[order]}
      </p>
    </div>
  );
}

export default ClubSort;
