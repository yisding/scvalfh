import type { Metadata } from 'next';

import { getLeagueIds } from '../../../src/store/season/leagues';
import {
  LeagueSchedulePage,
  leagueScheduleMetadata,
} from '../../../src/site/features/schedule/pages/LeagueSchedulePage';

/** /schedule/<league> — a league's whole season: src/site/features/schedule/pages/LeagueSchedulePage.tsx. */
export const dynamicParams = false;

export function generateStaticParams(): { league: string }[] {
  return getLeagueIds().map((league) => ({ league }));
}

export async function generateMetadata({ params }: PageProps<'/schedule/[league]'>): Promise<Metadata> {
  const { league } = await params;
  return leagueScheduleMetadata(league);
}

export default async function Page({ params }: PageProps<'/schedule/[league]'>) {
  const { league } = await params;
  return <LeagueSchedulePage league={league} />;
}
