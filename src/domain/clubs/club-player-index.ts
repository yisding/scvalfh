/**
 * The contract of data/volleyball/club-player-index.json: what a club team's season page shows of a club person
 * (src/ingest/player-registry/club-people.ts, a player of a club's league roster on no school's list of this site),
 * found by her roster row. Written by `pnpm build-players` from the registry it has just built
 * (src/ingest/player-registry/club-player-index-build.ts), never by hand; read by src/store/clubs/club-player-index.ts.
 *
 * Per person with something to show: her high school as her own pages give it (data/volleyball/club-people.json) — a
 * school this site covers names its registry team, so the page links it; any other is its name, city and state — the
 * college her own page says she has committed to, her class as her pages give it, and her own recruiting pages
 * (data/player-accounts.json), each a platform and an address. `rows` finds her: a league roster's address, then her
 * name's `nameKey` on it. A person with nothing to show is not in the file, and her row shows her number and name
 * alone.
 */

import { z } from 'zod';
import { httpsUrl, playerId, slugId } from '../../core/schema-primitives';
import { nameKey } from '../names/name-compare';

/** data/volleyball/club-player-index.json, from the project folder. */
export const CLUB_PLAYER_INDEX_PATH = 'data/volleyball/club-player-index.json';

const text = z.string().min(1);

/**
 * [name, city, state, team]: the school as her pages name it; `team` is the registry school when this site covers it.
 */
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
      /**
       * The class (graduation year) her own pages give (data/players.json `classOf`); null where they give none or
       * disagree.
       */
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
