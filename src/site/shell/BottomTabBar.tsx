import { getFetchedAt } from '../../store/season/snapshot';
import { getScoresLandingDate } from '../../store/season/games';
import { formatStamp } from '../../core/dates';
import { homeExact } from '../../catalog/sports/home';
import { LEAGUE_IDS } from '../../catalog/leagues/leagues';
import type { LeagueId, TeamSlug } from '../../model/ids';
import MoreMenu from './MoreMenu';
import NavLink from './NavLink';
import { navLeagueHrefs } from './nav-league-hrefs';
import { MORE_LEAD, MORE_LINKS, TABS } from './nav-links';

/**
 * The phone bar (DESIGN §33): four text tabs, the same sections in the same order as the start of the header nav, and a
 * More sheet (MoreMenu.tsx) for the rest (nav-links.ts). No icons. The wordmark is Home, and the home page lights the
 * cell whose page it is (src/catalog/sports/home.ts homeExact): the Scores cell where home is the Scores page, the More
 * cell where it is the club season's hub, whose row leads the sheet.
 *
 * The bar is 52px tall plus the safe-area inset, on the page colour (it is not a band). Each cell is as wide as its word
 * plus an equal share of the spare width; the labels are measured (tests/site/shell/tab-labels.test.ts): none truncates
 * at any supported width or text size. The current tab carries `aria-current` (NavLink.tsx), a 3px accent bar on the
 * cell's top edge AND a 700 label, never colour alone.
 *
 * After hydration the four tabs follow the page's league, else the remembered one (`/schedule/<id>#<date>`,
 * `/standings/<id>`, `/playoffs#<id>` or `/playoffs/mcal`, `/teams#<id>`; DESIGN §15.3); the static HTML keeps the index
 * hrefs. Scores opens on the latest results, not on the top of a season-long list: its href carries the date as a
 * fragment (scoresHrefs). The header's Scores link stays plain `/schedule`.
 */

/**
 * The Scores tab's landing date, across every league or within one (src/store/season/games
 * getScoresLandingDate, which ScheduleList also reads). Each day on /schedule's calendar
 * (src/site/features/schedule/SeasonCalendar.tsx) and each date group on /schedule/<id>
 * (src/site/features/schedule/ScheduleList.tsx) carries its date key as its `id`.
 */
function scoresDate(league?: LeagueId): string | null {
  return getScoresLandingDate(league ? { league } : {});
}

const withDate = (path: string, date: string | null) => (date ? `${path}#${date}` : path);

/**
 * `/schedule#<date>` for the Scores tab, plus its per-league targets `/schedule/<id>#<date>`.
 * Computed at build time like every other page fact, so it costs no client JavaScript. NavLink
 * compares only the path part, so the tab is still current on /schedule and /schedule/<id>.
 */
function scoresHrefs(): { href: string; leagueHrefs: Readonly<Record<LeagueId, string>> } {
  return {
    href: withDate('/schedule', scoresDate()),
    leagueHrefs: Object.fromEntries(LEAGUE_IDS.map((id) => [id, withDate(`/schedule/${id}`, scoresDate(id))])),
  };
}

export interface BottomTabBarProps {
  /** `{ slug: league }` for every team (the same map the prefs script embeds). */
  slugLeague?: Readonly<Record<TeamSlug, LeagueId>>;
  /** `{ slug: short name }` for every team: the More sheet's row for the reader's pinned team names it. */
  teamNames?: Readonly<Record<TeamSlug, string>>;
}

export function BottomTabBar({ slugLeague, teamNames }: BottomTabBarProps) {
  const hrefs = navLeagueHrefs();
  const scores = scoresHrefs();
  return (
    <nav aria-label="Sections" className="sx-chrome-bottom sx-tabbar">
      <ul>
        {TABS.map((tab) => (
          <li key={tab.href}>
            <NavLink
              href={tab.href === '/schedule' ? scores.href : tab.href}
              variant="tab"
              label={tab.label}
              leagueHrefs={tab.href === '/schedule' ? scores.leagueHrefs : hrefs[tab.href]}
              slugLeague={hrefs[tab.href] ? slugLeague : undefined}
              // TABS' own href, not the dated one: `/` is the Scores tab's page only where home is Scores.
              exact={homeExact(tab.href)}
            />
          </li>
        ))}
        <li>
          <MoreMenu
            lead={MORE_LEAD}
            links={MORE_LINKS}
            stamp={`Updated ${formatStamp(getFetchedAt())}`}
            teamNames={teamNames}
            mascotBase="/mascots/"
          />
        </li>
      </ul>
    </nav>
  );
}

export default BottomTabBar;
