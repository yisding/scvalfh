import type { Metadata } from 'next';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../../components/festival/pages/DivisionPage';
import { nitqKey, nitqSiteParams } from '../../../../components/festival/pages/nitq-routes';

/**
 * /nitq/[site]/[division] — one age group at one NITQ site (DESIGN §49.8): who it sent to the NIT, pool tables,
 * crossovers, every game by slot. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { site: string; division: string }[] {
  return nitqSiteParams(divisionStaticParams);
}

export async function generateMetadata({ params }: PageProps<'/nitq/[site]/[division]'>): Promise<Metadata> {
  const { site, division } = await params;
  return divisionMetadata(nitqKey(site), division);
}

export default async function Page({ params }: PageProps<'/nitq/[site]/[division]'>) {
  const { site, division } = await params;
  return <DivisionPage event={nitqKey(site)} division={division} />;
}
