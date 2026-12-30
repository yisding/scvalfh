import { getGameDates } from '../../../store/season/games';
import { getSitePhase } from '../../../store/season/phase';
import { getToday } from '../../../store/season/snapshot';
import { aheadMidnights, aheadTargets, dayAheadData, dayAheadCall } from './day-behind';
import DayAheadNow from './DayAheadNow';

/**
 * The coming days, on a page that shows a day (day-behind.ts): first in the page, so the reader's "Today" is right, or the
 * page replaced, before anything under it is painted. Only on those pages, since it is new every day and would make every
 * page a new file. Not once every league's season is over: the updates stop on purpose then, as the stale strip's do
 * (src/site/layout/LastUpdated.tsx).
 */
export default function DayAhead() {
  if (getSitePhase() === 'complete') return null;
  const data = dayAheadData(aheadMidnights(getToday()), aheadTargets(getToday(), getGameDates()));
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: dayAheadCall(data) }} />
      <DayAheadNow data={data} />
    </>
  );
}
