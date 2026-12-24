'use client';

import { useEffect, useId, useState, useSyncExternalStore } from 'react';

import { clubWords, findsClub } from './club-find';

/**
 * Find a club on /national-clubs by its name, its town or a short name its teams play under (DESIGN §71.3). It hides the
 * rows of the page's own list that do not match (`[data-club-row]`, whose attribute holds the words its text lacks) and
 * the states left with none (`[data-club-group]`), so results stay ordinary links in their order. It starts from the
 * address's `?q=`, which the team search on /teams links to. No network and no URL writes; without JavaScript the page is
 * the whole list and the box is not shown.
 */
const never = () => () => {};
const urlQuery = () => new URLSearchParams(window.location.search).get('q')?.trim() ?? '';
const noQuery = () => '';

export function FindClub() {
  const id = useId();
  const fromUrl = useSyncExternalStore(never, urlQuery, noQuery);
  const [typed, setTyped] = useState<string | null>(null);
  const [found, setFound] = useState<number | null>(null);
  const query = typed ?? fromUrl;

  // Hiding server-rendered rows is DOM work outside React's tree: an effect's job.
  useEffect(() => {
    const rows = [...document.querySelectorAll<HTMLElement>('[data-club-row]')];
    let n = 0;
    for (const row of rows) {
      const on = findsClub(`${clubWords(row.textContent ?? '')} ${row.dataset.clubRow ?? ''}`, query);
      row.hidden = !on;
      if (on) n += 1;
    }
    for (const group of document.querySelectorAll<HTMLElement>('[data-club-group]')) {
      group.hidden = group.querySelector('[data-club-row]:not([hidden])') === null;
    }
    for (const el of document.querySelectorAll<HTMLElement>('[data-club-browse]')) el.hidden = query.trim() !== '';
    // Counted here, where the rows are read, and only for the line below.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFound(query.trim() === '' ? null : n);
  }, [query]);

  return (
    <search className="sx-js-only mt-4 block">
      <label htmlFor={id} className="block text-cell text-ink-2">
        Find a club
      </label>
      <input
        id={id}
        type="search"
        value={query}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setTyped('');
        }}
        autoComplete="off"
        placeholder="Club, short name or town"
        className="sx-field mt-1"
      />
      <p role="status" aria-live="polite" className="sx-note mt-2 mb-0 min-h-6">
        {found === null ? '' : found === 0 ? 'No club matches.' : `${found} ${found === 1 ? 'club matches' : 'clubs match'}.`}
      </p>
    </search>
  );
}

export default FindClub;
