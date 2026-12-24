/**
 * The read API for data/volleyball/club-player-index.json (src/domain/clubs/club-player-index.ts): what a club team's
 * season page shows of a player of a club's league roster on no school's list of this site. Read at build time and
 * never imported (src/store/build-file.ts has the rules). `clubPlayerIndex()` is empty in every build but volleyball's
 * and on the Worker.
 */

import { validateData } from '../../core/schema-primitives';
import { CLUB_PLAYER_INDEX_PATH, ClubPlayerIndexFileSchema, indexClubPlayers, type ClubPlayerIndex } from '../../domain/clubs/club-player-index';
import { readBuildJson, readOnFirstCall } from '../build-file';

const READER = { module: 'src/store/clubs/club-player-index.ts', what: 'The file is' };

const NO_INDEX: ClubPlayerIndex = { of: () => null };

/** Read and index the file under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readClubPlayerIndex(root: string): ClubPlayerIndex {
  return indexClubPlayers(validateData(CLUB_PLAYER_INDEX_PATH, ClubPlayerIndexFileSchema, readBuildJson(READER, root, CLUB_PLAYER_INDEX_PATH)));
}

const kept = /* @__PURE__ */ readOnFirstCall(readClubPlayerIndex, NO_INDEX);

/** The build's club people: the written index in the volleyball build, nothing in any other and on the Worker. */
export function clubPlayerIndex(): ClubPlayerIndex {
  if (process.env.SCVAL_SPORT === 'volleyball') return kept();
  return NO_INDEX;
}
