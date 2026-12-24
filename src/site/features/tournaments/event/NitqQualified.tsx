import Link from 'next/link';

import ExternalLink from '../../../ui/ExternalLink';
import SectionHeader from '../../../ui/SectionHeader';
import type { QualifiedDivisionModel } from './qualify-view';

/**
 * "Qualified for the NIT" (DESIGN §49.7, §49.8): a site's teams that have gone on to the National Indoor Tournament,
 * by age group, pool winners first, each with how ("1st in Pool A", "Won 2nd v 3rd crossover"), and how many of its
 * 12 places are decided. On a site's hub (/nitq/<site>), under the status line, and on each division page, for its
 * own age group. Once USA Field Hockey posts the site's list, the teams are that list's ("Official").
 */
export function NitqQualified({
  divisions,
  listUrl,
  season,
}: {
  divisions: readonly QualifiedDivisionModel[];
  listUrl: string;
  /** The season hub's list of every site's qualified teams. */
  season?: string | null;
}) {
  const places = divisions.reduce((n, d) => n + d.places, 0);
  const decided = divisions.reduce((n, d) => n + Math.min(d.teams.length, d.places), 0);
  const one = divisions.length === 1;
  const official = divisions.length > 0 && divisions.every((d) => d.official);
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
        qualifier played this way; it posts each site’s list after the event.
        {season ? (
          <>
            {' '}
            <Link href={season} prefetch={false} className="sx-link">
              Every site’s qualified teams
            </Link>
            .
          </>
        ) : null}
      </p>
      <div className={one ? undefined : 'sx-two'}>
        {divisions.map((d) => (
          <div key={d.slug} className="mt-2">
            <SectionHeader
              strip
              kicker={one ? d.name : d.short}
              meta={[one ? null : d.meta, d.official ? 'Official' : null].filter(Boolean).join(' · ') || undefined}
            />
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
      <ExternalLinkNote href={listUrl} official={official} />
    </section>
  );
}

function ExternalLinkNote({ href, official }: { href: string; official: boolean }) {
  return (
    <p className="sx-note">
      {official ? 'As USA Field Hockey lists them on its ' : 'Unofficial until USA Field Hockey posts the site on its '}
      <ExternalLink href={href} arrow={false}>
        qualified teams page
      </ExternalLink>
      .
    </p>
  );
}

export default NitqQualified;
