import type { Metadata } from 'next';

import { TeamPage, teamMetadata, teamStaticParams } from '../../../../components/festival/pages/TeamPage';

/**
 * /nitq/teams/[team] — USA Field Hockey's National Indoor Tournament Qualifier at Brighton, Mich., Dec 19–20, 2026 (DESIGN §49): one team: record, games, pool table, crossover path, Follow.
 * The page is components/festival/pages/TeamPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { team: string }[] {
  return teamStaticParams('nitq');
}

export async function generateMetadata({ params }: PageProps<'/nitq/teams/[team]'>): Promise<Metadata> {
  const { team } = await params;
  return teamMetadata('nitq', team);
}

export default async function Page({ params }: PageProps<'/nitq/teams/[team]'>) {
  const { team } = await params;
  return <TeamPage event="nitq" team={team} />;
}
