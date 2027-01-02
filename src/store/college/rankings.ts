/**
 * The read API for data/field-hockey/college-rankings.json (DESIGN §83): the latest college season's
 * teams in order, as /college-rankings shows them. Its contract is src/domain/college-rating/rankings-schema.ts, and `pnpm
 * build-college-rating` writes it.
 *
 * Read at build time and never imported (src/store/build-file.ts has the rules), so the Worker holds none of it, and
 * field hockey's alone: the test is the literal `process.env.SCVAL_SPORT`, which the bundler folds.
 */

import { CollegeRankingsSchema, type CollegeRankings } from '../../domain/college-rating/rankings-schema';
import { readBuildJson, readOnFirstCall } from '../build-file';

/** The file, from the repository's root. */
export const COLLEGE_RANKINGS_FILE = 'data/field-hockey/college-rankings.json';

const READER = { module: 'src/store/college/rankings.ts', what: 'The college rankings are' };

/** The rankings under `root` (a script's or test's repository root). Throws when they fail their schema. */
export function readCollegeRankings(root: string): CollegeRankings {
  return CollegeRankingsSchema.parse(readBuildJson(READER, root, COLLEGE_RANKINGS_FILE));
}

const kept = /* @__PURE__ */ readOnFirstCall<CollegeRankings | null>(readCollegeRankings, null);

/** The college rankings: null in another sport's build and on the Worker, where the page is served prerendered or not at all. */
export function getCollegeRankings(): CollegeRankings | null {
  if ((process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey') return kept();
  return null;
}
