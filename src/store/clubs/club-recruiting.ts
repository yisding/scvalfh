/**
 * The recruiting pages and college commitments a club team's season page shows for a player of NO tracked roster
 * (DESIGN §43.6; owner decision, 2026-12-13: "What I do want to see is any recruiting pages, even for the players who
 * aren't linked to our schools", and "I want to see recruiting pages and commits"): data/volleyball/club-recruiting.json,
 * a kept copy of what the clubs' own public player lists on SportsRecruits give, as the pages read it.
 *
 * A tracked player's pages and commitment are not here: they are her school row's (data/player-accounts.json,
 * data/commitments.json), found by a person, and the team page shows them as her school's roster does.
 *
 * WHAT THE FILE HOLDS. Per club with a record in data/volleyball/clubs.json and a public player list on SportsRecruits
 * (`lists`): the list's address and when it was read. Per player of such a list whose name is on one of the club's NCVA
 * league rosters (`players`): her name and class year as the list gives them, her own public profile's address, and
 * the college her own profile says she has committed to, when it says one. Nothing else of a list or a profile is
 * kept: no photo, position, height, school, town or contact.
 *
 * THE RULE (`recruitingOf`). A roster line takes a list player's page when all of these hold:
 *   1. the list is her club's (the team's club record; one list a club);
 *   2. the list names her exactly as the roster does (`nameKey`: case, accents and punctuation aside);
 *   3. the list has no other player of that name, whatever her class;
 *   4. her class year is one the team's age group admits (`classesOfTeam`): no older than its oldest age allows, and
 *      at most `PLAYING_UP` classes younger than its youngest (a player may play up, never down).
 * The file itself is held to more by tests/store/clubs/club-recruiting.test.ts: a kept name is on one team of the club a season,
 * so a page cannot land on two girls of one name.
 *
 * READ AT BUILD TIME, NEVER IMPORTED, as the league rosters are (src/store/clubs/league-rosters.ts): every page that shows
 * it is prerendered, and no byte of it is in the Worker. `clubRecruiting()` is empty in every build but volleyball's
 * and on the Worker. Pure apart from the read.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import { onWorker } from '../../core/on-worker';
import { slugId, validateData } from '../../core/schema-primitives';
import { nameKey } from '../../domain/names/name-compare';

/** data/volleyball/club-recruiting.json, from the project folder. */
export const CLUB_RECRUITING_PATH = 'data/volleyball/club-recruiting.json';

/** How many classes younger than her team's youngest a player may be and still be taken for the list's player. */
export const PLAYING_UP = 2;

const text = z.string().trim().min(1);
const LIST_URL = /^https:\/\/my\.sportsrecruits\.com\/organization\/[A-Za-z0-9_-]+\/embed\/\?type=players&teamid=all$/;
const PROFILE_URL = /^https:\/\/my\.sportsrecruits\.com\/athlete\/[a-z0-9_]+$/;

export const ClubRecruitingFileSchema = z
  .strictObject({
    builtBy: text,
    /** When the lists were read. */
    fetchedAt: z.string().datetime(),
    notes: z.array(text),
    lists: z.array(
      z.strictObject({
        /** The club's record in data/volleyball/clubs.json. */
        club: slugId,
        /** The club as SportsRecruits names it ("Academy Volleyball Club (Girls)"). */
        name: text,
        /** Its public player list. */
        url: z.string().regex(LIST_URL, 'expected a SportsRecruits club player list'),
        /** How many players the list named when read. */
        listed: z.number().int().min(0),
      }),
    ),
    players: z.array(
      z.strictObject({
        club: slugId,
        /** Her name as the list gives it. */
        name: text,
        /** Her graduating class as the list gives it. */
        classYear: z.number().int().min(2024).max(2036),
        /** Her own public profile. */
        url: z.string().regex(PROFILE_URL, 'expected a SportsRecruits athlete page'),
        /** The college her own profile says she has committed to, in its words; absent for none. */
        commitment: text.optional(),
      }),
    ),
  })
  .superRefine((file, ctx) => {
    const lists = new Set<string>();
    file.lists.forEach((l, i) => {
      if (lists.has(l.club)) ctx.addIssue({ code: 'custom', path: ['lists', i, 'club'], message: 'one list a club' });
      lists.add(l.club);
    });
    const urls = new Set<string>();
    file.players.forEach((p, i) => {
      if (!lists.has(p.club)) ctx.addIssue({ code: 'custom', path: ['players', i, 'club'], message: 'a player of a club with no list' });
      if (nameKey(p.name) === '') ctx.addIssue({ code: 'custom', path: ['players', i, 'name'], message: 'a name with no letter' });
      const k = `${p.club}\n${p.url}`;
      if (urls.has(k)) ctx.addIssue({ code: 'custom', path: ['players', i, 'url'], message: 'a profile kept twice for one club' });
      urls.add(k);
    });
  });

