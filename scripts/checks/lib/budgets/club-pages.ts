/**
 * The budgets of the club season's pages (DESIGN §41) and of the club pages that list their league teams (§17.7),
 * volleyball's build only: field hockey's /clubs pages are in ./tournament-pages.ts, and the other builds' have no line.
 * Each is a multiple of `schedule`, the long list of matches most of them are.
 */
import { readdirSync } from 'node:fs';
import path from 'node:path';

import { HAS_CLUB_LEAGUE, HAS_CLUB_TEAM_GROUPS } from '../../../../src/catalog/sports/features';
import { PAGES_DIR } from '../built-pages';
import { PageWeights, htmlIn } from './page-weight';
import type { BudgetReport } from './report';

/** Which pages of the build each kind is, and its line. */
const LEAGUE_PAGES = [
  // A page per age group holding every round would be 3.7 × schedule for the 14s: the reason a round has its own
  // (§41.2).
  { what: '/club-season/<season>/<key>/<age group>', pattern: /^club-season\/[^/]+\/(?!day\/)[^/]+\/[^/]+\.html$/, times: 0.4 },
  { what: '/club-season/<season>/<key>/<age group>/<round>', pattern: /^club-season\/[^/]+\/[^/]+\/[^/]+\/[^/]+\.html$/, times: 0.7 },
  // 113,428 B, 86 % of the line. A heavier day (more local teams, a second event) needs the line looked at, and the page
  // cannot be cut without dropping matches a family looks for (§41.7).
  { what: '/club-season/<season>/day/<date>', pattern: /^club-season\/[^/]+\/day\/[^/]+\.html$/, times: 1.1 },
  // A hidden card for each of the 422 teams, 66,361 B.
  { what: '/club-season/your-teams', pattern: /^club-season\/your-teams\.html$/, times: 0.7 },
  { what: '/clubs/<club>/<season>/<team>', pattern: /^clubs\/[^/]+\/[^/]+\/[^/]+\.html$/, times: 0.3 },
] as const;

function checkLeaguePages(pages: PageWeights): void {
  const all = (readdirSync(PAGES_DIR, { recursive: true }) as string[]).map((f) => f.split(path.sep).join('/')).filter((f) => f.endsWith('.html'));
  for (const { what, pattern, times } of LEAGUE_PAGES) {
    pages.largest(what, all.filter((f) => pattern.test(f)), times, 'schedule', `no prerendered ${what} pages`);
  }
}

/** Each club page gains a section a season, so these are the lines that move first. */
function checkClubPages(pages: PageWeights): void {
  pages.html('/clubs', 'clubs.html', 0.3, 'schedule');
  // A row per tied player, 339,761 B.
  pages.html('/recruiting', 'recruiting.html', 3.2, 'schedule');
  pages.largest('/clubs/<club>', htmlIn('clubs'), 0.4, 'schedule', `${path.join(PAGES_DIR, 'clubs')} has no prerendered club pages`, 'clubs');
}

export function checkClubSeasonPages(report: BudgetReport): void {
  const pages = new PageWeights(report);
  if (HAS_CLUB_LEAGUE) checkLeaguePages(pages);
  if (HAS_CLUB_TEAM_GROUPS) checkClubPages(pages);
}
