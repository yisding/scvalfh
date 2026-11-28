import type { Metadata } from 'next';

import { TeamPage, teamMetadata, teamStaticParams } from '../../../../components/festival/pages/TeamPage';

/**
 * /festival/teams/[team] — The 2026 National Hockey Festival (DESIGN §35): one team: record, games, pool table, placement path, Follow.
 * The page is components/festival/pages/TeamPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { team: string }[] {
  return teamStaticParams('festival');
}

export async function generateMetadata({ params }: PageProps<'/festival/teams/[team]'>): Promise<Metadata> {
  const { team } = await params;
  return teamMetadata('festival', team);
}

export default async function Page({ params }: PageProps<'/festival/teams/[team]'>) {
  const { team } = await params;
  return <TeamPage event="festival" team={team} />;
}
