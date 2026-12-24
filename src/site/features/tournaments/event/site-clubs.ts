import { getClub } from '../../../../store/clubs/clubs';
import { CLUB_REGION_SITE_REGION, clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import { siteClubsOfSquad } from '../../../../store/tournaments/national-club-directory';
import { clubLink } from '../archive/past-results-view';
import type { TeamTie } from '../archive/past-results-view';
import { REGION_WORDS } from '../../../shared/clubs/region-words';

/**
 * A festival club's page on this site (data/field-hockey/clubs.json, /clubs/<slug>), as the festival pages name
 * it (DESIGN §35): its display name, its region in the club pages' own words ("San Diego", "East Bay"), and the
 * half of California it is in, which splits the hub's and /festival/clubs' California teams into Northern and
 * Southern. A lookup the view builders take as a parameter, so a view test can stand one in.
 */
export interface SiteClubInfo {
  slug: string;
  /** 'SF Hawks', 'HTC'. */
  name: string;
  href: string;
  /** 'San Francisco', 'San Diego'. */
  regionLabel: string;
  siteRegion: 'norcal' | 'socal' | null;
  /** The club's website and its one-line description on its page on this site (data/field-hockey/clubs.json). */
  website: string | null;
  description: string | null;
}

export type SiteClubLookup = (slug: string) => SiteClubInfo | null;

export const siteClubInfo: SiteClubLookup = (slug) => {
  const club = getClub(slug);
  if (!club) return null;
  return {
    slug: club.slug,
    name: clubDisplayName(club),
    href: `/clubs/${club.slug}`,
    regionLabel: REGION_WORDS[club.region].label,
    siteRegion: CLUB_REGION_SITE_REGION[club.region],
    website: club.website ?? null,
    description: club.description ?? null,
  };
};

/**
 * A joint squad's clubs on this site (DESIGN §59.4): for a curated club that is a joint squad of clubs with pages here
 * (RUSH Devils, of RUSH and VCRD), the tie the pages print as "Joint squad of RUSH and VCRD", each club linked; null
 * for any other club. A lookup the view builders take as a parameter, as `SiteClubLookup` is.
 */
export type SquadLookup = (slug: string) => TeamTie | null;

export const squadSiteClubs: SquadLookup = (slug) => {
  const clubs = siteClubsOfSquad(slug);
  return clubs.length >= 2 ? { clubs: clubs.map(clubLink), joint: true } : null;
};
