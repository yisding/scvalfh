/**
 * Copy honesty over the BUILT HTML (DESIGN §15.8): what a reader can actually be served.
 *
 *   pnpm build && pnpm assert:copy
 *   pnpm build:cloudflare && pnpm assert:copy --vinext
 *
 * Every page of the `next build`, or with `--vinext` of the vinext prerender (lib/built-pages.ts), is held to
 * lib/copy/check-every-page.ts; then each league's pages, the archive page and the leaderboards to a check of their own
 * beside it. The rules themselves are pure and tested apart (tests/scripts/copy-rules.test.ts). League, division and
 * team ids come from the league configs and the snapshot, never from the build.
 *
 * Not read here: the San Diego Section's drawn brackets, which tests/site/shared/brackets/sds-bracket.test.ts holds to
 * the same rules.
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { HAS_RECRUITING } from '../../src/catalog/sports/features';
import { BUILD_COMMAND, PAGES_DIR } from './lib/built-pages';
import { PRIVATE_RECORDS, checkEveryPage } from './lib/copy/check-every-page';
import { checkHistoryPage } from './lib/copy/check-history-page';
import { checkLeadersPage } from './lib/copy/check-leaders-page';
import { checkLeaguePages, checkOldAnchors } from './lib/copy/check-league-pages';
import { CopyReport } from './lib/copy/report';

if (!existsSync(PAGES_DIR)) {
  console.error(`assert-copy: ${PAGES_DIR} does not exist; run ${BUILD_COMMAND} first`);
  process.exit(1);
}

const files = (readdirSync(PAGES_DIR, { recursive: true }) as string[])
  .map((f) => f.split(path.sep).join('/'))
  .filter((f) => f.endsWith('.html'))
  // A recruiting route is a 404 in a build without them (src/catalog/sports/features.ts HAS_RECRUITING): nothing to
  // check.
  .filter((f) => HAS_RECRUITING || !/^(clubs|commits|recruiting)(\.html$|\/)/.test(f));

const report = new CopyReport();
checkEveryPage(report, files);
const leaguePages = checkLeaguePages(report);
checkHistoryPage(report);
checkLeadersPage(report);
checkOldAnchors(report);

console.log(
  `assert-copy: ${files.length} HTML files scanned (the EAL claims over the visible and attribute text of each); ${leaguePages}; ` +
    `the quotes and bases of ${PRIVATE_RECORDS.affiliations} club affiliations and ${PRIVATE_RECORDS.commitments} ` +
    `college commitments looked for on every page`,
);
if (report.problems.length) {
  for (const p of report.problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log('assert-copy: ok');
