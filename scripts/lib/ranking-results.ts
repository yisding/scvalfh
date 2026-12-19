/**
 * The read API for data/field-hockey/ranking-results/ (DESIGN §50): finished editions kept only as inputs to a national
 * club rating, captured by `pnpm fetch-past-results --set ranking` from scripts/lib/ranking-results-editions.ts. The
 * same file shape as the /club-results archive (lib/past-results/schema.ts), so one reader of TourneyMachine serves
 * both, but a separate folder the site never reads: lib/past-results/past-results.ts reads only its own folder, and no
 * module of the site imports this one (tests/ranking-results-file.test.ts).
 *
 * For scripts and tests (node:fs). Each file is validated against the schema and must be named for its id.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { PastEditionSchema, type PastEdition } from '../../lib/past-results/schema';

/** The folder, relative to the project root. */
export const RANKING_RESULTS_DIR = 'data/field-hockey/ranking-results';

/** Every edition in the folder, oldest first. Throws on a file that fails the schema or is not named for its id. */
export function readRankingEditions(root: string = path.resolve(import.meta.dirname, '..', '..')): PastEdition[] {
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
