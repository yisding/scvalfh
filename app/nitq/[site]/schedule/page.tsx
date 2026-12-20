import type { Metadata } from 'next';

import { SchedulePage, scheduleMetadata } from '../../../../components/festival/pages/SchedulePage';
import { nitqKey, nitqSiteParams } from '../../../../components/festival/pages/nitq-routes';

/** /nitq/[site]/schedule — every game of one NITQ site by day and slot (DESIGN §49.8). Takes the root OG card. */
export const dynamicParams = false;

export function generateStaticParams(): { site: string }[] {
  return nitqSiteParams(() => [{}]);
}

export async function generateMetadata({ params }: PageProps<'/nitq/[site]/schedule'>): Promise<Metadata> {
  const { site } = await params;
  return scheduleMetadata(nitqKey(site));
}

export default async function Page({ params }: PageProps<'/nitq/[site]/schedule'>) {
  const { site } = await params;
  return <SchedulePage event={nitqKey(site)} />;
}
