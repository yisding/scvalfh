import type { Metadata } from 'next';

import { TeamPage, teamMetadata, teamStaticParams } from '../../../../components/festival/pages/TeamPage';

/**
 * /shootingstar/teams/[team] — Shooting Star Thanksgiving 2026 (DESIGN §37): one team: record, games, pool table, placement path, Follow.
 * The page is components/festival/pages/TeamPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { team: string }[] {
  return teamStaticParams('shootingstar');
}

export async function generateMetadata({ params }: PageProps<'/shootingstar/teams/[team]'>): Promise<Metadata> {
  const { team } = await params;
  return teamMetadata('shootingstar', team);
}

export default async function Page({ params }: PageProps<'/shootingstar/teams/[team]'>) {
  const { team } = await params;
  return <TeamPage event="shootingstar" team={team} />;
}
