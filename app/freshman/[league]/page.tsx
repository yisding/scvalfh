import type { Metadata } from 'next';

import { hasFreshmanLevel } from '../../../src/store/levels/freshman';
import { LEAGUE_IDS } from '../../../src/catalog/leagues/leagues';
import {
  FreshmanCalendarPage,
  freshmanCalendarMetadata,
} from '../../../src/site/features/levels/pages/FreshmanCalendarPage';

/**
 * /freshman/<league> — the league's freshman calendar (src/site/features/levels/pages/FreshmanCalendarPage.tsx). One
 * static page per league in a build with the freshman level (girls soccer and boys basketball); none in any other
 * build, where every segment is a 404. "Today" is the freshman file's own date, never the wall clock.
 */
export const dynamicParams = false;

export function generateStaticParams(): { league: string }[] {
  return hasFreshmanLevel() ? LEAGUE_IDS.map((league) => ({ league })) : [];
}

export async function generateMetadata({ params }: PageProps<'/freshman/[league]'>): Promise<Metadata> {
  const { league } = await params;
  return freshmanCalendarMetadata(league);
}

export default async function Page({ params }: PageProps<'/freshman/[league]'>) {
  const { league } = await params;
  return <FreshmanCalendarPage league={league} />;
}
