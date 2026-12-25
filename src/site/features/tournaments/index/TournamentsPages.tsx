import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import PageHeader from '../../../layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ExternalLink from '../../../ui/ExternalLink';
import OpenAtHash from '../../../ui/OpenAtHash';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { HAS_CLUB_CALENDAR, HAS_FESTIVAL } from '../../../../catalog/sports/features';
import { TOURNAMENTS_PATH, seriesPath } from '../../../../domain/tournaments/editions';
import RankingsLink from '../RankingsLink';
import TournamentTabs from '../TournamentTabs';
import TournamentCrumbs from '../crumbs/TournamentCrumbs';
import { buildSeriesView, buildTournamentsIndex, type EditionSummary, type SeriesRow } from './tournaments-view';

/**
 * The tournaments index (/tournaments) and a series' page (/tournaments/<series>), DESIGN §57.2, §58, §74.6. The index:
 * what is on or was just played, what is coming, then every tournament with results here as one line, its years the
 * links; the events whose last edition published no results are folded. Field hockey's alone: another sport's build
 * renders both as 404s. Take the root OG card.
 *
 * Heading outline, index: h1 → h2 On now or just played (→ h3 per event) → h2 Coming up → h2 per group of tournaments
 * (→ h3 per tournament) → h2 About these results. Series: h1 → h2 Editions (→ h3 per edition) → h2 Past seasons by site
 * (→ h3 per site; the NITQ's alone).
 */

const INDEX_TITLE = 'Tournaments';

export function tournamentsMetadata(): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const view = buildTournamentsIndex();
  const n = view.groups.reduce((k, g) => k + g.rows.length, 0);
  const description = `Club field hockey tournaments: what is on now, what is coming, and the results of ${n} tournaments and leagues by year, from the Cal Cup to the National Club Championship. Unofficial.`;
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

/** Tournaments as one line each: the name, its page, and its editions. */
function SeriesList({ rows }: { rows: readonly SeriesRow[] }) {
  return (
    <ul className="m-0 list-none p-0">
      {rows.map((r) => (
        <li key={r.series} className="min-w-0 border-b border-hairline py-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="m-0 text-body font-semibold text-ink">
              {r.href ? (
                <Link href={r.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                  {r.name}
                </Link>
              ) : (
                r.name
              )}
            </h3>{' '}
            <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0 text-cell">
              {r.editions.map((e) => (
                <li key={e.href} id={e.id ?? undefined} className="scroll-mt-24">
                  <Link href={e.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                    <span>
                      <span className="sr-only">{r.name}, </span>
                      {e.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {r.won ? <p className="m-0 text-cell text-ink-2">{r.won}</p> : null}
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
      <OpenAtHash />
      <PageHeader title={INDEX_TITLE} meta={<span>Club field hockey</span>}>
        <TournamentTabs current="tournaments" />
      </PageHeader>

      <nav aria-label="On this page" className="sx-print-hide">
        <ul className="sx-linkrow">
          {[{ id: 'coming', heading: 'Coming up' }, ...view.groups].map((g) => (
            <li key={g.id}>
              <a href={`#${g.id}`} className="sx-action">
                {g.heading}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <RankingsLink />

      {view.current.length > 0 ? (
        <section aria-labelledby="current" className="sx-section">
          <SectionHeader id="current" kicker="On now or just played" />
          <EditionList editions={view.current} showName />
        </section>
      ) : null}

      <section aria-labelledby="coming" className="sx-section">
        <SectionHeader id="coming" kicker="Coming up" action={HAS_CLUB_CALENDAR ? { href: '/club-calendar', label: 'Full calendar' } : undefined} />
        {view.coming.length > 0 ? (
          <ul className="m-0 list-none p-0">
            {view.coming.map((e) => (
              <li key={e.key} className="min-w-0 border-b border-hairline py-1.5">
                <Link href={e.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center text-body font-semibold">
                  {e.name}
                </Link>{' '}
                <span className="block text-cell text-ink-2">{[e.when, e.place, e.note].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sx-empty">None announced yet.</p>
        )}
        <p className="sx-note">Dates as the organizers listed them on {view.datesRead}.</p>
      </section>

      {view.groups.map((g) => (
        <section key={g.id} aria-labelledby={g.id} className="sx-section">
          <SectionHeader id={g.id} kicker={g.heading} meta={plural(g.rows.length, 'tournament')} />
          <SeriesList rows={g.rows} />
        </section>
      ))}

      <section aria-labelledby="how-made" className="sx-section">
        <SectionHeader id="how-made" kicker="About these results" />
        <p className="m-0 max-w-prose text-body text-ink-2">
          Results are as each organizer published them, and each event’s page names its sources. Spot a mistake, or know
          where a missing event’s results are? <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
        </p>
        {view.missing.events.length > 0 ? (
          <details id="not-found" data-open-at-hash="" className="sx-disclosure">
            <summary>{plural(view.missing.events.length, 'event')} with no published results found</summary>
            <p className="mt-0 max-w-prose text-cell text-ink-2">
              No results of their last edition were published where we looked on {view.missing.checkedOn}.
            </p>
            <ul className="m-0 list-none p-0">
              {view.missing.events.map((m) => (
                <li key={m.series} className="min-w-0 border-b border-hairline py-2">
                  <h3 className="m-0 text-body font-semibold text-ink">{m.name}</h3>
                  <p className="m-0 max-w-prose text-cell text-ink-2">{m.note}</p>
                  <p className="m-0 text-cell text-ink-2">
                    Looked at:{' '}
                    {m.looked.map((l, i) => (
                      <span key={l.url}>
                        {i > 0 ? ' · ' : null}
                        <ExternalLink href={l.url}>
                          <span>
                            <span className="sr-only">{m.name}: </span>
                            {l.what}
                          </span>
                        </ExternalLink>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>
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
      {view.sites.length > 0 ? (
        <section aria-labelledby="sites" className="sx-section">
          <SectionHeader id="sites" kicker="Past seasons by site" meta={plural(view.sites.length, 'site')} />
          <SeriesList rows={view.sites} />
        </section>
      ) : null}
    </div>
  );
}
