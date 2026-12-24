import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { LEAGUE_IDS, getLeague, regionOf } from '../../../../catalog/leagues/leagues';
import { getFetchedAt } from '../../../../store/season/snapshot';
import { BUILD_INSTANT } from '../../../layout/build-instant';
import LastUpdated from '../../../layout/LastUpdated';
import PageHeader from '../../../layout/PageHeader';
import { leagueChips, leagueHrefs } from '../../../prefs/league-chips';
import ScopeBar from '../../../prefs/ScopeBar';
import EmptyState from '../../../ui/EmptyState';
import { SECOND_LEVEL } from '../../../words/level-words';
import { JV } from '../jv';
import { buildLeagueJvScheduleView } from '../jv-view';
import { CalendarJumpLinks, LevelCalendar } from '../LevelCalendar';
import { calendarMetadata } from './calendar-metadata';

/**
 * /jv/<league> — "When does our JV play, and how did it go?" Every JV game with a side in the league, by date, the
 * whole season on one page: results, the games with no score reported, and the games to come.
 *
 * The day pages (`/scores/<date>`) show a day's JV games under its varsity slate, and exist only for a date with a
 * varsity game; a team page lists one school's JV games. This page is the league's JV calendar, including the dates
 * only JV teams play (SCVAL basketball's Monday JV round before the last varsity night). Where the league's own
 * schedule sets the JV round, a game MaxPreps does not list yet is listed from the schedule and noted "League
 * schedule" (src/domain/levels/jv-official.ts).
 */
export function JvCalendarPage({ league }: { league: string }) {
  if (!LEAGUE_IDS.includes(league)) notFound();
  const config = getLeague(league);
  const region = regionOf(league);
  const view = buildLeagueJvScheduleView(league);
  return (
    <div className="pb-section-lg">
      <PageHeader title={`${config.shortName} ${SECOND_LEVEL.short} schedule`} />
      {/* The league's region only (links to the sibling leagues' JV schedules), plus All → the JV hub. */}
      <ScopeBar
        region={false}
        league={{
          mode: 'link',
          includeAll: true,
          label: 'Leagues',
          leagues: leagueChips(region),
          current: league,
          hrefs: leagueHrefs('/jv', region),
        }}
        stamp={<LastUpdated at={getFetchedAt()} now={BUILD_INSTANT} variant="time" />}
      />
      <CalendarJumpLinks view={view} />
      <div className="mt-4">
        {view.days.length === 0 ? (
          <EmptyState heading={`No ${config.shortName} ${SECOND_LEVEL.short} games listed`} />
        ) : (
          <LevelCalendar level={JV} view={view} />
        )}
      </div>
      <ul className="sx-linkrow mt-4">
        <li>
          <Link href={`/jv#${league}`} prefetch={false} className="sx-action">
            {config.shortName} {SECOND_LEVEL.short} standings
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

export function jvCalendarMetadata(league: string): Metadata {
  if (!LEAGUE_IDS.includes(league)) return { title: 'League not found' };
  return calendarMetadata(JV, league);
}
