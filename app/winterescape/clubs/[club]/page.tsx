import type { Metadata } from 'next';

import { ClubPage, clubMetadata, clubStaticParams } from '../../../../components/festival/pages/ClubPage';

/**
 * /winterescape/clubs/[club] — The NFHCA Winter Escape Showcase at Sanford, Fla., Jan 15–17, 2027 (DESIGN §54): one club: its teams, one merged club schedule, then each team's games, pool table and placement path.
 * The page is components/festival/pages/ClubPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { club: string }[] {
  return clubStaticParams('winterescape');
}

export async function generateMetadata({ params }: PageProps<'/winterescape/clubs/[club]'>): Promise<Metadata> {
  const { club } = await params;
  return clubMetadata('winterescape', club);
}

export default async function Page({ params }: PageProps<'/winterescape/clubs/[club]'>) {
  const { club } = await params;
  return <ClubPage event="winterescape" club={club} />;
}
