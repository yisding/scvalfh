import type { Metadata } from 'next';

import { NationalClubPage, nationalClubMetadata, nationalClubStaticParams } from '../../../src/site/features/tournaments/clubs/NationalClubPage';

/**
 * /national-clubs/[club] — one club of the national club registry: what its teams play next, its titles, and
 * its tournaments on this site by season, each team with its record and finish (DESIGN §59, §71.3). One static page per
 * club with a team here; anything else is a 404. The page is
 * src/site/features/tournaments/clubs/NationalClubPage.tsx. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { club: string }[] {
  return nationalClubStaticParams();
}

export async function generateMetadata({ params }: PageProps<'/national-clubs/[club]'>): Promise<Metadata> {
  const { club } = await params;
  return nationalClubMetadata(club);
}

export default async function Page({ params }: PageProps<'/national-clubs/[club]'>) {
  const { club } = await params;
  return <NationalClubPage slug={club} />;
}
