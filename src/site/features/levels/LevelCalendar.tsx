import { monthDay } from '../../../core/dates';
import DateHeader from '../../shared/games/DateHeader';
import type { Level } from './level';
import type { LevelCalendarView } from './level-list-view';
import { LevelFootnote } from './LevelFootnote';
import { LevelGameList } from './LevelGameList';

/**
 * A league's whole season at a level (`/jv/<league>`, `/freshman/<league>`), a group per date (`#d-<date>`), oldest
 * first. A date with a varsity game links its day page, where the same games sit under the varsity slate; any other
 * date (a Monday JV round, a JV tournament day) has no day page, which is why this list exists. The date strips are
 * the page's one sticky bar. One footnote under the whole list.
 */
export function LevelCalendar({ level, view }: { level: Level; view: LevelCalendarView }) {
  return (
    <>
      {view.days.map((day) => (
        <section key={day.dateKey} id={`d-${day.dateKey}`} className="mt-4 first:mt-0">
          <DateHeader date={day.dateKey} count={day.rows.length} dayHref={day.dayHref} sticky />
          <LevelGameList level={level} rows={day.rows} />
        </section>
      ))}
      <LevelFootnote level={level} marks={view} />
    </>
  );
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * The jump links over the calendar: the next date with a game, and each month's first (`#d-<date>`), as on the league's
 * varsity schedule.
 */
export function CalendarJumpLinks({ view }: { view: LevelCalendarView }) {
  const months = view.days.reduce<Array<{ key: string; name: string; first: string }>>((out, day) => {
    const key = day.dateKey.slice(0, 7);
    if (out.at(-1)?.key !== key) out.push({ key, name: MONTH_NAMES[Number(key.slice(5)) - 1], first: day.dateKey });
    return out;
  }, []);
  if (months.length <= 1 && !view.nextDateKey) return null;
  return (
    <ul className="sx-linkrow">
      {view.nextDateKey ? (
        <li>
          <a href={`#d-${view.nextDateKey}`} className="sx-action">
            Next: {monthDay(view.nextDateKey)}
          </a>
        </li>
      ) : null}
      {months.length > 1
        ? months.map((month) => (
            <li key={month.key}>
              <a href={`#d-${month.first}`} className="sx-action">
                {month.name}
              </a>
            </li>
          ))
        : null}
    </ul>
  );
}
