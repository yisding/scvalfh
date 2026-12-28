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
 * The Scores tab's per-league targets, `/schedule/<id>#<date>`: the league's whole season, opened at the date of its
 * latest results (`getScoresLandingDate`, whose date groups src/site/features/schedule/ScheduleList.tsx lays out).
 * The tab's own `/schedule` is one day's page and carries no date: a date there names that day's link in the closed
 * Calendar (src/site/features/schedule/SeasonCalendar.tsx), and a router that is given a target it cannot scroll to
 * leaves the reader at the last page's scroll position.
 *
 * Computed at build time like every other page fact, so it costs no client JavaScript. NavLink compares only the path
 * part, so the tab is still current on /schedule/<id>.
 */
function scoresLeagueHrefs(): Readonly<Record<LeagueId, string>> {
  return Object.fromEntries(
    LEAGUE_IDS.map((id) => {
      const date = getScoresLandingDate({ league: id });
      return [id, date ? `/schedule/${id}#${date}` : `/schedule/${id}`];
    }),
  );
}

export interface BottomTabBarProps {
  /** `{ slug: league }` for every team (the same map the prefs script embeds). */
  slugLeague?: Readonly<Record<TeamSlug, LeagueId>>;
  /** `{ slug: short name }` for every team: the More sheet's row for the reader's pinned team names it. */
  teamNames?: Readonly<Record<TeamSlug, string>>;
}

/**
 * The phone bar (DESIGN §33): four text tabs, the same sections in the same order as the start of the header nav, and a
 * More sheet (MoreMenu.tsx) for the rest (nav-links.ts). No icons. The wordmark is Home, and the home page lights the
 * cell whose page it is (src/catalog/sports/home.ts homeExact): the Scores cell where home is the Scores page, the More
 * cell where it is the club season's hub, whose row leads the sheet.
 *
 * The bar is 52px tall plus the safe-area inset, on the page colour (it is not a band). Each cell is as wide as its
 * word plus an equal share of the spare width; the labels are measured (tests/site/shell/tab-labels.test.ts): none
 * truncates at any supported width or text size. The current tab carries `aria-current` (NavLink.tsx), a 3px accent bar
 * on the cell's top edge AND a 700 label, never colour alone.
 *
 * After hydration the four tabs follow the page's league, else the remembered one (`/schedule/<id>#<date>`,
 * `/standings/<id>`, `/playoffs#<id>` or `/playoffs/mcal`, `/teams#<id>`; DESIGN §15.3); the static HTML keeps the
 * index hrefs. A league's Scores opens on its latest results, not on the top of a season-long list: that target carries
 * the date as a fragment (scoresLeagueHrefs). The header's Scores link goes to plain `/schedule/<id>`.
 */
export function BottomTabBar({ slugLeague, teamNames }: BottomTabBarProps) {
  const hrefs = navLeagueHrefs();
  const scoresHrefs = scoresLeagueHrefs();
  return (
    <nav aria-label="Sections" className="sx-chrome-bottom sx-tabbar">
      <ul>
        {TABS.map((tab) => (
          <li key={tab.href}>
            <NavLink
              href={tab.href}
              variant="tab"
              label={tab.label}
              leagueHrefs={tab.href === '/schedule' ? scoresHrefs : hrefs[tab.href]}
              slugLeague={hrefs[tab.href] ? slugLeague : undefined}
              // `/` is the Scores tab's page only where home is Scores.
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
