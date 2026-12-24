/** The budgets of the pages every sport's build has, and of the snapshot they are built from. */
import { statSync } from 'node:fs';
import path from 'node:path';

import { LEAGUE_IDS } from '../../../../src/catalog/leagues/leagues';
import { DATA_DIR, bySport } from '../../../../src/catalog/sports/current';
import { SNAPSHOT_MAX_BYTES, SNAPSHOT_WARN_BYTES, budgetLabel } from '../../../../src/ingest/pipeline/steps/assemble-step';
import { PAGES_DIR } from '../built-pages';
import { PageWeights, htmlIn } from './page-weight';
import type { BudgetReport } from './report';

// An empty SCVAL_SNAPSHOT means the bundled file, as src/store/season/snapshot.ts load() (the canonical rule) reads it.
const SNAPSHOT = process.env.SCVAL_SNAPSHOT || `${DATA_DIR}/snapshot.json`;

/** Volleyball's ten leagues weigh more on the two overviews than any other sport's (51,849 B and 92,275 B). */
const STANDINGS = bySport({ 'field-hockey': 1.5, soccer: 1.5, basketball: 1.5, volleyball: 1.8, 'val-soccer': 1.5 });
const SCHEDULE = bySport({ 'field-hockey': 0.8, soccer: 0.8, basketball: 0.8, volleyball: 0.9, 'val-soccer': 0.8 });

/** The pipeline refuses to write a snapshot over the same line (assemble-step.ts), so the labels are its own. */
function checkSnapshot(report: BudgetReport): void {
  const bytes = statSync(SNAPSHOT).size;
  report.checkData('data/field-hockey/snapshot.json raw', bytes, SNAPSHOT_MAX_BYTES, budgetLabel(SNAPSHOT_MAX_BYTES));
  if (bytes > SNAPSHOT_WARN_BYTES) {
    console.warn(`WARN data/field-hockey/snapshot.json is ${bytes} bytes (> ${budgetLabel(SNAPSHOT_WARN_BYTES)} warning line)`);
  }
}

export function checkSeasonPages(report: BudgetReport): void {
  checkSnapshot(report);
  const pages = new PageWeights(report);

  // Both regions render in the page (the toggle hides one), so it holds every league's panel and card: 99,016 / 61,010
  // B. Where home is the club season (src/catalog/sports/home.ts) these weigh its hub, and /schedule holds the score
  // view.
  pages.html('/', 'index.html', 4.4, 'index');
  pages.rsc('/', 'index.rsc', 4.4, 'index');

  pages.html('/standings', 'standings.html', STANDINGS, 'standings');
  // The largest is the league with the most divisions: field hockey's North County, 50,431 B.
  for (const id of LEAGUE_IDS) pages.html(`/standings/${id}`, `standings/${id}.html`, 1.8, 'standings');
  // The largest holds the most games: North County's double round robins, 213,698 B.
  for (const id of LEAGUE_IDS) pages.html(`/schedule/${id}`, `schedule/${id}.html`, 2.0, 'schedule');
  pages.html('/schedule', 'schedule.html', SCHEDULE, 'schedule');
  // 99 teams in two region lists, 47,931 B.
  pages.html('/teams', 'teams.html', 5.6, 'teams');
  // Every league's postseason drawn, its brackets and the postseason's games in game rows, 83,957 B. Filling a bracket
  // file (data/field-hockey/ccs-bracket-*.json, sds-brackets-*.json) means measuring this line again.
  pages.html('/playoffs', 'playoffs.html', 5.1, 'playoffs');
  // Every board once a region, 79,350 B. Its places are fixed but the rows sharing one are not: a long tie grows it.
  pages.html('/leaders', 'leaders.html', 2.7, 'standings');
  // With both the Roster and the Player stats section, 49,311 B: room for a busy week, not for a table per player.
  pages.largest('/teams/<slug>', htmlIn('teams').sort(), 6.0, 'teams', `${path.join(PAGES_DIR, 'teams')} has no prerendered team pages`, 'teams');
}
