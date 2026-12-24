import type { Metadata } from 'next';

import { RoundPage, roundMetadata } from '../../../../../../src/site/features/club-season/pages/RoundPage';
import { roundParams } from '../../../../../../src/site/features/club-season/league/entries';

/**
 * /club-season/<season>/<key>/<age group>/<round> — one round of an age group of an NCVA league (DESIGN §41):
 * src/site/features/club-season/pages/RoundPage.tsx. Prerendered from the event files only
 * (src/store/club-season/ncva.ts); a round whose results are not public has no page. Volleyball's alone: every other
 * build has no params.
 */
export const dynamicParams = false;

export function generateStaticParams(): { season: string; key: string; ageGroup: string; round: string }[] {
  return roundParams();
}

export async function generateMetadata({ params }: PageProps<'/club-season/[season]/[key]/[ageGroup]/[round]'>): Promise<Metadata> {
  const { season, key, ageGroup, round } = await params;
  return roundMetadata(season, key, ageGroup, round);
}

export default async function Page({ params }: PageProps<'/club-season/[season]/[key]/[ageGroup]/[round]'>) {
  const { season, key, ageGroup, round } = await params;
  return <RoundPage season={season} keyParam={key} ageGroup={ageGroup} round={round} />;
}
