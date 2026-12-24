/**
 * The read API for the kept copy of the NCVA league's rosters (src/domain/clubs/league-rosters.ts). The copy is 1.8 MB
 * and every page that shows it is prerendered, so it is read at build time and never imported (src/store/build-file.ts
 * has the rules). `leagueRosters()` is empty in every build but volleyball's and on the Worker.
 */

import { validateData } from '../../core/schema-primitives';
import { LeagueRostersCopySchema, NO_ROSTERS, indexLeagueRosters, type LeagueRosters } from '../../domain/clubs/league-rosters';
import { readBuildJson, readOnFirstCall } from '../build-file';

/** data/volleyball/club-rosters.json, from the project folder. */
export const LEAGUE_ROSTERS_PATH = 'data/volleyball/club-rosters.json';

const READER = { module: 'src/store/clubs/league-rosters.ts', what: 'The league rosters are' };

/** Read and index the copy under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readLeagueRosters(root: string): LeagueRosters {
  return indexLeagueRosters(validateData(LEAGUE_ROSTERS_PATH, LeagueRostersCopySchema, readBuildJson(READER, root, LEAGUE_ROSTERS_PATH)));
}

const kept = /* @__PURE__ */ readOnFirstCall(readLeagueRosters, NO_ROSTERS);

/** The build's league rosters: the kept copy in the volleyball build, nothing in any other and on the Worker. */
export function leagueRosters(): LeagueRosters {
  if (process.env.SCVAL_SPORT === 'volleyball') return kept();
  return NO_ROSTERS;
}
