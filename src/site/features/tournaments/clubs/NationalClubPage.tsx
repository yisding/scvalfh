import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { plural } from '../../../../core/words';
import { NATIONAL_CLUBS_PATH, nationalClubPath } from '../../../../domain/club-rating/national-club-teams';
import { nationalClubLogo } from '../../../../store/tournaments/club-logos';
import { getNationalClubPage, getNationalOnlyPages, siteClubsOfNational } from '../../../../store/tournaments/national-club-directory';
import { isCaliforniaClub } from '../../../../domain/tournaments/national-club-registry';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ClubLogo from '../../../ui/ClubLogo';
import ExternalLink from '../../../ui/ExternalLink';
import { NAV_LABELS } from '../../../words/nav-labels';
import TournamentCrumbs from '../crumbs/TournamentCrumbs';
import ClubTournaments from './ClubTournaments';
import { nationalClubView } from './national-club-view';

/**
 * /national-clubs/<club>: the one page of a club of another state, or of one this site knows from the tournaments
 * alone (DESIGN §59, §74.1, §74.3): what it is, then ClubTournaments.tsx, which for a club with no team here (§82) is
 * one line. A club that is also in data/field-hockey/clubs.json has its one page at /clubs, and no page here (§75.1).
 *
 * Field hockey's alone: another sport's build renders a 404. Takes the root OG card.
 */
const viewOf = (slug: string) => (siteClubsOfNational().has(slug) ? null : nationalClubView(slug));

export function nationalClubStaticParams(): { club: string }[] {
  return getNationalOnlyPages().map((p) => ({ club: p.club.slug }));
}

export function nationalClubMetadata(slug: string): Metadata {
  const view = viewOf(slug);
  if (!view) return { title: 'Page not found' };
  const played = view.events > 0;
  const title = played ? `${view.name} at the tournaments` : view.name;
  const where = view.region ? `, ${view.region}` : '';
  const says = played ? `what its teams play next, and ${plural(view.events, 'tournament')} on this site with each team’s record and finish.` : 'what the club runs and who it is for, with a link to its website.';
  const description = `${view.name}${where}: ${says} Unofficial.`;
  const url = nationalClubPath(slug);
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}

export function NationalClubPage({ slug }: { slug: string }) {
  const view = viewOf(slug);
  if (!view) notFound();
  // The list the club is on: a California club with no record in clubs.json is on California's.
  const list = isCaliforniaClub(getNationalClubPage(slug)!.club)
    ? { label: NAV_LABELS.californiaClubs, href: '/clubs' }
    : { label: NAV_LABELS.nationalClubs, href: NATIONAL_CLUBS_PATH };
  const logo = nationalClubLogo(slug);
  return (
    <div className="pb-section-lg">
      <TournamentCrumbs crumbs={[{ label: NAV_LABELS.tournaments, href: '/tournaments' }, list]} />
      <PageHeader
        title={view.name}
        lead={logo ? <ClubLogo logo={logo} name={view.name} size={64} /> : undefined}
        meta={view.region ? <span>{view.region}</span> : undefined}
      />
      {view.description ? <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">{view.description}</p> : null}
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
      <ClubTournaments view={view} />
    </div>
  );
}

export default NationalClubPage;
