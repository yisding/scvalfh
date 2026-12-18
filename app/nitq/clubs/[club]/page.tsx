import type { Metadata } from 'next';

import { ClubPage, clubMetadata, clubStaticParams } from '../../../../components/festival/pages/ClubPage';

/**
 * /nitq/clubs/[club] — USA Field Hockey's National Indoor Tournament Qualifier at Brighton, Mich., Dec 19–20, 2026 (DESIGN §49): one club: its teams, one merged club schedule, then each team's games, pool table and crossover paths.
 * The page is components/festival/pages/ClubPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { club: string }[] {
  return clubStaticParams('nitq');
}

export async function generateMetadata({ params }: PageProps<'/nitq/clubs/[club]'>): Promise<Metadata> {
  const { club } = await params;
  return clubMetadata('nitq', club);
}

export default async function Page({ params }: PageProps<'/nitq/clubs/[club]'>) {
  const { club } = await params;
  return <ClubPage event="nitq" club={club} />;
}
