import type { Metadata } from 'next';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../components/festival/pages/DivisionPage';

/**
 * /winterescape/[division] — The NFHCA Winter Escape Showcase at Sanford, Fla., Jan 15–17, 2027 (DESIGN §54): one division: its pools, its placement games (7v7) and its schedule.
 * The page is components/festival/pages/DivisionPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { division: string }[] {
  return divisionStaticParams('winterescape');
}

export async function generateMetadata({ params }: PageProps<'/winterescape/[division]'>): Promise<Metadata> {
  const { division } = await params;
  return divisionMetadata('winterescape', division);
}

export default async function Page({ params }: PageProps<'/winterescape/[division]'>) {
  const { division } = await params;
  return <DivisionPage event="winterescape" division={division} />;
}
