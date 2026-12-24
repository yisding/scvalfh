import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { HAS_CLUB_CALENDAR, HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../../../catalog/sports/features';
import { TOURNAMENTS_PATH, seriesPath } from '../../../../domain/tournaments/editions';
import { ArchiveIndexSections, MoreResultsSection } from './ArchiveIndexSections';
import TournamentCrumbs from '../crumbs/TournamentCrumbs';
import { buildSeriesView, buildTournamentsIndex, type EditionSummary } from './tournaments-view';

/**
 * The tournaments index (/tournaments) and a series' page (/tournaments/<series>), DESIGN §57.2, §58. Plain lists: each
 * edition's name, dates, place and where it stands (an archived one its size and champions), a link to its pages.
 * Field hockey's alone: another sport's build renders both as 404s. Take the root OG card. No client component.
 *
 * Heading outline, index: h1 → h2 Under way or just played → h2 Coming up → h2 Last season (→ h3 per region → h4 per
 * edition) → h2 By club → h2 No results found → h2 How these results were gathered → h2 More results (→ h3 per
 * series). Series: h1 → h2 Editions (→ h3 per edition).
 */

const INDEX_TITLE = 'Tournaments';

export function tournamentsMetadata(): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const view = buildTournamentsIndex();
  const n = view.current.length + view.coming.length;
  const parts = [`${plural(n, 'event')} under way or coming, with scores, pool tables and clubs from TourneyMachine`];
  if (view.lastSeason) parts.push(`last season’s results of ${plural(view.lastSeason.editionCount, 'event')} Northern California club teams played in`);
  const more = view.more.reduce((k, g) => k + g.editions.length, 0);
  if (more > 0) parts.push(`${plural(more, 'more edition')} of national events and leagues`);
  const description = `The club field hockey tournaments this site follows: ${parts.join('; ')}. Unofficial.`;
  return {
    title: INDEX_TITLE,
    description,
    alternates: { canonical: TOURNAMENTS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: INDEX_TITLE, description, url: TOURNAMENTS_PATH },
  };
}

function Champions({ champions, name }: { champions: EditionSummary['champions']; name: string }) {
  if (champions.length === 0) return null;
  return (
    <p className="mt-1 mb-0 max-w-prose text-cell text-ink">
      <span className="font-semibold">{champions.length === 1 ? 'Champion' : 'Champions'}: </span>
      {champions.map((c, i) => (
        <span key={c.division}>
          {i > 0 ? '; ' : null}
          {champions.length === 1 && c.division === name ? c.team : `${c.division}, ${c.team}`}
        </span>
      ))}
    </p>
  );
}

function EditionList({ editions, showName }: { editions: readonly EditionSummary[]; showName: boolean }) {
  return (
    <ul className="m-0 list-none p-0">
      {editions.map((e) => (
        <li key={e.path} className="min-w-0 border-b border-hairline py-3">
          <h3 className="m-0 text-body font-semibold">
            {/* A heading that is a link is a standalone target: 24px tall (WCAG 2.5.8,
                scripts/checks/a11y-axe.mjs). */}
            <Link href={e.path} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
              {showName ? e.name : e.label}
            </Link>
          </h3>
          <p className="m-0 flex flex-wrap gap-x-3 text-cell text-ink">
            <span>{e.dates}</span> {e.place ? <span>{e.place}</span> : null}
          </p>
          <p className="m-0 text-cell text-ink-2">{e.status}</p>
          <Champions champions={e.champions} name={e.name} />
        </li>
      ))}
    </ul>
  );
}

export function TournamentsIndexPage() {
  if (!HAS_FESTIVAL) notFound();
  const view = buildTournamentsIndex();
  const jumps = [
    { id: 'current', label: 'Under way' },
    { id: 'coming', label: 'Coming up' },
    ...(view.lastSeason ? [{ id: 'last-season', label: 'Last season' }] : []),
    ...(view.lastSeason && view.lastSeason.clubs.length > 0 ? [{ id: 'by-club', label: 'By club' }] : []),
    ...(view.more.length > 0 ? [{ id: 'more-results', label: 'More results' }] : []),
  ];
  return (
    <div className="pb-section-lg">
      <PageHeader title={INDEX_TITLE} meta={<span>Club field hockey events</span>} />

      <nav aria-label="On this page" className="sx-print-hide">
        <ul className="sx-linkrow">
          {jumps.map((j) => (
            <li key={j.id}>
              <a href={`#${j.id}`} className="sx-action">
                {j.label}
              </a>
            </li>
          ))}
          {HAS_CLUB_CALENDAR ? (
            <li>
              <Link href={view.calendarPath} prefetch={false} className="sx-action">
                Club calendar
              </Link>
            </li>
          ) : null}
          {/* The clubs of these tournaments, each with every event it played here (DESIGN §59). */}
          {HAS_NATIONAL_CLUBS ? (
            <li>
              <Link href="/national-clubs" prefetch={false} className="sx-action">
                National clubs
              </Link>
            </li>
          ) : null}
        </ul>
      </nav>

      <section aria-labelledby="current" className="sx-section">
        <SectionHeader id="current" kicker="Under way or just played" meta={plural(view.current.length, 'event')} />
        {view.current.length > 0 ? <EditionList editions={view.current} showName /> : <p className="sx-empty">None right now.</p>}
      </section>

      <section aria-labelledby="coming" className="sx-section">
        <SectionHeader id="coming" kicker="Coming up" meta={plural(view.coming.length, 'event')} />
        {view.coming.length > 0 ? <EditionList editions={view.coming} showName /> : <p className="sx-empty">None announced yet.</p>}
      </section>

      {view.lastSeason ? <ArchiveIndexSections view={view.lastSeason} /> : null}
      {view.more.length > 0 ? <MoreResultsSection groups={view.more} /> : null}
    </div>
  );
}

export function seriesMetadata(slug: string): Metadata {
  const view = HAS_FESTIVAL ? buildSeriesView(slug) : undefined;
  if (!view) return { title: 'Page not found' };
  const title = view.series.name;
  const description = `Every edition of the ${view.series.name} on this site, run by ${view.series.organizer}: ${plural(view.editions.length, 'edition')}, with scores and standings. Unofficial.`;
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
