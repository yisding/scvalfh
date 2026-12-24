import type { Metadata } from 'next';

import { TeamPage, teamMetadata, teamStaticParams } from '../../../../../../src/site/features/tournaments/event/pages/TeamPage';
import { festivalKeyOfParams, liveEditionParams } from '../../../../../../src/store/tournaments/tournaments';

/**
 * /tournaments/[series]/[edition]/teams/[team] — one team at a live-family edition: record, games, pool table,
 * placement path, Follow (DESIGN §35, §57.2). The page is src/site/features/tournaments/event/pages/TeamPage.tsx. Takes
 * the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string; team: string }[] {
  return liveEditionParams(teamStaticParams);
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]/teams/[team]'>): Promise<Metadata> {
  const { series, edition, team } = await params;
  return teamMetadata(festivalKeyOfParams(series, edition), team);
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]/teams/[team]'>) {
  const { series, edition, team } = await params;
  return <TeamPage event={festivalKeyOfParams(series, edition)} team={team} />;
}
