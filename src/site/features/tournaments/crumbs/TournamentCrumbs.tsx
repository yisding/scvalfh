import Link from 'next/link';

/**
 * The way up from a tournament's pages (DESIGN §57.2): a small breadcrumb above the page's header, "Tournaments ›
 * <series>", each a link. On a phone an event's pages hide the bottom tab bar
 * (src/site/features/tournaments/event/pages/EventLayout.tsx), so this is the one way to the other tournaments besides
 * the header's wordmark.
 */
export function TournamentCrumbs({ crumbs }: { crumbs: ReadonlyArray<{ label: string; href: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="sx-print-hide pt-3">
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-1.5 p-0 text-cell text-ink-2">
        {crumbs.map((c, i) => (
          <li key={c.href} className="inline-flex items-center gap-x-1.5">
            {i > 0 ? <span aria-hidden="true">›</span> : null}
            <Link href={c.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
              {c.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default TournamentCrumbs;
