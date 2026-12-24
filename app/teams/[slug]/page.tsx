import type { Metadata } from 'next';

import { teamMetadata } from '../../../src/site/features/teams/team-page-view';
import { getTeamSlugs } from '../../../src/store/season/teams';
import { TeamPage } from '../../../src/site/features/teams/pages/TeamPage';

/**
 * /teams/[slug] — one page per team of each league's official alignment, drawn by
 * src/site/features/teams/pages/TeamPage.tsx. All are prerendered; anything else is a 404 rather than a runtime render.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return getTeamSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/teams/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  return teamMetadata(slug);
}

export default async function Page({ params }: PageProps<'/teams/[slug]'>) {
  const { slug } = await params;
  return <TeamPage slug={slug} />;
}
