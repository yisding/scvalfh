import type { Metadata } from 'next';

import FindYourTeam from '../../components/home/FindYourTeam';
import { OG_BASE, ROOT_OG_IMAGE, coveredLeagueWords } from '../../components/layout/site';
import ScoreDay from '../../components/schedule/ScoreDay';
import { countGames } from '../../components/schedule/filter-data';
import { getGames, getTeamSearchIndex, getToday } from '../../lib/data';
import { plural } from '../../lib/format';
import { HOME_IS_SCORES, TODAY_SCORES_PATH } from '../../lib/home';
import { SEASON_DISPLAY } from '../../lib/season';
import { SPORT_AUDIENCE } from '../../lib/sports/current';

/**
 * `/schedule` — the Scores page for today's Pacific date (DESIGN §33; components/schedule/ScoreDay.tsx): the page `/`
 * renders in every build whose home is Scores, so its canonical URL is `/` there. In the volleyball build, while `/` is
 * the club season's home (lib/home.ts; DESIGN §40), it is the score view's own address, canonical `/schedule`, with the
 * first-visit block "Find your team" that `/` carries elsewhere. The date bar walks the season day by
 * day and its Calendar holds every game day; a league's whole season is `/schedule/<league>`, reached
 * from the rail, `/standings/<league>` and the team pages.
 *
 * Old links keep working with no JavaScript: `/schedule#2026-09-24` has a target, the calendar's link
 * to that day (`id="2026-09-24"`, components/schedule/SeasonCalendar.tsx).
 *
 * Static: no search params; "today" is the snapshot's own Pacific day, never `Date.now()`.
 */
export function generateMetadata(): Metadata {
  const counts = countGames(getGames());
  const list = coveredLeagueWords();
  const description = `${counts.total} ${SPORT_AUDIENCE} games in ${list} for ${SEASON_DISPLAY}: ${plural(counts.final, 'final score')}, ${counts.upcoming} still to come. Today's scores, and every game day.`;
  return {
    title: 'Schedule & results',
    description,
    alternates: { canonical: TODAY_SCORES_PATH },
    openGraph: {
      ...OG_BASE,
      ...ROOT_OG_IMAGE,
      url: TODAY_SCORES_PATH,
      title: 'Schedule & results — every league',
      description,
    },
  };
}

export default function SchedulePage() {
  // While `/` is the club season's home this is today's score view's one address, and the first-visit block comes
  // with it (DESIGN §40). `undefined`, not an empty fragment, elsewhere: nothing is rendered where home is Scores.
  return <ScoreDay date={getToday()} before={HOME_IS_SCORES ? undefined : <FindYourTeam index={getTeamSearchIndex()} />} />;
}
