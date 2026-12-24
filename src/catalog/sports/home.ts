/**
 * The home page's switch, spelled out (src/catalog/sports/home-switch.ts SPORT_HOME; DESIGN §40;
 * docs/design/club-season-plan.md, "The home page and the high school season"). `/` renders one page that also has an
 * address of its own: the score day view, whose own address is /schedule, or the club season's hub, whose own address
 * is /club-season. Every rule that depends on which reads it here, so turning the switch is one word.
 *
 * Server modules only, as src/catalog/sports/current.ts is; NavLink and MoreMenu take `exact` as a prop. Each function
 * takes the home as its last argument, defaulting to this build's, so both values are tested as plain functions.
 */
import { HAS_CLUB_HUB } from './features';
import { SPORT_HOME, type SportHome } from './home-switch';

if (SPORT_HOME === 'club-season' && !HAS_CLUB_HUB) {
  throw new Error('src/catalog/sports/home.ts: SPORT_HOME is club-season in a build with no /club-season page (SPORT_FEATURES.clubHub)');
}

/** `/` is the score day view (DESIGN §33, "Home is Scores"). */
export const HOME_IS_SCORES = SPORT_HOME === 'scores';
/** `/` is the club season's hub (DESIGN §40). */
export const HOME_IS_CLUB_SEASON = SPORT_HOME === 'club-season';

/** The own address of the page `/` renders: /schedule for the score view, /club-season for the hub. */
export function homePagePath(home: SportHome = SPORT_HOME): '/schedule' | '/club-season' {
  return home === 'scores' ? '/schedule' : '/club-season';
}

/** The own address of the page `/` renders in this build. */
export const HOME_PAGE_PATH = homePagePath();

/** A page's canonical path: `/` for the page `/` renders, else its own. */
export function canonicalPath(path: string, home: SportHome = SPORT_HOME): string {
  return path === homePagePath(home) ? '/' : path;
}

/** Where today's score view is: `/` while home is Scores, `/schedule` while `/` is the club home. */
export const TODAY_SCORES_PATH = canonicalPath('/schedule');

/**
 * A game day's score view: the snapshot's own day (`today`: src/store/season/snapshot.ts getToday, passed in because
 * the catalog reads no data) at today's score view, any other at /scores/<date>.
 */
export function scoresDayHref(date: string, today: string, home: SportHome = SPORT_HOME): string {
  return date === today ? canonicalPath('/schedule', home) : `/scores/${date}`;
}

/**
 * NavLink's and the More row's `exact`: `['/']` for the link whose page the home page is (its path part, before any
 * `#`), else undefined.
 */
export function homeExact(href: string, home: SportHome = SPORT_HOME): readonly string[] | undefined {
  return href.split('#')[0] === homePagePath(home) ? ['/'] : undefined;
}
