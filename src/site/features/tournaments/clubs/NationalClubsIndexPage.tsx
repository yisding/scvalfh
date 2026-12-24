import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_NATIONAL_CLUBS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import { clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import { NATIONAL_CLUBS_PATH } from '../../../../domain/club-rating/national-club-teams';
import { getClubs } from '../../../../store/clubs/clubs';
import { getNationalClubPages, siteClubsOfNational } from '../../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import SectionHeader from '../../../ui/SectionHeader';
import TournamentTabs from '../TournamentTabs';
import { siteClubInfo } from '../event/site-clubs';
import FindClub from './FindClub';
import { buildNationalIndex, type SiteClubPlace } from './national-index-view';

/**
 * /national-clubs (DESIGN §59, §74.3): every club with a team at the tournaments this site has pages for, from California
 * and across the country, with a box to find one. Each leads to the club's one tournament page
 * (NationalClubPage.tsx).
 *
 * Field hockey's alone (HAS_NATIONAL_CLUBS): another sport's build renders a 404 and links to none. Takes the root OG
 * card. Heading outline: h1 → h2 per state (California first, no state last).
 */
const TITLE = 'National clubs';

const siteClubs = (): SiteClubPlace[] =>
  getClubs().map((c) => ({ slug: c.slug, name: clubDisplayName(c), town: c.city, region: siteClubInfo(c.slug)!.regionLabel }));

export function nationalIndexMetadata(): Metadata {
  if (!HAS_NATIONAL_CLUBS) return { title: 'Page not found' };
  const n = getNationalClubPages().length;
  const description = `The ${plural(n, 'club')} with teams at the club field hockey tournaments on this site, California first, then by state: what each plays next, its titles, and its teams’ records and finishes. Unofficial.`;
  return {
    title: TITLE,
    description,
    alternates: { canonical: NATIONAL_CLUBS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: TITLE, description, url: NATIONAL_CLUBS_PATH },
  };
}

export function NationalClubsIndexPage() {
  if (!HAS_NATIONAL_CLUBS) notFound();
  const view = buildNationalIndex(getNationalClubPages(), getNationalClubs().clubs, { clubs: siteClubs(), of: siteClubsOfNational() });
  return (
    <div className="pb-section-lg">
      <PageHeader title={TITLE} meta={<span>{plural(view.clubs, 'club')} at the tournaments</span>}>
        <TournamentTabs current="clubs" />
      </PageHeader>
      <FindClub elsewhere={view.elsewhere} />
      <nav aria-label="States" data-club-browse="">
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
        <section key={g.id} aria-labelledby={g.id} className="sx-section" data-club-group="">
          <SectionHeader id={g.id} kicker={g.heading} meta={<span data-club-browse="">{plural(g.rows.length, 'club')}</span>} />
          <ul className="sx-auto m-0 list-none p-0">
            {g.rows.map((r) => (
              <li key={r.slug} className="min-w-0 border-b border-hairline py-1.5" data-club-row={r.find}>
                <Link href={r.href} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                  {r.name}
                </Link>{' '}
                {r.note || r.region ? (
                  <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                    {r.note ? <span>{r.note}</span> : null} {r.region ? <span>{r.region}</span> : null}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default NationalClubsIndexPage;
