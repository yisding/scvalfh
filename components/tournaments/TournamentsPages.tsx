import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import PageHeader from '../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../layout/site';
import SectionHeader from '../ui/SectionHeader';
import { plural } from '../words/plural';
import { HAS_CLUB_CALENDAR, HAS_CLUB_RESULTS, HAS_FESTIVAL } from '../../lib/sports/current';
import { TOURNAMENTS_PATH, seriesPath } from '../../lib/tournaments/registry';
import TournamentCrumbs from './TournamentCrumbs';
import { buildSeriesView, buildTournamentsIndex, type EditionSummary } from './tournaments-view';

/**
 * The tournaments index (/tournaments) and a series' page (/tournaments/<series>), DESIGN §57.2. Plain lists: each
 * edition's name, dates, place and where it stands, a link to its pages. Field hockey's alone: another sport's build
 * renders both as 404s. Take the root OG card. No client component.
 *
 * Heading outline, index: h1 → h2 Under way or just played → h2 Coming up → h2 Earlier seasons. Series: h1 → h2
 * Editions.
 */

const INDEX_TITLE = 'Tournaments';

export function tournamentsMetadata(): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const view = buildTournamentsIndex();
  const n = view.current.length + view.coming.length;
  const description = `The club field hockey tournaments this site follows: ${plural(n, 'event')}, with scores, pool tables and clubs from TourneyMachine. Unofficial.`;
  return {
    title: INDEX_TITLE,
    description,
    alternates: { canonical: TOURNAMENTS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: INDEX_TITLE, description, url: TOURNAMENTS_PATH },
  };
}

function EditionList({ editions, showName }: { editions: readonly EditionSummary[]; showName: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {editions.map((e) => (
        <li key={e.path} className="min-w-0 border-b border-hairline py-3">
          <h3 className="m-0 text-body font-semibold">
            <Link href={e.path} prefetch={false} className="sx-link">
              {showName ? e.name : e.edition}
            </Link>
          </h3>
          <p className="m-0 flex flex-wrap gap-x-3 text-cell text-ink">
            <span>{e.dates}</span> <span>{e.place}</span>
          </p>
          <p className="m-0 text-cell text-ink-2">{e.status}</p>
        </li>
      ))}
    </ul>
  );
}

export function TournamentsIndexPage() {
  if (!HAS_FESTIVAL) notFound();
  const view = buildTournamentsIndex();
  return (
    <div className="pb-section-lg">
      <PageHeader title={INDEX_TITLE} meta={<span>Club field hockey events</span>} />

      <section aria-labelledby="current" className="sx-section">
        <SectionHeader id="current" kicker="Under way or just played" meta={plural(view.current.length, 'event')} />
        {view.current.length > 0 ? <EditionList editions={view.current} showName /> : <p className="sx-empty">None right now.</p>}
      </section>

      <section aria-labelledby="coming" className="sx-section">
        <SectionHeader id="coming" kicker="Coming up" meta={plural(view.coming.length, 'event')} />
        {view.coming.length > 0 ? <EditionList editions={view.coming} showName /> : <p className="sx-empty">None announced yet.</p>}
      </section>

      {HAS_CLUB_RESULTS || HAS_CLUB_CALENDAR ? (
        <section aria-labelledby="earlier" className="sx-section">
          <SectionHeader id="earlier" kicker="Earlier seasons and the calendar" />
          <ul className="sx-linkrow">
            {HAS_CLUB_RESULTS ? (
              <li>
                <Link href={view.archivePath} prefetch={false} className="sx-action whitespace-normal">
                  Last season’s results
                </Link>
              </li>
            ) : null}
            {HAS_CLUB_CALENDAR ? (
              <li>
                <Link href={view.calendarPath} prefetch={false} className="sx-action whitespace-normal">
                  Club calendar
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function seriesMetadata(slug: string): Metadata {
  const view = HAS_FESTIVAL ? buildSeriesView(slug) : undefined;
  if (!view) return { title: 'Page not found' };
  const title = view.series.name;
  const description = `Every edition of the ${view.series.name} on this site, run by ${view.series.organizer}: ${plural(view.editions.length, 'edition')}, with scores and pool tables from TourneyMachine. Unofficial.`;
  const url = seriesPath(slug);
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}

export function SeriesPage({ series }: { series: string }) {
  const view = HAS_FESTIVAL ? buildSeriesView(series) : undefined;
  if (!view) notFound();
  return (
    <div className="pb-section-lg">
      <TournamentCrumbs crumbs={[{ label: 'Tournaments', href: TOURNAMENTS_PATH }, ...(view.parent ? [{ label: view.parent.name, href: view.parent.href }] : [])]} />
      <PageHeader title={view.series.name} meta={<span>Run by {view.series.organizer}</span>} />
      <section aria-labelledby="editions" className="sx-section">
        <SectionHeader id="editions" kicker="Editions" meta={plural(view.editions.length, 'edition')} />
        <EditionList editions={view.editions} showName={false} />
      </section>
    </div>
  );
}
