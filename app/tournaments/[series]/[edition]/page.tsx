import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { HubPage, hubMetadata } from '../../../../src/site/features/tournaments/event/pages/HubPage';
import { NitqSeasonPage, nitqSeasonMetadata } from '../../../../src/site/features/tournaments/event/pages/NitqSeasonPage';
import { UpcomingEventPage, upcomingEventMetadata } from '../../../../src/site/features/tournaments/event/pages/UpcomingEventPage';
import { ArchiveEditionPage, archiveEditionMetadata } from '../../../../src/site/features/tournaments/archive/pages/ArchiveEditionPage';
import type { FestivalKey } from '../../../../src/domain/tournaments/event-keys';
import { isArchiveEdition } from '../../../../src/domain/tournaments/archive-editions';
import { archiveEditionsOfYear } from '../../../../src/store/tournaments/archive';
import { builtEdition, builtEditions } from '../../../../src/store/tournaments/tournaments';
import { upcomingIdOf } from '../../../../src/domain/tournaments/upcoming-events';
import { otherEditions } from '../../../../src/site/features/tournaments/index/tournaments-view';

/**
 * /tournaments/[series]/[edition] — one edition of a tournament (DESIGN §57.2, §58), by its kind: a live-family event's
 * hub (src/site/features/tournaments/event/pages/HubPage.tsx: where it stands, Your teams, California teams, latest
 * results, up next, divisions, clubs; DESIGN §35, §37, §49.8, §54), an announced event's pre-event page
 * (UpcomingEventPage.tsx, DESIGN §38), the NITQ season hub (NitqSeasonPage.tsx, DESIGN §49.8) or an archived edition's
 * page (src/site/features/tournaments/archive/pages/ArchiveEditionPage.tsx, DESIGN §44, §58), read at build time from
 * its file. Field hockey's alone (another sport's build has no edition and renders a 404). Takes the root OG card.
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
  if (isArchiveEdition(e)) return <ArchiveEditionPage edition={e} others={otherEditions(e)} year={archiveEditionsOfYear(e)} />;
  if (e.kind === 'season') return <NitqSeasonPage />;
  if (e.state === 'announced') return <UpcomingEventPage event={upcomingIdOf(e)} />;
  return <HubPage event={e.festivalKey as FestivalKey} />;
}
