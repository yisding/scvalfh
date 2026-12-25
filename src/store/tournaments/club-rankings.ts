/**
 * The read API for data/field-hockey/club-rankings.json (DESIGN §78): the latest season's club rankings and where the
 * clubs are, as /rankings shows them. Its contract is src/domain/club-rating/rankings-schema.ts, and `pnpm
 * build-club-rating` writes it.
 *
 * Read at build time and never imported (src/store/build-file.ts has the rules), so the Worker holds none of it, and
 * field hockey's alone: the test is the literal `process.env.SCVAL_SPORT`, which the bundler folds.
 */

import { ClubRankingsSchema, type ClubRankings } from '../../domain/club-rating/rankings-schema';
import { readBuildJson, readOnFirstCall } from '../build-file';

/** The file, from the repository's root. */
export const CLUB_RANKINGS_FILE = 'data/field-hockey/club-rankings.json';

const READER = { module: 'src/store/tournaments/club-rankings.ts', what: 'The club rankings are' };

/** The rankings under `root` (a script's or test's repository root). Throws when they fail their schema. */
export function readClubRankings(root: string): ClubRankings {
  return ClubRankingsSchema.parse(readBuildJson(READER, root, CLUB_RANKINGS_FILE));
}

const kept = /* @__PURE__ */ readOnFirstCall<ClubRankings | null>(readClubRankings, null);

/** The club rankings: null in another sport's build and on the Worker, where /rankings is served prerendered or not at all. */
export function getClubRankings(): ClubRankings | null {
  if ((process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey') return kept();
  return null;
}
