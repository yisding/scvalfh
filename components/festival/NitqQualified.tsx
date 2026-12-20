import Link from 'next/link';

import ExternalLink from '../ui/ExternalLink';
import SectionHeader from '../ui/SectionHeader';
import type { QualifiedDivisionModel } from './qualify-view';

/**
 * "Qualified for the NIT" (DESIGN §49.7): each age group's teams that have gone on to the National Indoor Tournament,
 * pool winners first, each with how ("1st in Pool A", "Won 2nd v 3rd crossover"), and how many of its 12 places are
 * decided. On the /nitq hub, under the status line, and on each division page, for its own age group.
 */
export function NitqQualified({
  divisions,
  listUrl,
  previous,
}: {
  divisions: readonly QualifiedDivisionModel[];
  listUrl: string;
  /** The hub's anchor for the weekend before (its own list bears the rule out), when the page has one. */
  previous?: { href: string; place: string } | null;
}) {
  const places = divisions.reduce((n, d) => n + d.places, 0);
  const decided = divisions.reduce((n, d) => n + Math.min(d.teams.length, d.places), 0);
  const one = divisions.length === 1;
  return (
    <section aria-labelledby="qualified" className="sx-section">
      <SectionHeader
        id="qualified"
        kicker="Qualified for the NIT"
        meta={one ? divisions[0]!.meta : `${decided} of ${places} places decided`}
        action={{ href: listUrl, label: 'USA Field Hockey’s list', external: true }}
      />
      <p className="mt-0 mb-3 max-w-prose text-body text-ink-2">
        {divisions[0]?.places ?? 12} teams of each age group go on to the National Indoor Tournament in February: each
        pool’s winner and the winner of each 2nd v 3rd crossover. That is how USA Field Hockey’s list reads for every
        qualifier played this way
        {previous ? (
          <>
            , <Link href={previous.href} prefetch={false} className="sx-link">{previous.place}’s</Link> included
          </>
        ) : null}
        ; it posts each site’s list after the event.
      </p>
      <div className={one ? undefined : 'sx-two'}>
        {divisions.map((d) => (
          <div key={d.slug} className="mt-2">
            <SectionHeader strip kicker={one ? d.name : d.short} meta={one ? undefined : d.meta} />
            {d.teams.length === 0 ? (
              <p className="sx-empty mt-2">None yet: the crossovers decide them.</p>
            ) : (
              <ol className="m-0 list-none p-0">
                {d.teams.map((t) => (
                  <li key={t.team.id} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-hairline py-1.5 first:border-t-0">
                    <Link href={t.team.href} prefetch={false} className="sx-link font-semibold">
                      {t.team.name}
                    </Link>{' '}
                    <span className="text-cell text-ink-2">{t.how}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
      <ExternalLinkNote href={listUrl} />
    </section>
  );
}

function ExternalLinkNote({ href }: { href: string }) {
  return (
    <p className="sx-note">
      Unofficial until USA Field Hockey posts the site on its{' '}
      <ExternalLink href={href} arrow={false}>
        qualified teams page
      </ExternalLink>
      .
    </p>
  );
}

export default NitqQualified;
