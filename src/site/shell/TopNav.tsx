import { HOME_IS_CLUB_SEASON, homeExact } from '../../catalog/sports/home';
import type { LeagueId, TeamSlug } from '../../model/ids';

import { LEVELS_ARE_GRADES, SECOND_LEVEL } from '../words/level-words';
import NavLink from './NavLink';
import { navLeagueHrefs } from './nav-league-hrefs';
import { NAV_LABELS } from '../metadata/site';

export interface TopLink {
  href: string;
  label: string;
  srSuffix?: string;
  /** The link's other own page: `['/']` on the link whose page the home page is (src/catalog/sports/home.ts homeExact). */
  exact?: readonly string[];
}

/** A header link, with `exact` only where the home page is its page. */
function topLink(link: Omit<TopLink, 'exact'>): TopLink {
  const exact = homeExact(link.href);
  return exact ? { ...link, exact } : link;
}

/**
 * The header nav (DESIGN §33). Six sections, and a seventh, "Club season", last, in the build whose home is the club
 * season (volleyball's from December 2026 to its August rollover, src/catalog/sports/home.ts; DESIGN §40). The wordmark is the home
 * link, so there is no "Home": the home page lights the link whose page it is (`exact`, NavLink), Scores where home
 * is the score view, Club season where it is the club season's hub. The first four are, in order, the phone bar's
 * tabs. History and About are in the footer and the phone More sheet. tests/site/shell/header-fit.test.ts has a measured
 * width for every label here and fails when one is added without it; a row of more than six links carries
 * `data-tight` (app/globals.css), which it also holds.
 */
export const TOP_LINKS: readonly TopLink[] = [
  topLink({ href: '/schedule', label: NAV_LABELS.scores }),
  topLink({ href: '/standings', label: NAV_LABELS.standings }),
  topLink({ href: '/playoffs', label: NAV_LABELS.playoffs }),
  topLink({ href: '/teams', label: NAV_LABELS.teams }),
  topLink({ href: '/leaders', label: NAV_LABELS.leaders }),
  // The suffix is short on purpose: the nav is in every page's first-load JS.
  topLink({ href: '/jv', label: NAV_LABELS.jv, ...(LEVELS_ARE_GRADES ? {} : { srSuffix: ` (${SECOND_LEVEL.long})` }) }),
  ...(HOME_IS_CLUB_SEASON ? [topLink({ href: '/club-season', label: NAV_LABELS.clubSeason })] : []),
];

export interface TopNavProps {
  className?: string;
  /** `{ slug: league }` for every team (the same map the prefs script embeds). */
  slugLeague?: Readonly<Record<TeamSlug, LeagueId>>;
}

export function TopNav({ className, slugLeague }: TopNavProps) {
  const hrefs = navLeagueHrefs();
  return (
    // `data-tight`: a seventh link has its row drawn tighter from 768 to 1279, so it still fits (globals.css).
    <nav aria-label="Main" className={className} data-tight={TOP_LINKS.length > 6 ? '' : undefined}>
      <ul>
        {TOP_LINKS.map((link) => (
          <li key={link.href}>
            <NavLink
              href={link.href}
              variant="top"
              label={link.label}
              srSuffix={link.srSuffix}
              exact={link.exact}
              leagueHrefs={hrefs[link.href]}
              // Only a league-aware link needs the map; the same object reference is passed to
              // each, so the Flight serializer can write it once and refer back to it.
              slugLeague={hrefs[link.href] ? slugLeague : undefined}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default TopNav;
