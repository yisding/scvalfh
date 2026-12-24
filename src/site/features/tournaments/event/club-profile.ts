/**
 * What a tournament page says about a club: hometown, one-sentence description, website and Instagram account. The
 * registry's own fields first (data/field-hockey/national-clubs.json, each with evidence), then, for a club with a page
 * at /clubs, that page's (data/field-hockey/clubs.json). A club's page and each of its team pages print it (DESIGN §35).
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
