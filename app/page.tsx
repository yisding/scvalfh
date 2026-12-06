import type { Metadata } from 'next';

import { ClubSeasonPage, clubSeasonMetadata } from '../components/club-season/pages/ClubSeasonPage';
import FestivalNotice from '../components/home/FestivalNotice';
import FindYourTeam from '../components/home/FindYourTeam';
import { OG_BASE, SITE_NAME, leaguesBySectionWords } from '../components/layout/site';
import JsonLd from '../components/metadata/JsonLd';
import { websiteJsonLd } from '../components/metadata/structured-data';
import { ScoreDay } from '../components/schedule/ScoreDay';
import { getTeamSearchIndex, getToday } from '../lib/data';
import { HOME_IS_CLUB_SEASON } from '../lib/home';
import { SPORT_AUDIENCE } from '../lib/sports/current';
import { TEAMS } from '../lib/teams';

/**
 * `/` is this build's home (lib/sports/current.ts SPORT_HOME, lib/home.ts): the Scores page in every build but
 * volleyball's, where from December to the August rollover it is the club season's hub, the page of /club-season
 * (components/club-season/pages/ClubSeasonPage.tsx, DESIGN §40). The rest of this comment is the Scores case.
 *
 * `/` is the Scores page (DESIGN §33, "Home is Scores"): the score day view opened on today's
 * Pacific date, the same view `/schedule` and `/scores/[date]` print
 * (components/schedule/ScoreDay.tsx). There is no separate home layout. `home` tells the view this is
 * `/`: the visually hidden h1 starts with the site name.
 *
 * The one thing this page adds is the first-visit block, "Find your team", which the view prints at
 * the top of its main column; the scope stylesheet shows it only while no league is remembered. Above it, in field
 * hockey's build and only around each event's dates, a section head pointing to the National Hockey Festival's
 * results and one to Shooting Star Thanksgiving's (components/home/FestivalNotice.tsx, DESIGN §35.8, §37).
 *
 * Imports are relative, never `@/` (README, "Local development"): tests/ui/schedule-view.test.ts and others render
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

/** Static, as tests/ui/page-metadata.test.ts reads it: the hub's own metadata at `/` while it is home. */
export const metadata: Metadata = HOME_IS_CLUB_SEASON ? clubSeasonMetadata('/') : SCORES_METADATA;

export default function Home() {
  if (HOME_IS_CLUB_SEASON) {
    // The WebSite JSON-LD describes the site, so it stays on `/` whichever page `/` is.
    return (
      <>
        <JsonLd data={websiteJsonLd()} />
        <ClubSeasonPage />
      </>
    );
  }
  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <ScoreDay
        date={getToday()}
        home
        before={
          <>
            <FestivalNotice event="festival" />
            <FestivalNotice event="shootingstar" />
            <FindYourTeam index={getTeamSearchIndex()} />
          </>
        }
      />
    </>
  );
}
