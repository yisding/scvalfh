import type { Metadata } from 'next';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../components/festival/pages/DivisionPage';

/**
 * /festival/[division] — The 2026 National Hockey Festival (DESIGN §35): one division: its pools, its finals (where it has any) and its schedule.
 * The page is components/festival/pages/DivisionPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { division: string }[] {
  return divisionStaticParams('festival');
}

export async function generateMetadata({ params }: PageProps<'/festival/[division]'>): Promise<Metadata> {
  const { division } = await params;
  return divisionMetadata('festival', division);
}

export default async function Page({ params }: PageProps<'/festival/[division]'>) {
  const { division } = await params;
  return <DivisionPage event="festival" division={division} />;
}
