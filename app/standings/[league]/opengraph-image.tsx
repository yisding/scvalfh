import { notFound } from 'next/navigation';

import { OG_SIZE } from '../../../src/site/metadata/og-theme';
import { LEAGUE_STANDINGS_CARD_ALT } from '../../../src/site/metadata/league-standings-card-alt';

/**
 * The `/standings/<league>` OG card (SPEC §8.4), rendered by
 * `src/site/features/standings/league-standings-card.tsx`.
 *
 * `dynamicParams` cannot reach a metadata route (Next's metadata-route loader drops it; see
 * app/teams/[slug]/opengraph-image.tsx), so this file states its own `generateStaticParams` —
 * EXACTLY the page's — and validates the param before any accessor that can throw, answering an
 * unknown league with a 404 (SPEC §8.1). The alt is static: a per-league alt would need
 * `generateImageMetadata`, which changes the image URL shape.
 */
export const alt = LEAGUE_STANDINGS_CARD_ALT;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ league: string }[]> {
  const { getLeagueIds } = await import('../../../src/store/season/leagues');
  return getLeagueIds().map((league) => ({ league }));
}

export default async function Image({ params }: PageProps<'/standings/[league]'>) {
  const { league } = await params;
  const [{ getLeagueSummary }, { leagueStandingsCard }] = await Promise.all([
    import('../../../src/store/season/leagues'),
    import('../../../src/site/features/standings/league-standings-card'),
  ]);
  if (!getLeagueSummary(league)) notFound();
  return leagueStandingsCard(league);
}
