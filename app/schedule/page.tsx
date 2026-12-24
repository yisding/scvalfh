import type { Metadata } from 'next';

import ScoreDay from '../../src/site/features/schedule/ScoreDay';
import { todayScoresMetadata } from '../../src/site/features/schedule/today-scores-metadata';
import { getToday } from '../../src/store/season/snapshot';
import { HOME_IS_SCORES } from '../../src/catalog/sports/home';

/**
 * `/schedule` — the Scores page for today's Pacific date (DESIGN §33; src/site/features/schedule/ScoreDay.tsx): the
 * page `/` renders in every build whose home is Scores. In the volleyball build, while `/` is the club season's home
 * (src/catalog/sports/home.ts; DESIGN §40), it is the score view's own address, with the first-visit block "Find your
 * team" that `/` carries elsewhere. A league's whole season is `/schedule/<league>`.
 *
 * Old links keep working with no JavaScript: `/schedule#2026-09-24` has a target, the calendar's link to that day
 * (`id="2026-09-24"`, src/site/features/schedule/SeasonCalendar.tsx). Static: no search params; "today" is the
 * snapshot's own Pacific day, never `Date.now()`.
 */
export function generateMetadata(): Metadata {
  return todayScoresMetadata();
}

export default async function SchedulePage() {
  if (HOME_IS_SCORES) return <ScoreDay date={getToday()} />;
  // While `/` is the club season's home this is the one address of today's score view, and the first-visit block
  // comes with it (DESIGN §40). Only the volleyball build has that home (src/catalog/sports/home.ts throws in a build
  // with no club season's hub), and the block is imported inside a branch the bundler folds on the literal, so its
  // script stays out of `/schedule` in every build whose home is Scores, which never renders it
  // (tests/site/prefs/home-switch.test.ts holds the import: `/schedule`'s budget is too wide to catch the leak).
  if (process.env.SCVAL_SPORT === 'volleyball') {
    const { default: ScheduleFindYourTeam } = await import('../../src/site/features/home/ScheduleFindYourTeam');
    return <ScoreDay date={getToday()} before={<ScheduleFindYourTeam />} />;
  }
  throw new Error('app/schedule/page.tsx: `/` is not the score view in a build whose /schedule has no first-visit block (only volleyball has the club season home)');
}
