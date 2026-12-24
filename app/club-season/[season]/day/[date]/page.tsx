import type { Metadata } from 'next';

import { DayPage, dayMetadata } from '../../../../../src/site/features/club-season/pages/DayPage';
import { dayParams } from '../../../../../src/site/features/club-season/league/day-view';

/**
 * /club-season/<season>/day/<date> — one Pacific day of play of an NCVA season (DESIGN §41.7):
 * src/site/features/club-season/pages/DayPage.tsx. One page for every day on which an event of the season has a match
 * with public results, covering every event played that day. Prerendered from the event files only
 * (src/store/club-season/ncva.ts); `day` is a reserved word that no event's key can be
 * (src/domain/club-season/ncva-events.ts), so this static segment and the age groups' `[key]` never meet. Volleyball's
 * alone: every other build has no params.
 */
export const dynamicParams = false;

export function generateStaticParams(): { season: string; date: string }[] {
  return dayParams();
}

export async function generateMetadata({ params }: PageProps<'/club-season/[season]/day/[date]'>): Promise<Metadata> {
  const { season, date } = await params;
  return dayMetadata(season, date);
}

export default async function Page({ params }: PageProps<'/club-season/[season]/day/[date]'>) {
  const { season, date } = await params;
  return <DayPage season={season} date={date} />;
}
