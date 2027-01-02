import { HAS_CLUB_RANKINGS, HAS_COLLEGE_RANKINGS, HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../catalog/sports/features';
import { ARCHIVE_PATH } from '../../catalog/sports/current-season';
import { HOME_IS_CLUB_SEASON, homeExact } from '../../catalog/sports/home';
import { RANKINGS_PATH } from '../../domain/club-rating/rankings-path';
import { COLLEGE_RANKINGS_PATH } from '../../domain/college-rating/rankings-path';
import { DATA_CORRECTIONS_URL } from '../metadata/site';
import { LEVELS_ARE_GRADES, SECOND_LEVEL } from '../words/level-words';
import { NAV_LABELS } from '../words/nav-labels';
import type { MoreMenuLink } from './MoreMenu';

/**
 * Where the shell links: the header nav (TopNav.tsx), the phone bar and its More sheet (BottomTabBar.tsx) and the
 * footer index (Attribution.tsx). One order: the phone bar's four tabs are the start of the header's row, which is the
 * start of the footer's index. Read by server components only; a link's words are props by the time a client one has
 * them, so nothing here is in the client bundle.
 */
export interface SiteLink {
  href: string;
  label: string;
}

/** The phone bar's tabs. BottomTabBar puts the date of a league's latest results on the Scores tab's league targets. */
export const TABS: readonly SiteLink[] = [
  { href: '/schedule', label: NAV_LABELS.scores },
  { href: '/standings', label: NAV_LABELS.standings },
  { href: '/playoffs', label: NAV_LABELS.playoffs },
  { href: '/teams', label: NAV_LABELS.teams },
];

const LEADERS: SiteLink = { href: '/leaders', label: NAV_LABELS.leaders };
const JV: SiteLink = { href: '/jv', label: NAV_LABELS.jv };
const HISTORY: SiteLink = { href: ARCHIVE_PATH, label: NAV_LABELS.history };
const ABOUT: SiteLink = { href: '/about', label: NAV_LABELS.about };
const CLUB_SEASON: SiteLink = { href: '/club-season', label: NAV_LABELS.clubSeason };
/** The club tournaments and the clubs in them (DESIGN §57, §74.6): field hockey's. */
const TOURNAMENTS: readonly SiteLink[] = HAS_FESTIVAL ? [{ href: '/tournaments', label: NAV_LABELS.tournaments }] : [];
/** Both lists of them: California's, and the other states' beside it (DESIGN §75.3). */
const CLUBS: readonly SiteLink[] = HAS_NATIONAL_CLUBS ? [{ href: '/clubs', label: NAV_LABELS.clubs }] : [];
/** Every rated club in order and on a map (DESIGN §78): field hockey's. */
const RANKINGS: readonly SiteLink[] = HAS_CLUB_RANKINGS ? [{ href: RANKINGS_PATH, label: NAV_LABELS.rankings }] : [];
/** Every NCAA team in order, on the same map (DESIGN §83): field hockey's. */
const COLLEGE_RANKINGS: readonly SiteLink[] = HAS_COLLEGE_RANKINGS ? [{ href: COLLEGE_RANKINGS_PATH, label: NAV_LABELS.collegeRankings }] : [];

/** The corrections thread, last in the More sheet and in the footer index. */
export const REPORT_LINK: SiteLink = { href: DATA_CORRECTIONS_URL, label: NAV_LABELS.report };

export interface TopLink extends SiteLink {
  srSuffix?: string;
  /**
   * The link's other own page: `['/']` on the link whose page the home page is (src/catalog/sports/home.ts homeExact).
   */
  exact?: readonly string[];
}

/** A header link, with `exact` only where the home page is its page. */
function topLink(link: Omit<TopLink, 'exact'>): TopLink {
  const exact = homeExact(link.href);
  return exact ? { ...link, exact } : link;
}

/**
 * The header nav (DESIGN §33). Six sections, and a seventh, last, in two builds: field hockey's "Tournaments" (DESIGN
 * §74.6), and "Club season" where that is the home (volleyball's from December to its August rollover,
 * src/catalog/sports/home.ts; DESIGN §40). The wordmark is
 * the home link, so there is no "Home": the home page lights the link whose page it is (`exact`, NavLink), Scores where
 * home is the score view, Club season where it is the club season's hub. tests/site/shell/header-fit.test.ts has a
 * measured width for every label here and fails when one is added without it; a row of more than six links carries
 * `data-tight` (app/globals.css), which it also holds.
 */
export const TOP_LINKS: readonly TopLink[] = [
  ...TABS.map(topLink),
  topLink(LEADERS),
  // The suffix is short on purpose: the nav is in every page's first-load JS.
  topLink({ ...JV, ...(LEVELS_ARE_GRADES ? {} : { srSuffix: ` (${SECOND_LEVEL.long})` }) }),
  ...(HOME_IS_CLUB_SEASON ? [topLink(CLUB_SEASON)] : []),
  ...TOURNAMENTS.map(topLink),
];

/**
 * The More sheet's first row, above the reader's team: the club season's, while it is this build's home (DESIGN §40).
 */
export const MORE_LEAD: MoreMenuLink | undefined = HOME_IS_CLUB_SEASON
  ? { ...CLUB_SEASON, exact: homeExact(CLUB_SEASON.href) }
  : undefined;

/**
 * The More sheet's links, in the footer index's order. Every route here is in MoreMenu's MORE_ROUTES. On a phone the
 * tournaments and the clubs are here, not on the bar (tests/site/shell/tab-labels.test.ts).
 */
export const MORE_LINKS: readonly MoreMenuLink[] = [
  LEADERS,
  JV,
  ...TOURNAMENTS,
  ...CLUBS,
  ...RANKINGS,
  ...COLLEGE_RANKINGS,
  HISTORY,
  ABOUT,
  { ...REPORT_LINK, external: true },
];

/** The footer's site index; the corrections thread follows it (Attribution.tsx). */
export const FOOTER_LINKS: readonly SiteLink[] = [...TABS, LEADERS, JV, ...TOURNAMENTS, ...CLUBS, ...RANKINGS, ...COLLEGE_RANKINGS, HISTORY, ABOUT];
