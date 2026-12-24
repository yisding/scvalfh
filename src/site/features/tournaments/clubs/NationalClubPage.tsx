import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';

import { HAS_NATIONAL_CLUBS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import { NATIONAL_CLUBS_PATH, nationalClubPath } from '../../../../domain/club-rating/national-club-teams';
import { getClubEventsFile } from '../../../../store/clubs/club-events';
import { tournamentDataDay } from '../../../../store/tournaments/data-day';
import { getNationalClubPage, getNationalClubPages, hasNationalClubPage, siteClubsOfNational } from '../../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ExternalLink from '../../../ui/ExternalLink';
import OpenAtHash from '../../../ui/OpenAtHash';
import SectionHeader from '../../../ui/SectionHeader';
import TournamentCrumbs from '../crumbs/TournamentCrumbs';
import ClubNextSection from './ClubNextSection';
import ClubTabs from './ClubTabs';
import ClubTeamRows from '../event/ClubTeamRows';
import { buildNationalClubView, type ClubEventView, type ClubLinkModel, type NationalClubView } from './club-page-view';
import { clubFollowCss } from './club-follow-css';

/**
 * /national-clubs/<club>: a club's one tournament page (DESIGN §59, §74.1, §74.3), and where every club and archived team
 * name at a tournament leads, opened at that tournament (`#ncc-2026`). What its teams play next, the titles they have won,
 * then every tournament by season, the newest open and the others folded.
 *
 * A club that is also on /clubs has the row of two tabs its page there has. No player's name and no rating (§17.2,
 * §44.1, §51.8). Field hockey's alone: another sport's build renders a 404. Takes the root OG card.
 *
 * Heading outline: h1 → h2 Next (ClubNextSection.tsx) → h2 Titles → h2 per season → h3 per tournament.
 */

function clubView(slug: string): NationalClubView | null {
  const page = HAS_NATIONAL_CLUBS ? getNationalClubPage(slug) : undefined;
  if (!page) return null;
  const sites = siteClubsOfNational();
  return buildNationalClubView(page, {
    club: (s) => getNationalClubs().clubs.find((c) => c.slug === s),
    hasPage: hasNationalClubPage,
    siteClub: (s) => sites.get(s),
    day: tournamentDataDay(),
    calendarDay: getClubEventsFile().capturedAt,
  });
}

export function nationalClubStaticParams(): { club: string }[] {
  return HAS_NATIONAL_CLUBS ? getNationalClubPages().map((p) => ({ club: p.club.slug })) : [];
}

export function nationalClubMetadata(slug: string): Metadata {
  const view = clubView(slug);
  if (!view) return { title: 'Page not found' };
  const title = `${view.name} at the tournaments`;
  const where = view.region ? `, ${view.region}` : '';
  const description = `${view.name}${where}: what its teams play next, and ${plural(view.events, 'tournament')} on this site with each team’s record and finish. Unofficial.`;
  const url = nationalClubPath(slug);
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}

export function NationalClubPage({ slug }: { slug: string }) {
  const view = clubView(slug);
  if (!view) notFound();
  const [newest, ...earlier] = view.seasons;
  const css = clubFollowCss(view);
  return (
    <div className="pb-section-lg">
      {css ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null}
      <OpenAtHash />
      <TournamentCrumbs crumbs={[{ label: 'Tournaments', href: '/tournaments' }, { label: 'National clubs', href: NATIONAL_CLUBS_PATH }]} />
      <PageHeader title={view.name} meta={view.region ? <span>{view.region}</span> : undefined}>
        {view.playersHref ? <ClubTabs tournaments={nationalClubPath(view.slug)} players={view.playersHref} current="tournaments" /> : null}
      </PageHeader>
      <About view={view} />

      <ClubNextSection next={view.next} club={view.name} />

      {view.titles.length > 0 ? (
        <section aria-labelledby="titles" className="sx-section">
          <SectionHeader id="titles" kicker="Titles" />
          <ul className="m-0 list-none p-0">
            {view.titles.map((t) => (
              <li key={t.name} className="border-t border-hairline py-1.5 text-body first:border-t-0">
                <span className="font-semibold text-ink">{t.name}</span>
                {t.years.map((y) => (
                  <Fragment key={y.year}>
                    {' '}
                    <span className="block text-cell text-ink-2">
                      {y.year}:{' '}
                      {y.titles.map((x, i) => (
                        <Fragment key={x.href}>
                          {i > 0 ? ', ' : null}
                          <Link href={x.href} prefetch={false} className="sx-link">
                            {x.age}
                          </Link>
                        </Fragment>
                      ))}
                    </span>
                  </Fragment>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {newest ? (
        <section aria-labelledby={`season-${newest.season}`} className="sx-section">
          <SectionHeader id={`season-${newest.season}`} kicker={`${newest.season} season`} meta={plural(newest.events.length, 'tournament')} />
          {newest.events.map((e) => (
            <EventBlock key={e.key} event={e} />
          ))}
        </section>
      ) : null}
      {earlier.map((s) => (
        <section key={s.season} aria-labelledby={`season-${s.season}`} className="sx-section">
          <SectionHeader id={`season-${s.season}`} kicker={`${s.season} season`} />
          <details className="sx-disclosure">
            <summary>
              <span data-when="closed">Show {plural(s.events.length, 'tournament')}</span>{' '}
              <span data-when="open">Hide them</span>
              <span className="sr-only"> of the {s.season} season</span>
            </summary>
            {s.events.map((e) => (
              <EventBlock key={e.key} event={e} />
            ))}
          </details>
        </section>
      ))}
    </div>
  );
}

/** The club's profile and what else is listed here with its own teams. */
function About({ view }: { view: NationalClubView }) {
  return (
    <>
      {view.description ? <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">{view.description}</p> : null}
      {view.jointOf ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          A joint squad of <ClubList clubs={view.jointOf} />. Its teams are listed on their pages too.
        </p>
      ) : null}
      {view.squads.map((q) => (
        <p key={q.href} className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          Its teams with {q.with.join(' and ')} play as{' '}
          <Link href={q.href} prefetch={false} className="sx-link">
            {q.name}
          </Link>{' '}
          and are listed here too.
        </p>
      ))}
      {view.programs.length > 0 ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          Teams that play as {view.programs.join(' and ')}, {view.programs.length === 1 ? 'a program' : 'programs'} of {view.name}, are listed with its own.
        </p>
      ) : null}
      {view.website || view.instagram ? (
        <ul className="sx-linkrow">
          {view.website ? (
            <li>
              <ExternalLink href={view.website} className="sx-action">
                Club website
              </ExternalLink>
            </li>
          ) : null}
          {view.instagram ? (
            <li>
              <ExternalLink href={view.instagram} className="sx-action">
                Instagram
              </ExternalLink>
            </li>
          ) : null}
        </ul>
      ) : null}
    </>
  );
}

function ClubList({ clubs }: { clubs: readonly ClubLinkModel[] }) {
  return clubs.map((m, i) => (
    <Fragment key={m.name}>
      {i === 0 ? null : i === clubs.length - 1 ? ' and ' : ', '}
      {m.href ? (
        <Link href={m.href} prefetch={false} className="sx-link">
          {m.name}
        </Link>
      ) : (
        m.name
      )}
    </Fragment>
  ));
}

function EventBlock({ event: e }: { event: ClubEventView }) {
  return (
    <div id={e.anchor} data-fest-event={e.event ?? undefined} className="sx-target mt-4 scroll-mt-24">
      {/* A heading that is a link is a standalone target: 24px tall (WCAG 2.5.8, scripts/checks/a11y-axe.mjs). */}
      <h3 className="m-0 text-body font-semibold">
        <Link href={e.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
          {e.name}
        </Link>
      </h3>
      <p className="m-0 mb-1 text-cell text-ink">{[e.when, e.place, e.underWay ? 'under way' : null].filter(Boolean).join(' · ')}</p>
      <ClubTeamRows teams={e.teams} />
    </div>
  );
}

export default NationalClubPage;