export type ClubRecruitingFile = z.infer<typeof ClubRecruitingFileSchema>;

/** One kept player of a club's list. */
export interface ClubRecruitingPlayer {
  name: string;
  classYear: number;
  /** Her own SportsRecruits profile. */
  url: string;
  /** The college her profile names, or null. */
  commitment: string | null;
}

export interface ClubRecruiting {
  /** When the lists were read; null with no file. */
  fetchedAt: string | null;
  /** The kept players of a club's list; [] for a club with none. */
  ofClub(clubSlug: string): readonly ClubRecruitingPlayer[];
}

const NO_RECRUITING: ClubRecruiting = { fetchedAt: null, ofClub: () => [] };

export function indexClubRecruiting(file: ClubRecruitingFile): ClubRecruiting {
  const byClub = new Map<string, ClubRecruitingPlayer[]>();
  for (const p of file.players) {
    const row = { name: p.name, classYear: p.classYear, url: p.url, commitment: p.commitment ?? null };
    (byClub.get(p.club) ?? byClub.set(p.club, []).get(p.club)!).push(row);
  }
  return { fetchedAt: file.fetchedAt, ofClub: (clubSlug) => byClub.get(clubSlug) ?? [] };
}

/**
 * The classes a team admits, by the ages of the age groups it is entered in and the year its club season ends
 * ("2026-27" ends in 2027). An age group holds two classes, by USA Volleyball's July 1 age definition and California's
 * September 1 school cutoff (a 16s team of 2026-27: the class of 2029, and the girls of 2028 born in July or August):
 * from the older class of the oldest age, to `PLAYING_UP` classes younger than the youngest age's own. null when the
 * season is not two years or no age is given.
 */
export function classesOfTeam(season: string, ages: readonly number[]): { first: number; last: number } | null {
  const m = /^(\d{4})-\d{2}$/.exec(season);
  if (!m || ages.length === 0) return null;
  const ends = Number(m[1]) + 1;
  return { first: ends + 17 - Math.max(...ages), last: ends + 18 - Math.min(...ages) + PLAYING_UP };
}

/**
 * The list player behind each roster name (the header's rule), by the name's `nameKey`: for the names of one team's
 * roster, in one club, over the classes the team admits. A name the list gives twice, or under a class the team does
 * not admit, has no entry. Pure.
 */
export function recruitingOf(
  recruiting: ClubRecruiting,
  clubSlug: string | null,
  classes: { first: number; last: number } | null,
  names: readonly string[],
): Map<string, ClubRecruitingPlayer> {
  const out = new Map<string, ClubRecruitingPlayer>();
  if (clubSlug === null || classes === null) return out;
  const listed = new Map<string, ClubRecruitingPlayer[]>();
  for (const p of recruiting.ofClub(clubSlug)) {
    const k = nameKey(p.name);
    (listed.get(k) ?? listed.set(k, []).get(k)!).push(p);
  }
  for (const name of names) {
    const k = nameKey(name);
    const hers = k === '' ? undefined : listed.get(k);
    if (hers?.length !== 1) continue;
    if (hers[0].classYear < classes.first || hers[0].classYear > classes.last) continue;
    out.set(k, hers[0]);
  }
  return out;
}

/** Read and index the file under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readClubRecruiting(root: string): ClubRecruiting {
  let raw: string;
  try {
    raw = readFileSync(path.join(root, CLUB_RECRUITING_PATH), 'utf8');
  } catch (err) {
    throw new Error(
      `src/store/clubs/club-recruiting.ts: cannot read ${CLUB_RECRUITING_PATH} (${(err as Error).message}). The file is read at build time only, from the project folder: a page must not be rendered on a request (src/store/club-season/ncva.ts).`,
    );
  }
  return indexClubRecruiting(validateData(CLUB_RECRUITING_PATH, ClubRecruitingFileSchema, JSON.parse(raw) as unknown));
}

let cached: ClubRecruiting | null = null;

/**
 * The build's club recruiting pages: the kept file in the volleyball build, nothing in any other and on the Worker.
 * The literal `process.env.SCVAL_SPORT` is replaced by both build configs, so another sport's build folds the read
 * away, as src/store/clubs/league-rosters.ts's is.
 */
export function clubRecruiting(): ClubRecruiting {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    if (onWorker()) return NO_RECRUITING;
    cached ??= readClubRecruiting(process.cwd());
    return cached;
  }
  return NO_RECRUITING;
}
