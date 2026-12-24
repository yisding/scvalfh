'use client';

import Link from 'next/link';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';

import { clubWords, findsClub } from './club-find';
import type { NationalIndexView } from './national-index-view';

/**
 * Find a club on /national-clubs by its name, its town or a short name its teams play under (DESIGN §74.3). It hides the
 * rows of the page's own list that do not match (`[data-club-row]`, whose attribute holds the words its text lacks) and
 * the states left with none (`[data-club-group]`), so results stay ordinary links in their order; a club of /clubs with no
 * team at these tournaments (`elsewhere`) is listed under the box, to its page there. It starts from the
 * address's `?q=`, which the team search on /teams links to. No network and no URL writes; without JavaScript the page is
 * the whole list and the box is not shown.
 */
const never = () => () => {};
const urlQuery = () => new URLSearchParams(window.location.search).get('q')?.trim() ?? '';
const noQuery = () => '';

export function FindClub({ elsewhere }: { elsewhere: NationalIndexView['elsewhere'] }) {
  const id = useId();
  const fromUrl = useSyncExternalStore(never, urlQuery, noQuery);
  const [typed, setTyped] = useState<string | null>(null);
  const [found, setFound] = useState<number | null>(null);
  const query = typed ?? fromUrl;
  const others = query.trim() === '' ? [] : elsewhere.filter((c) => findsClub(clubWords(`${c.name} ${c.town ?? ''}`), query));
  const total = found === null ? null : found + others.length;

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
        {total === null ? '' : total === 0 ? 'No club matches.' : `${total} ${total === 1 ? 'club matches' : 'clubs match'}.`}
      </p>
      {others.length > 0 ? (
        <ul className="m-0 list-none p-0">
          {others.map((c) => (
            <li key={c.href} className="py-1 text-body">
              <Link href={c.href} prefetch={false} className="inline-flex min-h-6 items-center font-semibold">
                {c.name}
              </Link>{' '}
              <span className="text-cell text-ink-2">{[c.town, 'no team at these tournaments'].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </search>
  );
}

export default FindClub;
