import type { Metadata } from 'next';

import { ClubPage, clubMetadata, clubStaticParams } from '../../../../components/festival/pages/ClubPage';

/**
 * /shootingstar/clubs/[club] — Shooting Star Thanksgiving 2026 (DESIGN §37): one club: its teams, one merged club schedule, then each team's games, pool table and placement paths.
 * The page is components/festival/pages/ClubPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { club: string }[] {
  return clubStaticParams('shootingstar');
}

export async function generateMetadata({ params }: PageProps<'/shootingstar/clubs/[club]'>): Promise<Metadata> {
  const { club } = await params;
  return clubMetadata('shootingstar', club);
}

export default async function Page({ params }: PageProps<'/shootingstar/clubs/[club]'>) {
  const { club } = await params;
  return <ClubPage event="shootingstar" club={club} />;
}
