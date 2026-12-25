/**
 * The budgets of the Worker `pnpm build:cloudflare` leaves in .cloudflare/output: its gzip size, and what it loads
 * before it can answer. Cloudflare's own limit is 64 MiB uncompressed with no compressed limit, so the first line is
 * this site's own guard on what a build ships. Measurements: docs/operations/budgets.md, "The Worker"; what is in it:
 * docs/deployment.md, "What the Worker ships" and "Start-up".
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { SPORT_ID, bySport } from '../../../../src/catalog/sports/current';
import { largestStartupModules, startupModules } from '../worker-startup';
import { baseline } from './baseline';
import { KB, fmt, gz, type BudgetReport } from './report';

const WORKER_BUNDLE = '.cloudflare/output/v0/workers/default/bundle';

/**
 * KB over the baseline, each sport's own: the measured bytes plus about 10 %, rounded up to 100 KB. The VAL's is under
 * the baseline, which predates the stub for next/og (scripts/bundler/worker-prerender-only.ts) and the folding that
 * leaves the other sports' configs out (scripts/bundler/fold-by-sport.ts).
 */
const ALLOWANCE = bySport({ 'field-hockey': 1000, soccer: 1100, basketball: 1500, volleyball: 1600, 'val-soccer': -300 });

/**
 * Every sport's. Cloudflare refuses an upload that takes over a second of CPU to start, and 9.6 MB, most of it the
 * season's data, took over half of that. A module that brings the data back in goes behind an `import()`, as
 * app/layout.tsx does.
 */
const STARTUP_MAX_BYTES = 1600 * KB;

function checkSize(report: BudgetReport): void {
  let total = 0;
  let count = 0;
  for (const rel of readdirSync(WORKER_BUNDLE, { recursive: true }) as string[]) {
    const file = path.join(WORKER_BUNDLE, rel);
    if (!statSync(file).isFile() || rel.split(path.sep).join('/') === '.vite/manifest.json') continue;
    total += gz(readFileSync(file));
    count += 1;
  }
  if (baseline.workerGzip == null) {
    report.note(`info Worker gzip ${fmt(total)} over ${count} files (no baseline: reported only)`);
    return;
  }
  const sign = ALLOWANCE < 0 ? '-' : '+';
  report.check(`Worker gzip (${count} files)`, total, baseline.workerGzip + ALLOWANCE * KB, `baseline ${sign} ${Math.abs(ALLOWANCE)} KB, ${SPORT_ID}`);
}

function checkStartup(report: BudgetReport): void {
  const modules = startupModules(WORKER_BUNDLE);
  const bytes = modules.reduce((sum, m) => sum + m.bytes, 0);
  report.check(`Worker start-up JS (${modules.length} modules)`, bytes, STARTUP_MAX_BYTES, 'loaded before the first request');
  if (bytes > STARTUP_MAX_BYTES) {
    report.fail(`the largest modules the Worker loads at start, and what imports each:\n     ${largestStartupModules(modules).join('\n     ')}`);
  }
}

/** `required` when the Worker is what the run is for; otherwise a tree that has not built one says so. */
export function checkWorker(report: BudgetReport, required: boolean): void {
  if (existsSync(WORKER_BUNDLE)) {
    checkSize(report);
    checkStartup(report);
  } else if (required) {
    report.fail(`${WORKER_BUNDLE} missing — run \`pnpm build:cloudflare\` first`);
  } else {
    report.note(`skip Worker gzip: ${WORKER_BUNDLE} not built (checked after \`pnpm build:cloudflare\`)`);
  }
}
