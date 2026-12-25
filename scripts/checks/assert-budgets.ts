/**
 * The weight budgets (DESIGN §15.10) over a finished build: each page's HTML gzip, each route's first-load JS, the
 * snapshot and the Worker, against the baselines of tests/golden/page-weights-main.json.
 *
 *   pnpm build && pnpm assert:budgets                       # the `next build`, and the Worker when one is built
 *   pnpm build:cloudflare && pnpm assert:budgets --vinext   # the Worker's prerender, and the Worker
 *   pnpm build:cloudflare && pnpm exec tsx scripts/checks/assert-budgets.ts --worker-only
 *
 * `--vinext` is how CI checks the sports that ship only as Workers. Each line and its number are in lib/budgets/, one
 * file a subject; how a line is set, and every measurement behind one: docs/operations/budgets.md.
 */
import { checkClubSeasonPages } from './lib/budgets/club-pages';
import { checkFirstLoadJs } from './lib/budgets/first-load-js';
import { checkLateJs } from './lib/budgets/late-js';
import { BudgetReport } from './lib/budgets/report';
import { checkSeasonPages } from './lib/budgets/season-pages';
import { checkTournamentPages } from './lib/budgets/tournament-pages';
import { checkWorker } from './lib/budgets/worker';

const workerOnly = process.argv.includes('--worker-only');
const report = new BudgetReport();
if (!workerOnly) {
  checkSeasonPages(report);
  checkTournamentPages(report);
  checkClubSeasonPages(report);
  checkFirstLoadJs(report);
  checkLateJs(report);
}
checkWorker(report, workerOnly);
if (!report.print()) process.exit(1);
