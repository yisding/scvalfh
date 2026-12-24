import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';

import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import TeamTieLinks from '../archive/TeamTieLinks';
import TournamentCrumbs from '../crumbs/TournamentCrumbs';
import ExternalLink from '../../../ui/ExternalLink';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import {
  getNationalClubPage,
  getNationalClubPages,
  hasNationalClubPage,
  siteClubsOfSquad,
} from '../../../../store/tournaments/national-club-directory';
import { NATIONAL_CLUBS_PATH, nationalClubPath } from '../../../../domain/club-rating/national-club-teams';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import { HAS_NATIONAL_CLUBS } from '../../../../catalog/sports/features';
import { buildNationalClubView, buildNationalIndex, type NationalClubView, type NationalTeamRow } from './national-club-view';

/**
 * /national-clubs and /national-clubs/<club> (DESIGN §59): the clubs of the tournaments this site has pages for, from
 * California and across the country, apart from /clubs, which is this site's California clubs with their players and
 * club ties. A club that is also one of those links to its /clubs page, and that page links back here.
 *
 * Plain lists, no client component. Field hockey's alone (HAS_NATIONAL_CLUBS): another sport's build renders both as
 * 404s and links to neither. Take the root OG card. No player's name and no rating: the pages are about clubs and
 * their teams (§17.2, §44.1, §51.8).
 *
 * Heading outline, index: h1 → h2 per state (California first, no state last). A club: h1 → h2 per season (newest
 * first) → h3 per tournament (newest first).
 */

const INDEX_TITLE = 'National clubs';

const nameOf = (slug: string) => getNationalClubs().clubs.find((c) => c.slug === slug)?.name ?? slug;

function clubView(slug: string): NationalClubView | null {
  const page = HAS_NATIONAL_CLUBS ? getNationalClubPage(slug) : undefined;
  if (!page) return null;
  return buildNationalClubView(page, {
    club: (s) => getNationalClubs().clubs.find((c) => c.slug === s),
    hasPage: hasNationalClubPage,
    squadSiteClubs: siteClubsOfSquad,
  });
}

export function nationalIndexMetadata(): Metadata {
  if (!HAS_NATIONAL_CLUBS) return { title: 'Page not found' };
  const n = getNationalClubPages().length;
  const description = `The ${plural(n, 'club')} with teams at the club field hockey tournaments on this site, California first, then by state: each club’s tournaments, teams, records and finishes. Unofficial.`;
  return {
    title: INDEX_TITLE,
    description,
    alternates: { canonical: NATIONAL_CLUBS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: INDEX_TITLE, description, url: NATIONAL_CLUBS_PATH },
  };
}

