/**
 * The first-load JS budgets: at most ALLOWANCE over the baseline page nearest in size. A config, the registry or zod
 * reaching the browser through a 'use client' import is tens of KB, which is what these catch; the allowance is what
 * has been added to every page since the baselines: the framework's own growth, and 1 KB for the "Updated" stamp.
 * Measurements: docs/operations/budgets.md.
 *
 * On a `next build` the number is Next's (firstLoadUncompressedJsBytes). vinext writes none, so with `--vinext` it is
 * measured from the page (lib/vinext-first-load.ts), on the largest page of each route.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { HAS_CLUB_HUB, HAS_CLUB_LEAGUE, HAS_CLUB_RANKINGS, HAS_COLLEGE_RANKINGS, HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../../../src/catalog/sports/features';
import { HOME_IS_SCORES } from '../../../../src/catalog/sports/home';
import { BUILD_COMMAND, PAGES_DIR, VINEXT } from '../built-pages';
import { clientAssetsDir, firstLoadMeter, routePages, type PrerenderedRoute } from '../vinext-first-load';
import { baseline, type BaselineName } from './baseline';
import { KB, type BudgetReport } from './report';

const STATS = '.next/diagnostics/route-bundle-stats.json';
const VINEXT_PRERENDER = 'dist/server/vinext-prerender.json';

const ALLOWANCE = 25 * KB;
/**
 * What vinext's client runtime weighs over Next's, alike on every route (next 16.4.6, vinext 1.4.9). A vinext upgrade
 * moves it: docs/operations/budgets.md has how it was measured.
 */
const VINEXT_RUNTIME = 52 * KB;

const ROUTES: readonly (readonly [route: string, base: BaselineName])[] = [
  ['/', 'index'],
  // Today's score view, wherever it lives (DESIGN §40): `/`'s page without the first-visit block where home is Scores,
  // and with it where home is the club season. This line is above that block's weight, so it is
  // tests/site/prefs/home-switch.test.ts that keeps the block's script off the other builds' /schedule.
  ['/schedule', HOME_IS_SCORES ? 'standings' : 'index'],
  ['/schedule/[league]', 'schedule'],
  ['/teams', 'teams'],
  ['/teams/[slug]', 'teams'],
  ['/standings/[league]', 'standings'],
  ['/leaders', 'standings'],
  // The tournaments' only client modules are the follow controls, the "Only my teams" filter and the freshness notice
  // (DESIGN §35): no data and no zod may reach them (tests/architecture/client-boundary.test.ts).
  ...standingsSized(HAS_FESTIVAL, [
    '/tournaments',
    '/tournaments/[series]',
    '/tournaments/[series]/[edition]',
    '/tournaments/[series]/[edition]/schedule',
    '/tournaments/[series]/[edition]/clubs',
    '/tournaments/[series]/[edition]/[division]',
    '/tournaments/[series]/[edition]/teams/[team]',
  ]),
  // The list of clubs holds one small client module, its find box; a club's page, the follow controls (DESIGN §74.3), at
  // /clubs too (§75.1).
  ...standingsSized(HAS_NATIONAL_CLUBS, ['/clubs', '/clubs/[slug]', '/national-clubs', '/national-clubs/[club]']),
  // The rankings' list is one client module (DESIGN §78); the map's code comes after the page has painted (./late-js.ts).
  ...standingsSized(HAS_CLUB_RANKINGS, ['/rankings']),
  ...standingsSized(HAS_COLLEGE_RANKINGS, ['/college-rankings']),
  // A server page with no client module of its own (DESIGN §40). Where home is the club season, `/` is the same page.
  ...standingsSized(HAS_CLUB_HUB, ['/club-season']),
  // Server pages; the followed teams' page and the team page hold one small client module each (DESIGN §41.8).
  ...standingsSized(HAS_CLUB_LEAGUE, [
    '/club-season/[season]/[key]/[ageGroup]',
    '/club-season/[season]/[key]/[ageGroup]/[round]',
    '/club-season/[season]/day/[date]',
    '/club-season/your-teams',
    '/clubs/[slug]/[season]/[team]',
  ]),
];

function standingsSized(built: boolean, routes: readonly string[]): [string, BaselineName][] {
  return built ? routes.map((route) => [route, 'standings']) : [];
}

function checkNextRoutes(report: BudgetReport): void {
  if (!existsSync(STATS)) {
    report.fail(`${STATS} missing — run ${BUILD_COMMAND} first`);
    return;
  }
  const stats = JSON.parse(readFileSync(STATS, 'utf8')) as Array<{ route: string; firstLoadUncompressedJsBytes: number }>;
  for (const [route, base] of ROUTES) {
    const row = stats.find((r) => r.route === route);
    if (row) report.check(`first-load JS ${route}`, row.firstLoadUncompressedJsBytes, baseline[base].firstLoadJs + ALLOWANCE, `${base} + ${ALLOWANCE / KB} KB`);
    else report.fail(`${STATS} has no row for ${route}`);
  }
}

function checkVinextRoutes(report: BudgetReport): void {
  const assets = clientAssetsDir();
  if (!assets) {
    report.fail(`no vinext client output (dist/client or .cloudflare/output/v0/workers/default/assets) — run ${BUILD_COMMAND} first`);
    return;
  }
  const meter = firstLoadMeter(assets);
  // Which route made each page (lib/vinext-first-load.ts routePages).
  const prerendered = existsSync(VINEXT_PRERENDER) ? (JSON.parse(readFileSync(VINEXT_PRERENDER, 'utf8')) as { routes: PrerenderedRoute[] }).routes : [];
  for (const [route, base] of ROUTES) {
    const pages = routePages(route, prerendered).filter((page) => existsSync(path.join(PAGES_DIR, page)));
    if (pages.length === 0) {
      report.fail(`no prerendered page of ${route} in ${PAGES_DIR} — run ${BUILD_COMMAND} first`);
      continue;
    }
    const largest = pages
      .map((page) => ({ page, bytes: meter.bytes(readFileSync(path.join(PAGES_DIR, page), 'utf8')) }))
      .reduce((m, x) => (x.bytes > m.bytes ? x : m));
    report.check(
      `first-load JS ${route}`,
      largest.bytes,
      baseline[base].firstLoadJs + VINEXT_RUNTIME + ALLOWANCE,
      `${base} + vinext runtime + ${ALLOWANCE / KB} KB${pages.length > 1 ? `: ${largest.page}` : ''}`,
    );
  }
  if (meter.missing.size) report.fail(`pages load scripts that are not in ${assets}: ${[...meter.missing].slice(0, 5).join(', ')}`);
}

export function checkFirstLoadJs(report: BudgetReport): void {
  if (VINEXT) checkVinextRoutes(report);
  else checkNextRoutes(report);
}
