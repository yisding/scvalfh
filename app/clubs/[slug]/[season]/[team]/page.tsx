import type { Metadata } from 'next';

import { TeamSeasonPage, teamSeasonMetadata } from '../../../../../src/site/features/club-season/pages/TeamSeasonPage';
import { teamParams } from '../../../../../src/site/features/club-season/league/entries';

/**
 * /clubs/<club>/<season>/<team> — one club team's season in an NCVA league (DESIGN §41):
 * src/site/features/club-season/pages/TeamSeasonPage.tsx. One page per team with a club record in the event file,
 * prerendered from the files (src/store/club-season/ncva.ts); anything else is a 404. A team's earlier slug forwards
 * here (next.config.ts). Volleyball's alone: every other build has no params.
 */
export const dynamicParams = false;

export function generateStaticParams(): { slug: string; season: string; team: string }[] {
  return teamParams();
}

export async function generateMetadata({ params }: PageProps<'/clubs/[slug]/[season]/[team]'>): Promise<Metadata> {
  const { slug, season, team } = await params;
  return teamSeasonMetadata(slug, season, team);
}

export default async function Page({ params }: PageProps<'/clubs/[slug]/[season]/[team]'>) {
  const { slug, season, team } = await params;
  return <TeamSeasonPage slug={slug} season={season} team={team} />;
}
