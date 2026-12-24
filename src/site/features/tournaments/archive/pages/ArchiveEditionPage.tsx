import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';

import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { dateWithYear } from '../../../../../core/dates';
import { plural } from '../../../../../core/words';
import { HAS_CLUB_RESULTS } from '../../../../../catalog/sports/features';
import type { ArchiveEdition } from '../../../../../domain/tournaments/archive-editions';
import { buildEditionView } from '../past-results-view';
import LocalTeamList from '../LocalTeamList';
import ArchiveChrome from './ArchiveChrome';

/**
 * An archived edition's page, /tournaments/<series>/<edition> (DESIGN §44, §58): when and where it was played and who
 * ran it, the teams of clubs on this site and how they finished, each division with its champion (and any other place
 * the source states) and a link to its page, the series' other years, then where the results come from. Rendered by
 * app/tournaments/[series]/[edition]/page.tsx for an archive edition, of data/field-hockey/past-results or
 * ranking-results (a ranking edition ties no team to a club, and says so).
 *
 * Heading outline: h1 → h2 the clubs' teams (when any) → h2 Divisions → h2 Other years (when any) → h2 About these
 * results. Field hockey's alone. Takes the root OG card.
 */

/** Whether any division names a champion or another place, for the description. */
const placesNamed = (e: ArchiveEdition) => e.file.divisions.some((d) => d.placements.length > 0);

/** Whether any division prints a pool table: a league's page may print none (Junior Premier Hockey's, DESIGN §68.3). */
const hasPools = (e: ArchiveEdition['file']) => e.divisions.some((d) => d.pools.length > 0);

export function archiveEditionMetadata(edition: ArchiveEdition): Metadata {
  const e = edition.file;
  const view = buildEditionView(e);
  const title = `${e.name} results`;
  const tables = hasPools(e);
  const what = placesNamed(edition) ? (tables ? 'pool tables, scores and champions' : 'scores and champions') : tables ? 'pool tables and scores' : 'scores';
  const description = `Results of the ${e.name}, ${view.when}${e.place ? `, ${e.place}` : ''}: ${plural(e.divisions.length, 'division')}, with ${what} as ${e.organizer} published them. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: edition.path },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: edition.path },
  };
}

/** `others`: the series' other editions, newest first. */
export function ArchiveEditionPage({ edition, others }: { edition: ArchiveEdition; others: ReadonlyArray<{ path: string; label: string; dates: string; place: string | null }> }) {
  if (!HAS_CLUB_RESULTS) notFound();
  const e = edition.file;
  const view = buildEditionView(e);

  return (
    <div className="pb-section-lg">
      <ArchiveChrome
        edition={edition}
        title={`${e.name} results`}
        current="overview"
        meta={
          <>
            {e.place ? <span>{e.place}</span> : null}
            <span>{view.when}</span>
          </>
        }
      />
      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">
        {e.venue ? `Played at ${e.venue}${e.place ? ` in ${e.place}` : ''}` : `Played${e.place ? ` in ${e.place}` : ''}`} and run by {e.organizer}.{' '}
        {plural(e.divisions.length, 'division')}; open one for {hasPools(e) ? 'its pool tables and every score' : 'every score'}.
      </p>
      {view.next || e.resultsUrl ? (
        <ul className="sx-linkrow">
          {view.next ? (
            <li>
              <Link href={view.next.href} prefetch={false} className="sx-action whitespace-normal">
                {view.next.label}
              </Link>
            </li>
          ) : null}
          {e.resultsUrl ? (
            <li>
              <ExternalLink href={e.resultsUrl} className="sx-action whitespace-normal">
                The results as published
              </ExternalLink>
            </li>
          ) : null}
        </ul>
      ) : null}

      {view.local.length > 0 ? (
        <section aria-labelledby="clubs-teams" className="sx-section">
          <SectionHeader id="clubs-teams" kicker={view.localHeading} meta={plural(view.local.length, 'team')} />
          <LocalTeamList teams={view.local} />
        </section>
      ) : null}

      <section aria-labelledby="divisions" className="sx-section">
        <SectionHeader id="divisions" kicker="Divisions" meta={plural(view.divisions.length, 'division')} />
        <ul className="m-0 list-none p-0">
          {view.divisions.map((d) => (
            <li key={d.slug} className="min-w-0 border-b border-hairline py-2">
              <Link href={d.href} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                {d.name}
              </Link>{' '}
              {d.counts ? <span className="block text-cell text-ink-2">{d.counts}</span> : null}
              {d.placements.map((p) => (
                <Fragment key={p.place}>
                  {' '}
                  <span className="block text-cell text-ink">
                    <span className="font-semibold">{p.place}:</span> {p.team}
                  </span>
                </Fragment>
              ))}
            </li>
          ))}
        </ul>
      </section>

      {others.length > 0 ? (
        <section aria-labelledby="other-years" className="sx-section">
          <SectionHeader id="other-years" kicker="Other years" meta={plural(others.length, 'edition')} />
          <ul className="m-0 list-none p-0">
            {others.map((o) => (
              <li key={o.path} className="min-w-0 border-b border-hairline py-2">
                <Link href={o.path} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                  {o.label}
                </Link>{' '}
                <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                  <span>{o.dates}</span> {o.place ? <span>{o.place}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About these results" meta={`Read ${dateWithYear(e.capturedOn)}`} />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          {e.notes.map((n) => (
            <p key={n} className="m-0">
              {n}
            </p>
          ))}
          {e.clubNote ? <p className="m-0">{e.clubNote}</p> : null}
          {edition.set === 'ranking' ? <p className="m-0">Its teams are not tied to the clubs on this site.</p> : null}
          <p className="m-0">The results and the event’s facts are from {e.sources.length === 1 ? 'this page' : 'these pages'}:</p>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {e.sources.map((s) => (
              <li key={`${s.url} ${s.quote}`}>
                <ExternalLink href={s.url}>{s.what}</ExternalLink>
                <blockquote className="m-0 mt-1 border-l-2 border-hairline pl-3 text-cell">“{s.quote}”</blockquote>
              </li>
            ))}
          </ul>
          <p className="mb-0">
            Spot a mistake? <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}

export default ArchiveEditionPage;
