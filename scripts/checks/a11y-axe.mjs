/**
 * DESIGN §10.9(a): axe-core over one page of every route family, in both themes and at both widths, against
 * the real production build. Exits 1 on a serious or critical violation, an undersized standalone target or a failed
 * probe.
 *
 *   pnpm exec playwright install chromium          # once
 *   scripts/checks/site.sh serve workers           # a server of a finished build
 *   scripts/checks/site.sh axe workers             # this script, pointed at it (SCVAL_BASE_URL)
 *
 * axe-core stays on the 4.13 line for now (docs/known-limitations.md).
 * .env.example lists the variables that shorten or point the run. Another sport's build (SCVAL_SPORT, as the build was
 * made) skips the pin, region and SoCal runs, which are field hockey's.
 *
 * Not covered: §10.9(b) grayscale and (c) forced colors, which a machine cannot judge. Token contrast is held by
 * tests/site/ui/contrast.test.ts, and "never 0-0" by tests/site/shared/games/rendered-never-00.test.ts.
 */
import { FIELD_HOCKEY, HAS_BVAL, SPORT } from './lib/a11y/build.mjs';
import { closeBrowser, startBrowser, totals } from './lib/a11y/checker.mjs';
import { probeLeagueRow, probeRegionSwitch } from './lib/a11y/keyboard.mjs';
import { printFolds, printLayouts } from './lib/a11y/measurements.mjs';
import { pageLoads } from './lib/a11y/page-loads.mjs';
import { SAMPLE, runPool } from './lib/a11y/pool.mjs';
import { probeCollegeRankings, probeRankings } from './lib/a11y/rankings.mjs';
import { LEAGUE_SAMPLES, readRoutes } from './lib/a11y/routes.mjs';

const routes = await readRoutes();
if (!FIELD_HOCKEY) {
  console.log(
    `${SPORT} build: ${routes.fixed.length + routes.dynamic.length} routes (${LEAGUE_SAMPLES.length} NCVA league samples); the pin, region and SoCal runs, ` +
      'the "la jolla" lift and the region probe are field hockey\'s and are skipped',
  );
}
await startBrowser();

const { jobs, contexts } = await pageLoads(routes);
await runPool(jobs);
for (const context of contexts) await context.close();

// One at a time from here: the probes wait on timeouts, and a measurement is best taken on a quiet machine.
if (HAS_BVAL) await probeLeagueRow();
if (FIELD_HOCKEY) await probeRegionSwitch();
// Field hockey's too, and left out of a run whose routes leave the page out.
if (routes.fixed.includes('/rankings')) await probeRankings();
if (routes.fixed.includes('/college-rankings')) await probeCollegeRankings();
await printFolds();
await printLayouts();

await closeBrowser();
console.log(
  `axe: ${totals.checked} page loads checked${SAMPLE ? ' (sampled: SCVAL_A11Y_SAMPLE=1)' : ''}, ${totals.serious} serious/critical violation(s) ` +
    'including undersized standalone targets and failed probes',
);
process.exit(totals.serious === 0 ? 0 : 1);
