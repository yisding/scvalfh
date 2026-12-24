import type { Metadata } from 'next';

import { ScoresDayPage, scoresDayMetadata } from '../../../src/site/features/schedule/pages/ScoresDayPage';
import { getGameDates } from '../../../src/store/season/games';

/**
 * /scores/<date> — one day's scores: src/site/features/schedule/pages/ScoresDayPage.tsx. Every date with a contest is
 * prerendered; anything else is a 404 rather than a runtime render.
 */
export const dynamicParams = false;

export function generateStaticParams(): { date: string }[] {
  return getGameDates().map((date) => ({ date }));
}

export async function generateMetadata({ params }: PageProps<'/scores/[date]'>): Promise<Metadata> {
  const { date } = await params;
  return scoresDayMetadata(date);
}

export default async function Page({ params }: PageProps<'/scores/[date]'>) {
  const { date } = await params;
  return <ScoresDayPage date={date} />;
}
