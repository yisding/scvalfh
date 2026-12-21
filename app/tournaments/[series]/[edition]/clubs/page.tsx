import type { Metadata } from 'next';

import { ClubsPage, clubsMetadata } from '../../../../../components/festival/pages/ClubsPage';
import { festivalKeyOfParams, liveEditionParams } from '../../../../../lib/tournaments/tournaments';

/**
 * /tournaments/[series]/[edition]/clubs — every club with a team at a live-family edition, California clubs first
 * (DESIGN §35, §57.2). The page is components/festival/pages/ClubsPage.tsx. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string }[] {
  return liveEditionParams(() => [{}]);
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]/clubs'>): Promise<Metadata> {
  const { series, edition } = await params;
  return clubsMetadata(festivalKeyOfParams(series, edition));
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]/clubs'>) {
  const { series, edition } = await params;
  return <ClubsPage event={festivalKeyOfParams(series, edition)} />;
}
