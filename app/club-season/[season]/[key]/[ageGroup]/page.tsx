import type { Metadata } from 'next';

import { AgeGroupPage, ageGroupMetadata } from '../../../../../src/site/features/club-season/pages/AgeGroupPage';
import { ageGroupParams } from '../../../../../src/site/features/club-season/league/entries';

/**
 * /club-season/<season>/<key>/<age group> — one age group of an NCVA league (DESIGN §41):
 * src/site/features/club-season/pages/AgeGroupPage.tsx. Every page is prerendered from the event files the build reads
 * (src/store/club-season/ncva.ts); anything else is a 404, never a render on request (the Worker has no event file).
 * Volleyball's alone: every other build has no params.
 */
export const dynamicParams = false;

export function generateStaticParams(): { season: string; key: string; ageGroup: string }[] {
  return ageGroupParams();
}

export async function generateMetadata({ params }: PageProps<'/club-season/[season]/[key]/[ageGroup]'>): Promise<Metadata> {
  const { season, key, ageGroup } = await params;
  return ageGroupMetadata(season, key, ageGroup);
}

export default async function Page({ params }: PageProps<'/club-season/[season]/[key]/[ageGroup]'>) {
  const { season, key, ageGroup } = await params;
  return <AgeGroupPage season={season} keyParam={key} ageGroup={ageGroup} />;
}
