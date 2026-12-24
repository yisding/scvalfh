/**
 * What a tournament page says about a club: hometown, one-sentence description, website and Instagram account, from the
 * registry (data/field-hockey/national-clubs.json, each with evidence). For a club with a page at /clubs the description
 * and the website are that page's (data/field-hockey/clubs.json): the registry holds neither (DESIGN §75.2). Each of a
 * club's team pages prints it, and the page of a club at /national-clubs.
 */
import type { FestivalClub } from '../../../../domain/tournaments/event-clubs';
import { nationalClubInstagramUrl } from '../../../../store/links/instagram';
import type { SiteClubInfo } from './site-clubs';

export interface ClubProfileModel {
  /** 'San Francisco, Calif.', or null when nothing confirms one. */
  region: string | null;
  description: string | null;
  website: string | null;
  instagram: string | null;
}

export function clubProfile(
  club: { slug: string } & Partial<Pick<FestivalClub, 'region' | 'description' | 'website'>>,
  info: Pick<SiteClubInfo, 'slug' | 'regionLabel' | 'description' | 'website'> | null,
): ClubProfileModel {
  return {
    region: club.region ?? info?.regionLabel ?? null,
    description: club.description ?? info?.description ?? null,
    website: club.website ?? info?.website ?? null,
    instagram: nationalClubInstagramUrl(club.slug, info?.slug),
  };
}
