import Link from 'next/link';
import { Fragment } from 'react';

import { getLeagueSummaries } from '../../../store/season/leagues';
import { scoresDayHref } from '../../../catalog/sports/home';
import { monthDay, shortDate } from '../../../core/dates';
import { REGIONS } from '../../../catalog/leagues/config/sections';
import type { Game } from '../../../model/game';
import type { LeagueId, RegionId } from '../../../model/ids';
import { aheadOf } from './day-behind';
import { CalendarGlyph, ChevronLeft, ChevronRight } from '../../ui/glyphs';

import SeasonCalendar from './SeasonCalendar';
import { dayRegions, gamesOfLeague } from './day-groups';
import { dateBarView, dayCountWords } from './scores-page-view';

/**
 * The date bar (DESIGN §33): the Scores page's filter and its visible title, and the one sticky bar
 * on it. The selected day and the six game days nearest to it (scores-page-view.ts `dateBarView`),
 * a step arrow each side and the Calendar button, whose panel is the season's month grids.
 *
 * A cell is three lines: the weekday ("Today" on the snapshot's own day; once the reader's Pacific date is past it,
 * that cell reads its weekday and the reader's day, when it is a cell, reads "Today": day-behind.ts), the date, and the
 * number of games that day in the reader's region. Today's cell links to today's score view
 * (src/catalog/sports/home.ts TODAY_SCORES_PATH: `/`, or `/schedule` while `/` is the club season's home).
 *
 * The count follows the league tab, as the day's groups below do: one count line for the All tab
 * (`data-scope="none"`, the region's games) and one per league of the region (`data-scope="<league>"`,
 * the games with a side in that league), and the scope stylesheet shows the reader's. So on the SCVAL
 * tab a day with only other leagues' games reads "No games", as the list under it says, never the
 * region's "2 games" over "No SCVAL games on this day." The cells and arrows still walk the region's
 * game days. JV games are in no count (they are not in the varsity lists either).
 *
 * Each region walks ITS OWN game days: a NorCal reader never steps onto a day with only SoCal games.
 * So the cells and the two arrows are rendered once per region, each `data-region-scope`d (the scope
 * stylesheet shows the reader's; without JavaScript both sets read in turn, NorCal first). A
 * one-region build renders one unscoped set.
 *
 * CSS counts the cells by the bar's own width (3, 5 or 7; `data-far`), so nothing scrolls and no
 * script is needed. At the ends of the season the missing arrow is drawn disabled, not dropped: the
 * cells keep their place.
 */
export interface DateBarProps {
  /** The selected day, 'YYYY-MM-DD'. */
  date: string;
  /** Every date with a contest, ascending. */
  dates: readonly string[];
  /** The snapshot's Pacific day. */
  today: string;
  /** A day's games (src/store/season/games `getGames({ date })`). */
  gamesOn: (date: string) => readonly Game[];
  /** Today's view once the season is over: `date` is no game day and no today, so it has no cell (`dateBarView`). */
  seasonOver?: boolean;
}

function Step({ to, today, next, region }: { to: string | null; today: string; next?: boolean; region?: RegionId }) {
  const words = next ? 'Next game day' : 'Previous game day';
  const glyph = next ? <ChevronRight /> : <ChevronLeft />;
  if (to === null) {
    return (
      <span
        className="sx-iconbtn"
        role="link"
        aria-disabled="true"
        aria-label={words}
        data-next={next ? '' : undefined}
        data-region-scope={region}
      >
        {glyph}
      </span>
    );
  }
  return (
    <Link
      className="sx-iconbtn"
      href={scoresDayHref(to, today)}
      prefetch={false}
      aria-label={`${words}, ${shortDate(to)}`}
      data-next={next ? '' : undefined}
      data-region-scope={region}
    >
      {glyph}
    </Link>
  );
}

