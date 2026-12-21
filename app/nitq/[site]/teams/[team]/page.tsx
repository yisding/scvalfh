import type { Metadata } from 'next';

import { TeamPage, teamMetadata, teamStaticParams } from '../../../../../components/festival/pages/TeamPage';
import { nitqKey, nitqSiteParams } from '../../../../../components/festival/pages/nitq-routes';

/**
 * /nitq/[site]/teams/[team] — one team at one NITQ site (DESIGN §49.8): record, games, pool table, crossover path,
 * whether it went on to the NIT, Follow. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { site: string; team: string }[] {
  return nitqSiteParams(teamStaticParams);
}

export async function generateMetadata({ params }: PageProps<'/nitq/[site]/teams/[team]'>): Promise<Metadata> {
  const { site, team } = await params;
  return teamMetadata(nitqKey(site), team);
}

export default async function Page({ params }: PageProps<'/nitq/[site]/teams/[team]'>) {
  const { site, team } = await params;
  return <TeamPage event={nitqKey(site)} team={team} />;
}
