import { notFound } from 'next/navigation';

import { OG_SIZE } from '../../../src/site/metadata/og-theme';
import { LEAGUE_STANDINGS_CARD_ALT } from '../../../src/site/metadata/league-standings-card-alt';

/**
 * The `/schedule/<league>` OG card: the same card as `/standings/<league>` (SPEC §8.4), rendered
 * by the shared function in `src/site/features/standings/league-standings-card.tsx`.
 *
 * Same rules as its sibling (SPEC §8.1): `generateStaticParams` EXACTLY the page's, the param
 * validated before any accessor that can throw (`notFound()` for an unknown league), a static alt.
 */
export const alt = LEAGUE_STANDINGS_CARD_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ league: string }[]> {
  const { getLeagueIds } = await import('../../../src/store/season/leagues');
  return getLeagueIds().map((league) => ({ league }));
}

export default async function Image({ params }: PageProps<'/schedule/[league]'>) {
  const { league } = await params;
  const [{ getLeagueSummary }, { leagueStandingsCard }] = await Promise.all([
    import('../../../src/store/season/leagues'),
    import('../../../src/site/features/standings/league-standings-card'),
  ]);
  if (!getLeagueSummary(league)) notFound();
  return leagueStandingsCard(league);
}
