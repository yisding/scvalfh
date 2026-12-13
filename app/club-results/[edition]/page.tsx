import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';

import { buildEditionView, CLUB_RESULTS_BASE, editionHref } from '../../../components/past-results/past-results-view';
import LocalTeamList from '../../../components/past-results/LocalTeamList';
import PageHeader from '../../../components/layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../components/layout/site';
import ExternalLink from '../../../components/ui/ExternalLink';
import SectionHeader from '../../../components/ui/SectionHeader';
import { plural } from '../../../components/words/plural';
import { dateWithYear } from '../../../lib/format';
import { getPastEdition, getPastEditions } from '../../../lib/past-results/past-results';
import { HAS_CLUB_RESULTS } from '../../../lib/sports/current';

/**
 * /club-results/[edition] — one finished edition (DESIGN §44): when and where it was played and who ran it, the teams
 * of clubs on this site and how they finished, each division with its champion (and any other place the source
 * states) and a link to its page, then where the results come from.
 *
 * Heading outline: h1 → h2 the clubs' teams (when any) → h2 Divisions → h2 About these results. Every edition is
 * prerendered (`dynamicParams = false`); field hockey's alone. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { edition: string }[] {
  return HAS_CLUB_RESULTS ? getPastEditions().map((e) => ({ edition: e.id })) : [];
}

export async function generateMetadata({ params }: PageProps<'/club-results/[edition]'>): Promise<Metadata> {
  const { edition: id } = await params;
  const e = HAS_CLUB_RESULTS ? getPastEdition(id) : undefined;
  if (!e) return { title: 'Page not found' };
  const view = buildEditionView(e);
  const title = `${e.name} results`;
  const description = `Results of the ${e.name}, ${view.when}${e.place ? `, ${e.place}` : ''}: ${plural(e.divisions.length, 'division')}, with pool tables, scores and champions as ${e.organizer} published them. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: editionHref(e) },
    openGraph: {
      ...OG_BASE,
      ...ROOT_OG_IMAGE,
      title,
      description,
      url: editionHref(e),
    },
  };
}

export default async function Page({ params }: PageProps<'/club-results/[edition]'>) {
  if (!HAS_CLUB_RESULTS) notFound();
  const { edition: id } = await params;
  const e = getPastEdition(id);
  if (!e) notFound();
  const view = buildEditionView(e);

  return (
    <div className="pb-section-lg">
      <PageHeader
        title={`${e.name} results`}
        meta={
          <>
            {e.place ? <span>{e.place}</span> : null}
            <span>{view.when}</span>
          </>
        }
      />
      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">
        {e.venue ? `Played at ${e.venue}${e.place ? ` in ${e.place}` : ''}` : `Played${e.place ? ` in ${e.place}` : ''}`} and run by {e.organizer}.{' '}
        {plural(e.divisions.length, 'division')}; open one for its pool tables and every score.
      </p>
      <ul className="sx-linkrow">
        <li>
          <Link href={CLUB_RESULTS_BASE} prefetch={false} className="sx-action">
            All club results
          </Link>
        </li>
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

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About these results" meta={`Read ${dateWithYear(e.capturedOn)}`} />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          {e.notes.map((n) => (
            <p key={n} className="m-0">
              {n}
            </p>
          ))}
          {e.clubNote ? <p className="m-0">{e.clubNote}</p> : null}
          <p className="m-0">The results and the event’s facts are from these pages:</p>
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
