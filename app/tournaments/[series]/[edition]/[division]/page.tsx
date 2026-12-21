import type { Metadata } from 'next';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../../../components/festival/pages/DivisionPage';
import { festivalKeyOfParams, liveEditionParams } from '../../../../../lib/tournaments/tournaments';

/**
 * /tournaments/[series]/[edition]/[division] — one division of a live-family edition: its pools, its placement games
 * (where it has any) and its schedule (DESIGN §35, §56.2). The static segments `schedule`, `clubs` and `teams` outrank
 * this one, and no division takes their slug (lib/festival/festival-schema.ts FESTIVAL_RESERVED_SLUGS). The page is
 * components/festival/pages/DivisionPage.tsx. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string; division: string }[] {
  return liveEditionParams(divisionStaticParams);
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]/[division]'>): Promise<Metadata> {
  const { series, edition, division } = await params;
  return divisionMetadata(festivalKeyOfParams(series, edition), division);
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]/[division]'>) {
  const { series, edition, division } = await params;
  return <DivisionPage event={festivalKeyOfParams(series, edition)} division={division} />;
}
