import type { Metadata } from 'next';

import { ClubPage, clubMetadata, clubStaticParams } from '../../../../../components/festival/pages/ClubPage';
import { nitqKey, nitqSiteParams } from '../../../../../components/festival/pages/nitq-routes';

/** /nitq/[site]/clubs/[club] — one club's teams at one NITQ site (DESIGN §49.8). Takes the root OG card. */
export const dynamicParams = false;

export function generateStaticParams(): { site: string; club: string }[] {
  return nitqSiteParams(clubStaticParams);
}

export async function generateMetadata({ params }: PageProps<'/nitq/[site]/clubs/[club]'>): Promise<Metadata> {
  const { site, club } = await params;
  return clubMetadata(nitqKey(site), club);
}

export default async function Page({ params }: PageProps<'/nitq/[site]/clubs/[club]'>) {
  const { site, club } = await params;
  return <ClubPage event={nitqKey(site)} club={club} />;
}
