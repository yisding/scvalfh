import type { Metadata } from 'next';

import { ClubSeasonPage, clubSeasonMetadata } from '../src/site/features/club-season/pages/ClubSeasonPage';
import JsonLd from '../src/site/metadata/JsonLd';
import { websiteJsonLd } from '../src/site/metadata/structured-data';
import { HOME_IS_CLUB_SEASON } from '../src/catalog/sports/home';
import { SCORES_METADATA } from '../src/site/features/home/home-metadata';

/**
 * `/` is this build's home (src/catalog/sports/home-switch.ts SPORT_HOME, src/catalog/sports/home.ts): the Scores page
 * in every build but volleyball's (DESIGN §33, "Home is Scores"), where from December to the August rollover it is the
 * club season's hub, the page of /club-season (src/site/features/club-season/pages/ClubSeasonPage.tsx, DESIGN §40).
 *
 * The Scores page is today's score day view, as `/schedule` and `/scores/[date]` print it, with the home page's own
 * blocks above it (src/site/features/home/HomeScoreDay.tsx). Static: "today" is the snapshot's own Pacific day, never
 * `Date.now()`, and there is no `searchParams` in this signature.
 *
 * Imports are relative, never `@/` (docs/development.md): tests render pages with `react-dom/server` under
 * Vitest, which has no path alias.
 */

// Static, as tests/site/routes/page-metadata.test.ts reads it: the hub's own metadata at `/` while it is home.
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
  // "Find your team" in `/`'s first load where `/` is the club season's hub (+10,697 B in volleyball). Unset under
  // Vitest, where the branch is reached whenever the hub is not home (tests/site/prefs/home-switch.test.ts holds the
  // import).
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
