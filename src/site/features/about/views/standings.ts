/** /about#standings (src/site/features/about/sections/StandingsSection.tsx): which leagues' tables follow which rule. */

import { getLeague } from '../../../../catalog/leagues/leagues';
import { crossCheckSkipReason } from '../../../../domain/standings/cross-check';
import type { LeagueSummary } from '../../../../store/season/leagues';
import type { AboutLeagues, LeagueRulesEntry } from './about-leagues';

export interface AboutStandings {
  tabled: LeagueSummary[];
  /** Leagues that use their points only to decide a title and publish no standings (EAL). */
  titleOnly: LeagueSummary[];
  tableOrdered: LeagueSummary[];
  /**
   * Leagues that publish no points rule or standings (the Sunset, the San Diego leagues): this site applies its own
   * 3-1-0 and says so, never that their rules require it (DESIGN-socal §2.1.7).
   */
  siteOrdered: LeagueSummary[];
  /** Every league that publishes its points rule. */
  ruleLeagues: LeagueSummary[];
  /** A division MaxPreps publishes no table for (crossCheckSkipReason), whose cross-check is skipped. */
  anyTableless: boolean;
  perLeague: LeagueRulesEntry[];
}

export function buildStandings({ leagues, tabled }: AboutLeagues): AboutStandings {
  const orderScope = (l: LeagueSummary) => getLeague(l.id).rules.orderScope;
  return {
    tabled,
    titleOnly: tabled.filter((l) => orderScope(l) === 'title'),
    tableOrdered: tabled.filter((l) => orderScope(l) === 'table'),
    siteOrdered: tabled.filter((l) => orderScope(l) === 'site'),
    ruleLeagues: tabled.filter((l) => orderScope(l) !== 'site'),
    anyTableless: leagues.some((l) => getLeague(l.id).divisions.some((d) => crossCheckSkipReason(d.id) !== null)),
    perLeague: leagues.map((summary) => ({ summary, config: getLeague(summary.id) })),
  };
}
