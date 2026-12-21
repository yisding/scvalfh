import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { HubPage, hubMetadata } from '../../../../components/festival/pages/HubPage';
import { NitqSeasonPage, nitqSeasonMetadata } from '../../../../components/festival/pages/NitqSeasonPage';
import { UpcomingEventPage, upcomingEventMetadata } from '../../../../components/festival/pages/UpcomingEventPage';
import { ArchiveEditionPage, archiveEditionMetadata } from '../../../../components/past-results/pages/ArchiveEditionPage';
import type { FestivalKey } from '../../../../lib/festival/festival';
import { isArchiveEdition } from '../../../../lib/tournaments/archive';
import { builtEdition, builtEditions, upcomingIdOf } from '../../../../lib/tournaments/tournaments';

/**
 * /tournaments/[series]/[edition] — one edition of a tournament (DESIGN §57.2, §58), by its kind: a live-family event's
 * hub (components/festival/pages/HubPage.tsx: where it stands, Your teams, California teams, latest results, up next,
 * divisions, clubs; DESIGN §35, §37, §49.8, §54), an announced event's pre-event page (UpcomingEventPage.tsx, DESIGN
 * §38), the NITQ season hub (NitqSeasonPage.tsx, DESIGN §49.8) or an archived edition's page
 * (components/past-results/pages/ArchiveEditionPage.tsx, DESIGN §44, §58), read at build time from its file. Field
 * hockey's alone (another sport's build has no edition and renders a 404). Takes the root OG card.
 */
export const dynamicParams = false;

export function generateStaticParams(): { series: string; edition: string }[] {
  return builtEditions().map((e) => ({ series: e.series, edition: e.edition }));
}

export async function generateMetadata({ params }: PageProps<'/tournaments/[series]/[edition]'>): Promise<Metadata> {
  const { series, edition } = await params;
  const e = builtEdition(series, edition);
  if (!e) return { title: 'Page not found' };
  if (isArchiveEdition(e)) return archiveEditionMetadata(e);
  if (e.kind === 'season') return nitqSeasonMetadata();
  if (e.state === 'announced') return upcomingEventMetadata(upcomingIdOf(e));
  return hubMetadata(e.festivalKey as FestivalKey);
}

export default async function Page({ params }: PageProps<'/tournaments/[series]/[edition]'>) {
  const { series, edition } = await params;
  const e = builtEdition(series, edition);
  if (!e) notFound();
  if (isArchiveEdition(e)) return <ArchiveEditionPage edition={e} />;
  if (e.kind === 'season') return <NitqSeasonPage />;
  if (e.state === 'announced') return <UpcomingEventPage event={upcomingIdOf(e)} />;
  return <HubPage event={e.festivalKey as FestivalKey} />;
}
