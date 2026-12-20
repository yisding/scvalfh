import type { Metadata } from 'next';

import { TeamPage, teamMetadata, teamStaticParams } from '../../../../components/festival/pages/TeamPage';

/**
 * /winterescape/teams/[team] — The NFHCA Winter Escape Showcase at Sanford, Fla., Jan 15–17, 2027 (DESIGN §54): one team: record, games, pool table, placement path, Follow.
 * The page is components/festival/pages/TeamPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { team: string }[] {
  return teamStaticParams('winterescape');
}

export async function generateMetadata({ params }: PageProps<'/winterescape/teams/[team]'>): Promise<Metadata> {
  const { team } = await params;
  return teamMetadata('winterescape', team);
}

export default async function Page({ params }: PageProps<'/winterescape/teams/[team]'>) {
  const { team } = await params;
  return <TeamPage event="winterescape" team={team} />;
}
