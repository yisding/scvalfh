import type { Metadata } from 'next';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../components/festival/pages/DivisionPage';

/**
 * /nitq/[division] — USA Field Hockey's National Indoor Tournament Qualifier at Brighton, Mich., Dec 19–20, 2026 (DESIGN §49): one division: its pools, its crossovers and its schedule.
 * The page is components/festival/pages/DivisionPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { division: string }[] {
  return divisionStaticParams('nitq');
}

export async function generateMetadata({ params }: PageProps<'/nitq/[division]'>): Promise<Metadata> {
  const { division } = await params;
  return divisionMetadata('nitq', division);
}

export default async function Page({ params }: PageProps<'/nitq/[division]'>) {
  const { division } = await params;
  return <DivisionPage event="nitq" division={division} />;
}
