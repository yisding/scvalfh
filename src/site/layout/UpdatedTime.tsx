'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';

import { askUpdated, notYet, onUpdated, updatedNow } from './updated-store';

/**
 * The freshness stamp (DESIGN §33): "Updated 3:42 PM" once per page beside the scores (the league row through ScopeBar's
 * `stamp`, else PageHeader's `end` slot), and with `long` "Updated Wed Nov 11, 1:03 PM PT", in the footer (linked to how
 * updates work) and in the phone's More sheet. Plain text, never in the header.
 *
 * The time comes a moment after the page, from `/updated.json` (updated-store.ts): in the page itself it would make every
 * page a new file after every refresh, and a deploy would upload them all. Until it is there, and without JavaScript, the
 * stamp is not shown, and its place is kept (app/globals.css `.sx-stamp[data-wait]`), so nothing moves.
 */
export default function UpdatedTime({ long = false, href }: { long?: boolean; href?: string }) {
  const stamp = useSyncExternalStore(onUpdated, updatedNow, notYet);
  // For every page, not once: the footer's stamp stays while the page above it changes, perhaps to a newer build's.
  const page = usePathname();
  useEffect(() => askUpdated(page), [page]);
  const words = (
    <>
      Updated <time dateTime={stamp?.at}>{stamp ? (long ? stamp.long : stamp.short) : null}</time>
    </>
  );
  return (
    <span className="sx-stamp" data-wait={stamp ? undefined : long ? 'long' : 'short'}>
      {href ? (
        <Link href={href} prefetch={false}>
          {words}
        </Link>
      ) : (
        words
      )}
    </span>
  );
}
