import type { Metadata } from 'next';

import { SeriesPage, seriesMetadata } from '../../../src/site/features/tournaments/index/TournamentsPages';
import { builtSeries } from '../../../src/store/tournaments/tournaments';

/**
 * /tournaments/[series] — one tournament's editions, newest first, each with its dates, place and a link (DESIGN
 * §57.2). The page is src/site/features/tournaments/index/TournamentsPages.tsx. Field hockey's alone. Takes the root OG
 * card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string }[] {
  return builtSeries().map((s) => ({ series: s.slug }));
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]'>): Promise<Metadata> {
  const { series } = await params;
  return seriesMetadata(series);
}

export default async function Page({ params }: PageProps<'/tournaments/[series]'>) {
  const { series } = await params;
  return <SeriesPage series={series} />;
}