export function NationalClubsIndexPage() {
  if (!HAS_NATIONAL_CLUBS) notFound();
  const view = buildNationalIndex(getNationalClubPages(), nameOf);
  return (
    <div className="pb-section-lg">
      <PageHeader title={INDEX_TITLE} meta={<span>{plural(view.clubs, 'club')} at the tournaments</span>} />
      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">
        Every club with a team at the tournaments on this site. Each club’s page lists the tournaments it entered and how
        its teams did. This site’s California clubs, with their players and club ties, are on{' '}
        <Link href="/clubs" prefetch={false} className="sx-link">
          Clubs
        </Link>
        .
      </p>
      <nav aria-label="States">
        <ul className="sx-linkrow">
          {view.groups.map((g) => (
            <li key={g.id}>
              <a href={`#${g.id}`} className="sx-action">
                {g.heading}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {view.groups.map((g) => (
        <section key={g.id} aria-labelledby={g.id} className="sx-section">
          <SectionHeader id={g.id} kicker={g.heading} meta={plural(g.rows.length, 'club')} />
          <ul className="sx-auto m-0 list-none p-0">
            {g.rows.map((r) => (
              <li key={r.slug} className="min-w-0 border-b border-hairline py-1.5">
                <Link href={r.href} prefetch={false} className="text-body font-semibold">
                  {r.name}
                </Link>{' '}
                <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                  {r.note ? <span>{r.note}</span> : null} {r.region ? <span>{r.region}</span> : null} <span>{r.events}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function nationalClubStaticParams(): { club: string }[] {
  return HAS_NATIONAL_CLUBS ? getNationalClubPages().map((p) => ({ club: p.club.slug })) : [];
}

export function nationalClubMetadata(slug: string): Metadata {
  const view = clubView(slug);
  if (!view) return { title: 'Page not found' };
  const title = `${view.name} at the tournaments`;
  const where = view.where ? `, ${view.where}` : '';
  const description = `${view.name}${where}: ${plural(view.editions, 'tournament')} on this site, with each team’s division, record and finish. Unofficial.`;
  const url = nationalClubPath(slug);
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}

function TeamLine({ row }: { row: NationalTeamRow }) {
  return (
    <li className="min-w-0 border-b border-hairline py-2">
      <Link href={row.href} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
        {row.name}
      </Link>{' '}
      <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
        {row.squad ? (
          <>
            <TeamTieLinks tie={{ clubs: row.squad.with, joint: true }} lead="Joint squad with" className="inline-flex min-h-6 items-center" />{' '}
          </>
        ) : null}
        {row.program ? <span>Program: {row.program}</span> : null} <span>{row.division}</span>{' '}
        <span>{row.record ?? 'No result yet'}</span> {row.finish ? <span className="font-semibold text-ink">{row.finish}</span> : null}{' '}
        {row.status ? <span>{row.status}</span> : null}
      </span>
    </li>
  );
}

export function NationalClubPage({ slug }: { slug: string }) {
  const view = clubView(slug);
  if (!view) notFound();
  return (
    <div className="pb-section-lg">
      <TournamentCrumbs crumbs={[{ label: INDEX_TITLE, href: NATIONAL_CLUBS_PATH }]} />
      <PageHeader
        title={view.name}
        meta={
          <>
            {view.where ? <span>{view.where}</span> : null}
            <span>{plural(view.editions, 'tournament')}</span>
            <span>{plural(view.teams, 'team')}</span>
          </>
        }
      />
      {view.description ? <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">{view.description}</p> : null}
      {view.jointOf ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          A joint squad of{' '}
          {view.jointOf.map((m, i) => (
            <Fragment key={m.name}>
              {i === 0 ? null : i === view.jointOf!.length - 1 ? ' and ' : ', '}
              {m.href ? (
                <Link href={m.href} prefetch={false} className="sx-link">
                  {m.name}
                </Link>
              ) : (
                m.name
              )}
            </Fragment>
          ))}
          . Its teams are listed on their pages too.
        </p>
      ) : null}
      {view.squads.map((q) => (
        <p key={q.href} className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          <Link href={q.href} prefetch={false} className="sx-link">
            {q.name}
          </Link>
          , its joint squad with {q.with.join(' and ')}, has a page of its own. The squad’s teams are listed here too.
        </p>
      ))}
      {view.programs.length > 0 ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          The teams of {view.programs.join(' and ')}, {view.programs.length === 1 ? 'a program' : 'programs'} of {view.name}, are listed with its own.
        </p>
      ) : null}
      {view.website || view.instagram || view.site.length > 0 ? (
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
          {view.site.map((s) => (
            <li key={s.href}>
              <Link href={s.href} prefetch={false} className="sx-action whitespace-normal">
                {s.name} on this site: players and club ties
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {view.seasons.map((season) => (
        <section key={season.season} aria-labelledby={`season-${season.season}`} className="sx-section">
          <SectionHeader id={`season-${season.season}`} kicker={`${season.season} season`} meta={plural(season.editions.length, 'tournament')} />
          {season.editions.map((e) => (
            <div key={e.key} className="mt-4">
              <h3 className="m-0 text-body font-semibold">
                {/* A heading that is a link is a standalone target: 24px tall (WCAG 2.5.8,
                    scripts/checks/a11y-axe.mjs). */}
                <Link href={e.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                  {e.name}
                </Link>
              </h3>
              <p className="m-0 flex flex-wrap gap-x-3 text-cell text-ink">
                <span>{e.when}</span> {e.place ? <span>{e.place}</span> : null}
              </p>
              <ul className="m-0 list-none p-0">
                {e.teams.map((row) => (
                  <TeamLine key={row.key} row={row} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
