/**
 * The read API for data/field-hockey/ranking-results/ (DESIGN §50, §58): finished editions captured as inputs to the
 * national club rating by `pnpm fetch-past-results --set ranking` (src/ingest/tournament-captures/ranking-results-editions.ts
 * and the lists beside it) and scripts/by-hand/fetch-nitq-sheets.ts. The same file shape as data/field-hockey/past-results/
 * (src/domain/tournaments/past-results-schema.ts), so one reader of TourneyMachine serves both. The site prints them
 * too: each is an edition of the tournaments family (src/store/tournaments/archive.ts), with a hub page and its
 * divisions' pages under /tournaments/<series>/<edition>.
 *
 * Read at build time and never imported, as past-results.ts' are (src/store/build-file.ts has the rules;
 * tests/data/ranking-results-file.test.ts fails on a module that imports a file of the folder), and field hockey's
 * alone: the test is the literal `process.env.SCVAL_SPORT`, which the bundler folds.
 *
 * Each file is validated against the schema and must be named for its id. A ranking file ties no team to a club
 * (tests/data/ranking-results-file.test.ts), so it needs none of the archive's joins.
 */

import { PastEditionSchema, RANKING_RESULTS_DIR, type PastEdition } from '../../domain/tournaments/past-results-schema';
import { jsonNamesIn, readBuildJson, readOnFirstCall } from '../build-file';

const READER = { module: 'src/store/tournaments/ranking-results.ts', what: 'An edition file is' };

/**
 * Every edition in the folder under `root` (a script's or test's repository root; the build's project folder), oldest
 * first. Throws on a file that fails the schema or is not named for its id; [] when the folder is not there.
 */
export function readRankingEditions(root: string): PastEdition[] {
  const editions = (jsonNamesIn(root, RANKING_RESULTS_DIR) ?? []).map((f) => {
    const e = PastEditionSchema.parse(readBuildJson(READER, root, `${RANKING_RESULTS_DIR}/${f}`));
    if (`${e.id}.json` !== f) throw new Error(`ranking-results: ${f} holds edition ${e.id}`);
    return e;
  });
  return editions.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

const NO_EDITIONS: readonly PastEdition[] = [];
const kept = /* @__PURE__ */ readOnFirstCall<readonly PastEdition[]>(readRankingEditions, NO_EDITIONS);

/** Every ranking edition, oldest first: [] in another sport's build and on the Worker. */
export function getRankingEditions(): readonly PastEdition[] {
  if ((process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey') return kept();
  return NO_EDITIONS;
}
