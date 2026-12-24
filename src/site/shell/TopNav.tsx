import type { LeagueId, TeamSlug } from '../../model/ids';

import NavLink from './NavLink';
import { navLeagueHrefs } from './nav-league-hrefs';
import { TOP_LINKS } from './nav-links';

/**
 * The header nav (DESIGN §33): nav-links.ts TOP_LINKS, each link league-aware where its section has league pages.
 */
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
