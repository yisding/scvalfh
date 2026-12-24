/**
 * data/volleyball/club-player-index.json: what a club team's season page shows of a club person (src/ingest/player-registry/club-people.ts,
 * a player of a club's league roster on no school's list of this site), found by her roster row. Written by `pnpm
 * build-players` from the registry it has just built (src/ingest/player-registry/club-player-index-build.ts), never by hand.
 *
 * Per person with something to show: her high school as her own pages give it (data/volleyball/club-people.json) — a
 * school this site covers names its registry team, so the page links it; any other is its name, city and state — the
 * college her own page says she has committed to, her class as her pages give it, and her own recruiting pages (data/player-accounts.json), each a
 * platform and an address. `rows` finds her: a league roster's address, then her name's `nameKey` on it. A person with
 * nothing to show is not in the file, and her row shows her number and name alone, as before.
 *
 * READ AT BUILD TIME, NEVER IMPORTED, as the league rosters are (src/store/clubs/league-rosters.ts): every page that shows
 * it is prerendered, and no byte of it is in the Worker. `clubPlayerIndex()` is empty in every build but volleyball's
 * and on the Worker. Pure apart from the read.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { validateData } from '../../core/schema-primitives';
import type { ClubPlayerIndex } from '../../domain/clubs/club-player-index';
import {
  CLUB_PLAYER_INDEX_PATH,
  ClubPlayerIndexFileSchema,
  indexClubPlayers,
} from '../../domain/clubs/club-player-index';
import { onWorker } from '../../core/on-worker';

const NO_INDEX: ClubPlayerIndex = { of: () => null };

/** Read and index the file under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readClubPlayerIndex(root: string): ClubPlayerIndex {
  let raw: string;
  try {
    raw = readFileSync(path.join(root, CLUB_PLAYER_INDEX_PATH), 'utf8');
  } catch (err) {
    throw new Error(
      `src/domain/clubs/club-player-index.ts: cannot read ${CLUB_PLAYER_INDEX_PATH} (${(err as Error).message}). The file is read at build time only, from the project folder: a page must not be rendered on a request (src/store/club-season/ncva.ts).`,
    );
  }
  return indexClubPlayers(validateData(CLUB_PLAYER_INDEX_PATH, ClubPlayerIndexFileSchema, JSON.parse(raw) as unknown));
}

let cached: ClubPlayerIndex | null = null;

/**
 * The build's club people: the written index in the volleyball build, nothing in any other and on the Worker. The
 * literal `process.env.SCVAL_SPORT` is replaced by both build configs, so another sport's build folds the read away,
 * as src/store/clubs/league-rosters.ts's is.
 */
export function clubPlayerIndex(): ClubPlayerIndex {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    if (onWorker()) return NO_INDEX;
    cached ??= readClubPlayerIndex(process.cwd());
    return cached;
  }
  return NO_INDEX;
}
