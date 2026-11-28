import type { Metadata } from 'next';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../components/festival/pages/DivisionPage';

/**
 * /shootingstar/[division] — Shooting Star Thanksgiving 2026 (DESIGN §37): one division: its pools, its finals (where it has any) and its schedule.
 * The page is components/festival/pages/DivisionPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { division: string }[] {
  return divisionStaticParams('shootingstar');
}

export async function generateMetadata({ params }: PageProps<'/shootingstar/[division]'>): Promise<Metadata> {
  const { division } = await params;
  return divisionMetadata('shootingstar', division);
}

export default async function Page({ params }: PageProps<'/shootingstar/[division]'>) {
  const { division } = await params;
  return <DivisionPage event="shootingstar" division={division} />;
}
