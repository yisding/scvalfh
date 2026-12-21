import type { Metadata } from 'next';

import { ClubPage, clubMetadata, clubStaticParams } from '../../../../../../components/festival/pages/ClubPage';
import { festivalKeyOfParams, liveEditionParams } from '../../../../../../lib/tournaments/tournaments';

/**
 * /tournaments/[series]/[edition]/clubs/[club] — one club at a live-family edition: its teams, one merged club
 * schedule, then each team's games, pool table and placement paths (DESIGN §35, §56.2). The page is
 * components/festival/pages/ClubPage.tsx. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string; club: string }[] {
  return liveEditionParams(clubStaticParams);
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]/clubs/[club]'>): Promise<Metadata> {
  const { series, edition, club } = await params;
  return clubMetadata(festivalKeyOfParams(series, edition), club);
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]/clubs/[club]'>) {
  const { series, edition, club } = await params;
  return <ClubPage event={festivalKeyOfParams(series, edition)} club={club} />;
}
