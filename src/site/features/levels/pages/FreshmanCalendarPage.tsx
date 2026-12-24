import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { LEAGUE_IDS, getLeague } from '../../../../catalog/leagues/leagues';
import { hasFreshmanLevel } from '../../../../store/levels/freshman';
import PageHeader from '../../../layout/PageHeader';
import EmptyState from '../../../ui/EmptyState';
import { FRESHMAN_LEVEL } from '../../../words/level-words';
import { FRESHMAN } from '../freshman';
import { buildLeagueFreshmanScheduleView, freshmanLeagues } from '../freshman-view';
import { CalendarJumpLinks, LevelCalendar } from '../LevelCalendar';
import { calendarMetadata } from './calendar-metadata';

/**
 * /freshman/<league> — every freshman game with a side in the league, by date, the whole season on one page, as
 * /jv/<league> is for the JV: results, the games with no score reported, and the games to come. A day page shows a
 * day's freshman games only on a date with a varsity game; this is where every other date is.
 */
export function FreshmanCalendarPage({ league }: { league: string }) {
  if (!hasFreshmanLevel() || !LEAGUE_IDS.includes(league)) notFound();
  const config = getLeague(league);
  const view = buildLeagueFreshmanScheduleView(league);
  return (
    <div className="pb-section-lg">
      <PageHeader title={`${config.shortName} ${FRESHMAN_LEVEL.long} schedule`} />
      <CalendarJumpLinks view={view} />
      <div className="mt-4">
        {view.days.length === 0 ? (
          <EmptyState heading={`No ${config.shortName} ${FRESHMAN_LEVEL.long} games listed`}>
            No school of the league has a freshman schedule on MaxPreps for this season yet.
          </EmptyState>
        ) : (
          <LevelCalendar level={FRESHMAN} view={view} />
        )}
      </div>
      <ul className="sx-linkrow mt-4">
        <li>
          <Link href="/freshman" prefetch={false} className="sx-action">
            All {FRESHMAN_LEVEL.long} games
          </Link>
        </li>
        <li>
          <Link href={`/jv/${league}`} prefetch={false} className="sx-action">
            {config.shortName} JV schedule
          </Link>
        </li>
        <li>
          <Link href={`/schedule/${league}`} prefetch={false} className="sx-action">
            {config.shortName} schedule
          </Link>
        </li>
      </ul>
    </div>
  );
}

export function freshmanCalendarMetadata(league: string): Metadata {
  if (!hasFreshmanLevel() || !LEAGUE_IDS.includes(league)) return { title: 'League not found' };
  const metadata = calendarMetadata(FRESHMAN, league);
  // An empty page, which the hub does not link and the sitemap leaves out (src/site/shell/sitemap-entries.ts).
  return freshmanLeagues([league]).length > 0 ? metadata : { ...metadata, robots: { index: false, follow: false } };
}
