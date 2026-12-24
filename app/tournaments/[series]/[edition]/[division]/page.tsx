import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DivisionPage, divisionMetadata, divisionStaticParams } from '../../../../../src/site/features/tournaments/event/pages/DivisionPage';
import { ArchiveDivisionPage, archiveDivisionMetadata } from '../../../../../src/site/features/tournaments/archive/pages/ArchiveDivisionPage';
import { archiveDivisionParams } from '../../../../../src/store/tournaments/archive';
import { builtArchiveEdition, festivalKeyOfParams, liveEditionParams } from '../../../../../src/store/tournaments/tournaments';
import { HAS_FESTIVAL } from '../../../../../src/catalog/sports/features';

/**
 * /tournaments/[series]/[edition]/[division] — one division of an edition: a live-family edition's pools, placement
 * games (where it has any) and schedule (src/site/features/tournaments/event/pages/DivisionPage.tsx, DESIGN §35, §57.2), or an archived
 * edition's champions, pool tables, games and rosters as the source printed them
 * (src/site/features/tournaments/archive/pages/ArchiveDivisionPage.tsx, DESIGN §44, §58). The static segments `schedule`, `clubs`
 * and `teams` outrank this one, and no division takes their slug (src/domain/tournaments/event-file-schema.ts
 * FESTIVAL_RESERVED_SLUGS for a live edition; tests/store/tournaments/tournaments-archive.test.ts for every archived one). Takes the
 * root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string; division: string }[] {
  return [...liveEditionParams(divisionStaticParams), ...(HAS_FESTIVAL ? archiveDivisionParams() : [])];
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]/[division]'>): Promise<Metadata> {
  const { series, edition, division } = await params;
  const archived = builtArchiveEdition(series, edition);
  if (archived) return archiveDivisionMetadata(archived, division);
  return divisionMetadata(festivalKeyOfParams(series, edition), division);
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]/[division]'>) {
  const { series, edition, division } = await params;
  const archived = builtArchiveEdition(series, edition);
  if (archived) return <ArchiveDivisionPage edition={archived} division={division} />;
  if (!HAS_FESTIVAL) notFound();
  return <DivisionPage event={festivalKeyOfParams(series, edition)} division={division} />;
}
