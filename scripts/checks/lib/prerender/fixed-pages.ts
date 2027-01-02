/**
 * The pages with no params, and the routes, that this sport's build prerenders. A route another sport has alone is a
 * 404 here, which `next build` writes as a not-found page and vinext skips, so it is not expected
 * (src/catalog/sports/current.ts says which sport has what).
 */

import { TOURNAMENT_LEAGUE_IDS } from '../../../../src/catalog/leagues/leagues';
import {
  HAS_CLUB_CALENDAR,
  HAS_CLUB_HUB,
  HAS_CLUB_LEAGUE,
  HAS_CLUB_RANKINGS,
  HAS_COLLEGE_RANKINGS,
  HAS_FESTIVAL,
  HAS_NATIONAL_CLUBS,
  HAS_RECRUITING,
} from '../../../../src/catalog/sports/features';
import { ARCHIVE_SEASON } from '../../../../src/catalog/sports/current-season';
import { hasFreshmanLevel } from '../../../../src/store/levels/freshman';

/** The pages with no params (`index` is `/`), by their prerendered file name without `.html`. */
export const ALL_FIXED_PAGES = [
  'index',
  'about',
  'standings',
  'schedule',
  'playoffs',
  'teams',
  'leaders',
  `history/${ARCHIVE_SEASON}`,
  'clubs',
  'club-calendar',
  'club-season',
  'club-season/your-teams',
  'commits',
  'recruiting',
  'jv',
  'freshman',
  'tournaments',
  // National clubs (DESIGN §59).
  'national-clubs',
  // The club rankings (DESIGN §78).
  'rankings',
  // The college rankings (DESIGN §83).
  'college-rankings',
] as const;

/**
 * The tournaments index (DESIGN §57): field hockey's build only (HAS_FESTIVAL). Every other tournament page is a
 * nested family below, from src/domain/tournaments/editions.ts.
 */
const FESTIVAL_PAGES: readonly string[] = ['tournaments'];

/**
 * The fixed pages this build prerenders: a route this sport's build does not have (src/catalog/sports/features.ts
 * HAS_RECRUITING: every high school build, not the VAL's; HAS_CLUB_CALENDAR: field hockey and volleyball;
 * HAS_CLUB_HUB: volleyball; HAS_FESTIVAL: field hockey) is
 * a 404 there, which `next build` writes as a not-found page and vinext skips, so it is not expected.
 */
export const FIXED_PAGES = ALL_FIXED_PAGES.filter(
  (p) =>
    (HAS_RECRUITING || !['clubs', 'commits', 'recruiting'].includes(p)) &&
    (HAS_CLUB_CALENDAR || p !== 'club-calendar') &&
    (HAS_CLUB_HUB || p !== 'club-season') &&
    (HAS_CLUB_LEAGUE || p !== 'club-season/your-teams') &&
    (HAS_FESTIVAL || !FESTIVAL_PAGES.includes(p)) &&
    // National clubs (DESIGN §59): field hockey's.
    (HAS_NATIONAL_CLUBS || p !== 'national-clubs') &&
    // The club and the college rankings (DESIGN §78, §83): field hockey's.
    (HAS_CLUB_RANKINGS || p !== 'rankings') &&
    (HAS_COLLEGE_RANKINGS || p !== 'college-rankings') &&
    (hasFreshmanLevel() || p !== 'freshman'),
);

/**
 * Prerendered pages that are on purpose no sitemap entry (`noindex`, a view of one browser's list): the followed teams'
 * page (DESIGN §41.8). assert-vinext-prerender.ts exempts them from "prerendered but not in the sitemap", with the empty
 * freshman league pages (./expected-families.ts `emptyFreshmanLeagueIds`), and fails when the sitemap lists one.
 */
export const NOINDEX_PAGES: readonly string[] = FIXED_PAGES.filter((p) => p === 'club-season/your-teams').map((p) => `${p}.html`);

/** The tournaments' route patterns (app/tournaments, DESIGN §57), as vinext names them. */
const TOURNAMENT_ROUTES: readonly string[] = [
  '/tournaments',
  '/tournaments/:series',
  '/tournaments/:series/:edition',
  '/tournaments/:series/:edition/schedule',
  '/tournaments/:series/:edition/clubs',
  '/tournaments/:series/:edition/teams/:team',
  '/tournaments/:series/:edition/:division',
];

/** vinext route patterns a build skips because they render a 404 there or have no params (no tournament league). */
export const SKIPPED_ROUTES: readonly string[] = [
  ...(HAS_RECRUITING ? [] : ['/clubs', '/clubs/:slug', '/commits', '/recruiting']),
  ...(HAS_CLUB_CALENDAR ? [] : ['/club-calendar']),
  // The club season's hub (DESIGN §40): volleyball's; any other build renders it as a 404.
  ...(HAS_CLUB_HUB ? [] : ['/club-season']),
  // The followed teams' page (DESIGN §41.8): the league's, a 404 in any other build.
  ...(HAS_CLUB_LEAGUE ? [] : ['/club-season/your-teams']),
  // The tournaments (DESIGN §57): any other build renders the index as a 404 and has no edition, so no params.
  ...(HAS_FESTIVAL ? [] : TOURNAMENT_ROUTES),
  // National clubs (DESIGN §59): field hockey's; any other build renders the index as a 404 and has no club.
  ...(HAS_NATIONAL_CLUBS ? [] : ['/national-clubs', '/national-clubs/:club']),
  // The club and the college rankings (DESIGN §78): field hockey's; any other build renders them as a 404.
  ...(HAS_CLUB_RANKINGS ? [] : ['/rankings']),
  ...(HAS_COLLEGE_RANKINGS ? [] : ['/college-rankings']),
  // The NCVA league's pages (DESIGN §41): volleyball's; any other build has no params.
  ...(HAS_CLUB_LEAGUE
    ? []
    : ['/club-season/:season/:key/:ageGroup', '/club-season/:season/:key/:ageGroup/:round', '/club-season/:season/day/:date', '/clubs/:slug/:season/:team']),
  ...(TOURNAMENT_LEAGUE_IDS.length > 0 ? [] : ['/playoffs/:league']),
  // The freshman level (girls soccer and boys basketball): any other build renders the hub as a 404 and has no params.
  ...(hasFreshmanLevel() ? [] : ['/freshman', '/freshman/:league', '/freshman/game/:id']),
];
