import type { Metadata } from 'next';

import { ClubSeasonPage, clubSeasonMetadata } from '../src/site/features/club-season/pages/ClubSeasonPage';
import { OG_BASE, SITE_NAME, leaguesBySectionWords } from '../src/site/metadata/site';
import JsonLd from '../src/site/metadata/JsonLd';
import { websiteJsonLd } from '../src/site/metadata/structured-data';
import { HOME_IS_CLUB_SEASON } from '../src/catalog/sports/home';
import { SPORT_AUDIENCE } from '../src/catalog/sports/current';
import { TEAMS } from '../src/catalog/teams/teams';

/**
 * `/` is this build's home (src/catalog/sports/home-switch.ts SPORT_HOME, src/catalog/sports/home.ts): the Scores page in every build but
 * volleyball's, where from December to the August rollover it is the club season's hub, the page of /club-season
 * (src/site/features/club-season/pages/ClubSeasonPage.tsx, DESIGN §40). The rest of this comment is the Scores case.
 *
 * `/` is the Scores page (DESIGN §33, "Home is Scores"): the score day view opened on today's
 * Pacific date, the same view `/schedule` and `/scores/[date]` print
 * (src/site/features/schedule/ScoreDay.tsx). There is no separate home layout. `home` tells the view this is
 * `/`: the visually hidden h1 starts with the site name.
 *
 * The one thing this page adds (src/site/features/home/HomeScoreDay.tsx) is the first-visit block, "Find your team", which the view prints at
 * the top of its main column; the scope stylesheet shows it only while no league is remembered. Above it, in field
 * hockey's build, a section head pointing to the 2026 NCFH.net Awards on Stick Together (src/site/features/home/AwardsNotice.tsx)
 * and, only around each event's dates, one pointing to the National Hockey Festival's results and one to Shooting Star
 * Thanksgiving's (src/site/features/home/FestivalNotice.tsx, DESIGN §35.8, §37).
 *
 * Imports are relative, never `@/` (README, "Local development"): tests/site/features/schedule/schedule-view.test.ts and others render
 * pages with `react-dom/server` under Vitest, which has no path alias.
 *
 * Static: "today" is the snapshot's own Pacific day (`getToday()`), never `Date.now()`, and there is
 * no `searchParams` in this signature.
 */
const SCORES_METADATA: Metadata = {
  // Absolute, so the layout's suffix does not repeat the brand.
  title: { absolute: `${SITE_NAME} Scores & Standings` },
  description: `Scores, standings and playoff pictures for the ${TEAMS.length} ${SPORT_AUDIENCE} teams in ${leaguesBySectionWords('name')}. Unofficial, updated twice daily.`,
  alternates: { canonical: '/' },
  openGraph: { ...OG_BASE, title: SITE_NAME, url: '/' },
};

/** Static, as tests/site/routes/page-metadata.test.ts reads it: the hub's own metadata at `/` while it is home. */
export const metadata: Metadata = HOME_IS_CLUB_SEASON ? clubSeasonMetadata('/') : SCORES_METADATA;

export default async function Home() {
  if (HOME_IS_CLUB_SEASON) {
    // The WebSite JSON-LD describes the site, so it stays on `/` whichever page `/` is.
    return (
      <>
        <JsonLd data={websiteJsonLd()} />
        <ClubSeasonPage />
      </>
    );
  }
  // The score view and its blocks are imported inside a branch the bundler folds on the literal
  // `process.env.SCVAL_HOME`, which next.config.ts and vite.config.ts inline from SPORT_HOME: Next counts a client
  // module that a route's server modules import statically as that route's, rendered or not, so a static import put
  // "Find your team" in `/`'s first load where `/` is the club season's hub (+10,697 B in volleyball, 2026-12-06). Unset
  // under Vitest, where the branch is reached whenever the hub is not home (tests/site/prefs/home-switch.test.ts holds the import).
  if (process.env.SCVAL_HOME !== 'club-season') {
    const { default: HomeScoreDay } = await import('../src/site/features/home/HomeScoreDay');
    return (
      <>
        <JsonLd data={websiteJsonLd()} />
        <HomeScoreDay />
      </>
    );
  }
  throw new Error('app/page.tsx: SCVAL_HOME says the club season is home, SPORT_HOME says it is not');
}
