import type { Metadata } from 'next';

import { LeagueTournamentPage, leagueTournamentMetadata } from '../../../src/site/features/playoffs/pages/LeagueTournamentPage';
import { tournamentStaticParams } from '../../../src/site/features/playoffs/tournament-league';

/**
 * /playoffs/<league> — a league's own tournament: src/site/features/playoffs/pages/LeagueTournamentPage.tsx. Every other
 * param is a 404, a CCS league's included: its postseason is on /playoffs.
 */
export const dynamicParams = false;

export function generateStaticParams(): { league: string }[] {
  return tournamentStaticParams();
}

export async function generateMetadata({ params }: PageProps<'/playoffs/[league]'>): Promise<Metadata> {
  const { league } = await params;
  return leagueTournamentMetadata(league);
}

export default async function Page({ params }: PageProps<'/playoffs/[league]'>) {
  const { league } = await params;
  return <LeagueTournamentPage league={league} />;
}
