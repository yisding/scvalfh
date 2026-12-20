import type { Metadata } from 'next';

import { ClubsPage, clubsMetadata } from '../../../../components/festival/pages/ClubsPage';
import { nitqKey, nitqSiteParams } from '../../../../components/festival/pages/nitq-routes';

/** /nitq/[site]/clubs — the clubs with teams at one NITQ site (DESIGN §49.8). Takes the root OG card. */
export const dynamicParams = false;

export function generateStaticParams(): { site: string }[] {
  return nitqSiteParams(() => [{}]);
}

export async function generateMetadata({ params }: PageProps<'/nitq/[site]/clubs'>): Promise<Metadata> {
  const { site } = await params;
  return clubsMetadata(nitqKey(site));
}

export default async function Page({ params }: PageProps<'/nitq/[site]/clubs'>) {
  const { site } = await params;
  return <ClubsPage event={nitqKey(site)} />;
}
