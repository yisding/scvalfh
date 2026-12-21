/**
 * The read API for data/field-hockey/ranking-results/ (DESIGN §50, §58): finished editions captured as inputs to the
 * national club rating by `pnpm fetch-past-results --set ranking` (scripts/lib/ranking-results-editions.ts and the
 * lists beside it) and scripts/fetch-nitq-sheets.ts. The same file shape as data/field-hockey/past-results/
 * (lib/past-results/schema.ts), so one reader of TourneyMachine serves both.
 *
 * Since DESIGN §58 the site prints them too: each is an edition of the tournaments family (lib/tournaments/archive.ts),
 * with a hub page and its divisions' pages under /tournaments/<series>/<edition>. The rule is past-results.ts' own:
 *
 *   - READ AT BUILD TIME, NEVER IMPORTED. The files are read with node:fs from the project folder on the first call,
 *     during the build's prerender (or by a script or test, from the root it passes), and the Worker carries none of
 *     them: on the Worker `getRankingEditions()` is [], and every page that shows one is prerendered with
 *     `dynamicParams = false`. tests/ranking-results-file.test.ts fails on a module that imports a file of the folder.
 *   - Call `getRankingEditions()` inside a render, `generateStaticParams`, `generateMetadata` or the sitemap, never at
 *     a module's top level.
 *   - Field hockey's alone: the test is the literal `process.env.SCVAL_SPORT`, which the bundler folds.
 *
 * Each file is validated against the schema and must be named for its id. A ranking file ties no team to a club
 * (tests/ranking-results-file.test.ts), so it needs none of the archive's joins.
 *
 * No lib/data or lib/sources import (tests/data-boundary.test.ts, tests/build-only-boundary.test.ts).
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { onWorker } from '../on-worker';
import { PastEditionSchema, type PastEdition } from './schema';

/** The folder, relative to the project root. */
export const RANKING_RESULTS_DIR = 'data/field-hockey/ranking-results';

/**
 * Every edition in the folder under `root` (a script's or test's repository root; the build's project folder), oldest
 * first. Throws on a file that fails the schema or is not named for its id; [] when the folder is not there.
 */
export function readRankingEditions(root: string): PastEdition[] {
  const dir = path.join(root, RANKING_RESULTS_DIR);
  if (!existsSync(dir)) return [];
  const editions = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const e = PastEditionSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
      if (`${e.id}.json` !== f) throw new Error(`ranking-results: ${f} holds edition ${e.id}`);
      return e;
    });
  return editions.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

let cached: readonly PastEdition[] | null = null;

/** Every ranking edition, oldest first: read on the first call (the header), [] in another sport's build and on the Worker. */
export function getRankingEditions(): readonly PastEdition[] {
  if ((process.env.SCVAL_SPORT || 'field-hockey') !== 'field-hockey') return [];
  if (onWorker()) return [];
  cached ??= readRankingEditions(process.cwd());
  return cached;
}
