import type { Metadata } from 'next';

import { HubPage, hubMetadata } from '../../../components/festival/pages/HubPage';
import { nitqKey, nitqSiteParams } from '../../../components/festival/pages/nitq-routes';

/**
 * /nitq/[site] — one National Indoor Tournament Qualifier site (DESIGN §49.8): where it stands, who it has sent to the
 * NIT, Your teams, California teams, latest results, up next, divisions, clubs, about these results. The page is
 * components/festival/pages/HubPage.tsx, shared by every event; field hockey's alone. Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { site: string }[] {
  return nitqSiteParams(() => [{}]);
}

export async function generateMetadata({ params }: PageProps<'/nitq/[site]'>): Promise<Metadata> {
  const { site } = await params;
  return hubMetadata(nitqKey(site));
}

export default async function Page({ params }: PageProps<'/nitq/[site]'>) {
  const { site } = await params;
  return <HubPage event={nitqKey(site)} />;
}