export function DateBar({ date, dates, today, gamesOn, seasonOver }: DateBarProps) {
  const scoped = REGIONS.length > 1;
  /** A day's games with a side in the region (every game in a one-region build). */
  const inRegion = (d: string, region: RegionId): readonly Game[] =>
    scoped ? (dayRegions(gamesOn(d)).regions.find((r) => r.id === region)?.withSide ?? []) : gamesOn(d);
  /** The league tabs a region's cells carry a count for (every league in a one-region build). */
  const leaguesOf = (region: RegionId): LeagueId[] =>
    getLeagueSummaries(scoped ? region : undefined).map((league) => league.id);
  const bars = REGIONS.map((region) => ({
    region: scoped ? region.id : undefined,
    id: region.id,
    view: dateBarView(
      dates.filter((d) => inRegion(d, region.id).length > 0),
      date,
      today,
      seasonOver,
    ),
  }));
  return (
    // data-keep-day: the cells and arrows that link today's score view mean the snapshot's own day, never the reader's
    // (day-behind.ts).
    <nav className="sx-datebar sx-print-hide" data-sticky aria-label="Game days" data-keep-day="">
      {bars.map((bar) => (
        <Step key={bar.id} to={bar.view.previous} today={today} region={bar.region} />
      ))}
      <ul className="sx-days">
        {bars.flatMap((bar) =>
          bar.view.cells.map((cell) => {
            const games = inRegion(cell.date, bar.id);
            const counts = [
              { scope: 'none', count: dayCountWords(games) },
              ...leaguesOf(bar.id).map((league) => ({ scope: league, count: dayCountWords(gamesOfLeague(games, league)) })),
            ];
            const weekday = shortDate(cell.date).split(' ')[0];
            const ahead = aheadOf(cell.date, today);
            return (
              <li key={`${bar.id}:${cell.date}`} data-far={cell.far ?? undefined} data-region-scope={bar.region}>
                <Link
                  className="sx-day"
                  href={scoresDayHref(cell.date, today)}
                  prefetch={false}
                  aria-current={cell.current ? 'date' : undefined}
                  data-today={cell.today ? '' : undefined}
                  data-ahead-day={ahead ?? undefined}
                >
                  {cell.today ? (
                    /* The weekday instead once the reader's clock is past the snapshot's day (data-day-behind,
                       src/site/features/schedule/day-behind.ts): a build no refresh has replaced must not call
                       yesterday "Today". */
                    <>
                      <span data-day-current-only="">Today</span>{' '}
                      <span data-day-behind-only="">{weekday}</span>
                    </>
                  ) : ahead !== null ? (
                    /* "Today" instead once the reader's Pacific date is this cell's
                       (html[data-day-ahead="<ahead>"]). */
                    <>
                      <span data-day-wd="">{weekday}</span>{' '}
                      <span data-day-td="">Today</span>
                    </>
                  ) : (
                    weekday
                  )}
                  {/* The spaces keep the page's plain text (a search snippet) to "Thu Oct 29 7 games", not
                      "ThuOct 297 games"; the cell is a flex column, which draws none of them. */}{' '}
                  <b>{monthDay(cell.date)}</b>
                  {counts.map(({ scope, count }) => (
                    <Fragment key={scope}>
                      {' '}
                      <small data-scope={scope}>{count}</small>
                    </Fragment>
                  ))}
                </Link>
              </li>
            );
          }),
        )}
      </ul>
      {bars.map((bar) => (
        <Step key={bar.id} to={bar.view.next} today={today} next region={bar.region} />
      ))}
      {/* The month picker. `static`: the panel is placed against the bar (the sticky nav), so it
          opens under the whole bar, not under the button at its end. */}
      <details className="sx-disclosure static! pb-0!">
        <summary className="sx-btn">
          <CalendarGlyph />
          <span>Calendar</span>
        </summary>
        <div className="absolute inset-x-0 top-full z-10 max-h-[70vh] overflow-x-hidden overflow-y-auto rounded-control border border-rule bg-bg p-3">
          <SeasonCalendar dates={dates} current={date} today={today} />
        </div>
      </details>
    </nav>
  );
}

export default DateBar;
