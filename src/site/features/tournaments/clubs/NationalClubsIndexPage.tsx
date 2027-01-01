import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_NATIONAL_CLUBS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import { clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import { NATIONAL_CLUBS_PATH } from '../../../../domain/club-rating/national-club-teams';
import { nationalClubLogo } from '../../../../store/tournaments/club-logos';
import { getClubs } from '../../../../store/clubs/clubs';
import { getNationalOnlyPages, siteClubsOfNational } from '../../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ClubLogo from '../../../ui/ClubLogo';
import SectionHeader from '../../../ui/SectionHeader';
import RankingsLink from '../RankingsLink';
import TournamentTabs from '../TournamentTabs';
import { NAV_LABELS } from '../../../words/nav-labels';
import { siteClubInfo } from '../event/site-clubs';
import ClubLists from './ClubLists';
import FindClub from './FindClub';
import { buildNationalIndex, type SiteClubPlace } from './national-index-view';

/**
 * /national-clubs (DESIGN §59, §74.3, §75.3): every club from another state with a page here, which is one with a
 * team at the tournaments this site has pages for or a youth club without one yet (§82), with a box to find one,
 * California's too. Each leads to the club's page (NationalClubPage.tsx). California's own list is /clubs, one switch
 * away (ClubLists.tsx).
 *
 * Field hockey's alone (HAS_NATIONAL_CLUBS): another sport's build renders a 404 and links to none. Takes the root OG
 * card. Heading outline: h1 → h2 per state (no state last).
 */
const TITLE = NAV_LABELS.nationalClubs;

const siteClubs = (): SiteClubPlace[] =>
  getClubs().map((c) => ({ slug: c.slug, name: clubDisplayName(c), town: c.city, names: [c.name, ...c.aliases, siteClubInfo(c.slug)!.regionLabel] }));

const view = () => buildNationalIndex(getNationalOnlyPages(), getNationalClubs().clubs, { clubs: siteClubs(), of: siteClubsOfNational() });

export function nationalIndexMetadata(): Metadata {
  if (!HAS_NATIONAL_CLUBS) return { title: 'Page not found' };
  const description = `The ${plural(view().clubs, 'club')} from outside California on this site, by state: what each plays next, its titles, and its teams’ records and finishes at the club field hockey tournaments. Unofficial.`;
  return {
    title: TITLE,
    description,
    alternates: { canonical: NATIONAL_CLUBS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: TITLE, description, url: NATIONAL_CLUBS_PATH },
  };
}

export function NationalClubsIndexPage() {
  if (!HAS_NATIONAL_CLUBS) notFound();
  const { groups, clubs, california } = view();
  return (
    <div className="pb-section-lg">
      <PageHeader title={TITLE} meta={<span>{plural(clubs, 'club')}</span>}>
        <TournamentTabs current="clubs" exact={false} />
      </PageHeader>
      <ClubLists current="national" />
      <RankingsLink />
      <FindClub california={california} />
      <nav aria-label="States" data-club-browse="">
        <ul className="sx-linkrow">
          <li>
            <Link href="/clubs" prefetch={false} className="sx-action">
              California
            </Link>
          </li>
          {groups.map((g) => (
            <li key={g.id}>
              <a href={`#${g.id}`} className="sx-action">
                {g.heading}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={g.id} className="sx-section" data-club-group="">
          <SectionHeader id={g.id} kicker={g.heading} meta={<span data-club-browse="">{plural(g.rows.length, 'club')}</span>} />
          <ul className="sx-auto m-0 list-none p-0">
            {g.rows.map((r) => (
              <li key={r.slug} className="sx-logorow border-b border-hairline py-1.5" data-club-row={r.find}>
                <ClubLogo logo={nationalClubLogo(r.slug)} name={r.name} />{' '}
                <div>
                  <Link href={r.href} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                    {r.name}
                  </Link>{' '}
                  {r.note || r.region ? (
                    <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                      {r.note ? <span>{r.note}</span> : null} {r.region ? <span>{r.region}</span> : null}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default NationalClubsIndexPage;
