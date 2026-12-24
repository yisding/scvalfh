import type { Metadata } from 'next';

import { getLeagueIds } from '../../../src/store/season/leagues';
import {
  LeagueStandingsPage,
  leagueStandingsMetadata,
} from '../../../src/site/features/standings/pages/LeagueStandingsPage';

/** /standings/<league> — one league's full standings: src/site/features/standings/pages/LeagueStandingsPage.tsx. */
export const dynamicParams = false;

export function generateStaticParams(): { league: string }[] {
  return getLeagueIds().map((league) => ({ league }));
}

export async function generateMetadata({ params }: PageProps<'/standings/[league]'>): Promise<Metadata> {
  const { league } = await params;
  return leagueStandingsMetadata(league);
}

export default async function Page({ params }: PageProps<'/standings/[league]'>) {
  const { league } = await params;
  return <LeagueStandingsPage league={league} />;
}
