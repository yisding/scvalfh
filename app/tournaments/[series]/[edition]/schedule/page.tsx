import type { Metadata } from 'next';

import { SchedulePage, scheduleMetadata } from '../../../../../src/site/features/tournaments/event/pages/SchedulePage';
import { festivalKeyOfParams, liveEditionParams } from '../../../../../src/store/tournaments/tournaments';

/**
 * /tournaments/[series]/[edition]/schedule — every game of a live-family edition by day and time slot, with "Only my
 * teams" (DESIGN §35, §57.2). The page is src/site/features/tournaments/event/pages/SchedulePage.tsx, shared by every event. Takes
 * the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string }[] {
  return liveEditionParams(() => [{}]);
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]/schedule'>): Promise<Metadata> {
  const { series, edition } = await params;
  return scheduleMetadata(festivalKeyOfParams(series, edition));
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]/schedule'>) {
  const { series, edition } = await params;
  return <SchedulePage event={festivalKeyOfParams(series, edition)} />;
}
