import type { Metadata } from 'next';

import { LEAGUE_IDS } from '../../../src/catalog/leagues/leagues';
import { JvCalendarPage, jvCalendarMetadata } from '../../../src/site/features/levels/pages/JvCalendarPage';

/**
 * /jv/<league> — the league's JV calendar (src/site/features/levels/pages/JvCalendarPage.tsx). One static page per
 * league; "today" is the JV file's own date, never the wall clock.
 */
export const dynamicParams = false;

export function generateStaticParams(): { league: string }[] {
  return LEAGUE_IDS.map((league) => ({ league }));
}

export async function generateMetadata({ params }: PageProps<'/jv/[league]'>): Promise<Metadata> {
  const { league } = await params;
  return jvCalendarMetadata(league);
}

export default async function Page({ params }: PageProps<'/jv/[league]'>) {
  const { league } = await params;
  return <JvCalendarPage league={league} />;
}
