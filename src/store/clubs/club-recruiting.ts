/**
 * The read API for data/volleyball/club-recruiting.json (src/domain/clubs/club-recruiting.ts), read at build time and
 * never imported (src/store/build-file.ts has the rules). `clubRecruiting()` is empty in every build but volleyball's
 * and on the Worker.
 */

import { validateData } from '../../core/schema-primitives';
import { ClubRecruitingFileSchema, NO_RECRUITING, indexClubRecruiting, type ClubRecruiting } from '../../domain/clubs/club-recruiting';
import { readBuildJson, readOnFirstCall } from '../build-file';

/** data/volleyball/club-recruiting.json, from the project folder. */
export const CLUB_RECRUITING_PATH = 'data/volleyball/club-recruiting.json';

const READER = { module: 'src/store/clubs/club-recruiting.ts', what: 'The file is' };

/** Read and index the file under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readClubRecruiting(root: string): ClubRecruiting {
  return indexClubRecruiting(validateData(CLUB_RECRUITING_PATH, ClubRecruitingFileSchema, readBuildJson(READER, root, CLUB_RECRUITING_PATH)));
}

const kept = /* @__PURE__ */ readOnFirstCall(readClubRecruiting, NO_RECRUITING);

/** The build's club recruiting pages: the kept file in the volleyball build, nothing in any other and on the Worker. */
export function clubRecruiting(): ClubRecruiting {
  if (process.env.SCVAL_SPORT === 'volleyball') return kept();
  return NO_RECRUITING;
}
