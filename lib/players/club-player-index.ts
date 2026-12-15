/**
 * data/volleyball/club-player-index.json: what a club team's season page shows of a club person (lib/players/club-people.ts,
 * a player of a club's league roster on no school's list of this site), found by her roster row. Written by `pnpm
 * build-players` from the registry it has just built (lib/players/club-player-index-build.ts), never by hand.
 *
 * Per person with something to show: her high school as her own pages give it (data/volleyball/club-people.json) — a
 * school this site covers names its registry team, so the page links it; any other is its name, city and state — the
 * college her own page says she has committed to, her class as her pages give it, and her own recruiting pages (data/player-accounts.json), each a
 * platform and an address. `rows` finds her: a league roster's address, then her name's `nameKey` on it. A person with
 * nothing to show is not in the file, and her row shows her number and name alone, as before.
 *
 * READ AT BUILD TIME, NEVER IMPORTED, as the league rosters are (lib/players/league-rosters.ts): every page that shows
 * it is prerendered, and no byte of it is in the Worker. `clubPlayerIndex()` is empty in every build but volleyball's
 * and on the Worker. Pure apart from the read.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import { validateData } from '../data-file';
import { onWorker } from '../ncva/ncva';
import { httpsUrl, playerId, slugId } from '../schema-primitives';
import { nameKey } from './name-compare';

/** data/volleyball/club-player-index.json, from the project folder. */
export const CLUB_PLAYER_INDEX_PATH = 'data/volleyball/club-player-index.json';

const text = z.string().min(1);

/** [name, city, state, team]: the school as her pages name it; `team` is the registry school when this site covers it. */
export const IndexSchoolSchema = z.tuple([text, text.nullable(), z.string().regex(/^[A-Z]{2}$/).nullable(), slugId.nullable()]);

export const ClubPlayerIndexFileSchema = z.strictObject({
  builtBy: text,
  notes: z.array(text),
  /** A league roster's address → a name's `nameKey` on it → the person. */
  rows: z.record(httpsUrl, z.record(text, playerId)),
  people: z.record(
    playerId,
    z.strictObject({
      school: IndexSchoolSchema.nullable(),
      /** The college her own page names, in its words; null for none. */
      commitment: text.nullable(),
      /** The class (graduation year) her own pages give (data/players.json `classOf`); null where they give none or disagree. */
      classOf: z.number().int().min(2020).max(2040).nullable(),
      /** [platform, url], in data/player-accounts.json's order but for a primary page, first of its platform. */
      accounts: z.array(z.tuple([text, httpsUrl])),
    }),
  ),
});
export type ClubPlayerIndexFile = z.infer<typeof ClubPlayerIndexFileSchema>;

/** What a page shows of a club person. */
export interface ClubPersonView {
  playerId: string;
  school: { name: string; city: string | null; state: string | null; team: string | null } | null;
  commitment: string | null;
  classOf: number | null;
  accounts: { platform: string; url: string }[];
}

export interface ClubPlayerIndex {
  /** The person a league roster lists under `name`, where something of hers is shown; null for any other. */
  of(rosterUrl: string, name: string): ClubPersonView | null;
}

const NO_INDEX: ClubPlayerIndex = { of: () => null };

export function indexClubPlayers(file: ClubPlayerIndexFile): ClubPlayerIndex {
  return {
    of(rosterUrl, name) {
      const id = file.rows[rosterUrl]?.[nameKey(name)];
      const p = id === undefined ? undefined : file.people[id];
      if (id === undefined || p === undefined) return null;
      return {
        playerId: id,
        school: p.school === null ? null : { name: p.school[0], city: p.school[1], state: p.school[2], team: p.school[3] },
        commitment: p.commitment,
        classOf: p.classOf,
        accounts: p.accounts.map(([platform, url]) => ({ platform, url })),
      };
    },
  };
}

/** Read and index the file under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readClubPlayerIndex(root: string): ClubPlayerIndex {
  let raw: string;
  try {
    raw = readFileSync(path.join(root, CLUB_PLAYER_INDEX_PATH), 'utf8');
  } catch (err) {
    throw new Error(
      `lib/players/club-player-index.ts: cannot read ${CLUB_PLAYER_INDEX_PATH} (${(err as Error).message}). The file is read at build time only, from the project folder: a page must not be rendered on a request (lib/ncva/ncva.ts).`,
    );
  }
  return indexClubPlayers(validateData(CLUB_PLAYER_INDEX_PATH, ClubPlayerIndexFileSchema, JSON.parse(raw) as unknown));
}

let cached: ClubPlayerIndex | null = null;

/**
 * The build's club people: the written index in the volleyball build, nothing in any other and on the Worker. The
 * literal `process.env.SCVAL_SPORT` is replaced by both build configs, so another sport's build folds the read away,
 * as lib/players/league-rosters.ts's is.
 */
export function clubPlayerIndex(): ClubPlayerIndex {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    if (onWorker()) return NO_INDEX;
    cached ??= readClubPlayerIndex(process.cwd());
    return cached;
  }
  return NO_INDEX;
}
