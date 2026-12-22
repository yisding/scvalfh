import { notFound } from 'next/navigation';

import { OG_SIZE } from '../../../components/metadata/og-theme';
import { LEAGUE_STANDINGS_CARD_ALT } from '../../../components/metadata/league-standings-card-alt';

/**
 * The `/schedule/<league>` OG card: the same card as `/standings/<league>` (SPEC §8.4), rendered
 * by the shared function in `components/metadata/league-standings-card.tsx`.
 *
 * Same rules as its sibling (SPEC §8.1): `generateStaticParams` EXACTLY the page's, the param
 * validated before any accessor that can throw (`notFound()` for an unknown league), a static alt.
 */
export const alt = LEAGUE_STANDINGS_CARD_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ league: string }[]> {
  const { getLeagueIds } = await import('../../../lib/data');
  return getLeagueIds().map((league) => ({ league }));
}

export default async function Image({ params }: PageProps<'/schedule/[league]'>) {
  const { league } = await params;
  const [{ getLeagueSummary }, { leagueStandingsCard }] = await Promise.all([
    import('../../../lib/data'),
    import('../../../components/metadata/league-standings-card'),
  ]);
  if (!getLeagueSummary(league)) notFound();
  return leagueStandingsCard(league);
}
