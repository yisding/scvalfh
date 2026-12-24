/**
 * The Zod contract for data/volleyball/club-people.json: what is known of a club person (src/ingest/player-registry/club-people.ts,
 * a player of a club's league roster on no school's list of this site) beyond her roster rows, filed under her
 * registry id as a school player's club ties and commitment are (owner decision, 2026-12-14: "For club players in
 * volleyball without a high school link see if you can find evidence of a high school link through recruiting
 * pages ... If you find links to schools outside of our covered high schools display them also").
 *
 * Per person:
 *   school      the high school her own pages say she attends, as they name it, with its city and state where a page
 *               gives them, and `team`, the registry school (src/catalog/teams/teams.ts, the volleyball build's) when it is one this
 *               site covers. A covered school's player who is on its varsity roster or JV list is no club person: her
 *               club tie is filed in data/volleyball/clubs.json instead, and her row shows the club. So a `team` here is
 *               a school she attends whose lists this season do not name her (a freshman team, a school she has just
 *               joined), or one she has just graduated from (a senior of last season whose roster this site does not
 *               keep). null when her pages name no high school (a middle school is none).
 *   commitment  the college her own page says she has committed to, in its words, and the page; null for none.
 *   alsoOn      league-roster rows of another club that are hers too: a page of hers names both clubs.
 *   sources     the pages the school (and the commitment) rest on, each with what it states, as a club tie's sources
 *               are kept (src/domain/clubs/clubs-schema.ts). Never rendered. Her recruiting pages, her club's own pages or
 *               another public page that names her school (`club-site`, `other`), or her career page on her
 *               school's MaxPreps roster (`maxpreps`): a senior who has graduated is on no list of this season, and the
 *               roster she was on says her school and her class (owner decision, 2026-12-14: Lowell's Isabel Qiu, a
 *               2026 senior on SF Tremors' 2025-26 17s). A MaxPreps page's class is a class year of hers as her
 *               recruiting pages' are (src/ingest/player-registry/registry-file.ts `readClubPeople`); it is no account of hers unless
 *               it is claimed (data/player-accounts.json).
 *   confidence  high: a page that names her club or her club team names the school; medium: the school rests on a
 *               page of her name and her roster's class that names no club, in the club's area (README, "Club players'
 *               high schools").
 *
 * Research, written by hand (or by a script run by hand and then checked) and never by a data job. `pnpm
 * build-players` keeps it keyed as it keeps every file filed by person: an id the registry retires becomes the one
 * that stayed, and `name` the person's official name. That every id is a club person's, and `team` a school of the
 * volleyball build, is tests/ingest/player-registry/club-people.test.ts's to check: the registry is never bundled.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, playerId, slugId } from '../../core/schema-primitives';

const text = z.string().trim().min(1);

/**
 * Where a fact about a club person was read: her own recruiting page on one of these, her MaxPreps career page, her
 * club's own site (`club-site`: a team, alumni or commitments page that names her and her school) or another public
 * page that names her and her school (`other`: a league's all-league or all-city list, a news story). Whatever page
 * makes the case (owner decision, 2026-12-14: "use whatever sources make sense. Don't restrict us artificially").
 */
export const CLUB_PLAYER_SOURCE_KINDS = ['sportsrecruits', 'hudl', 'prepdig', 'maxpreps', 'club-site', 'other'] as const;

/** A MaxPreps career page: a school's roster names the player there, with her class. */
const MAXPREPS_CAREER_PAGE = /^https:\/\/www\.maxpreps\.com\/[a-z]{2}\/[^?#]+\/athletes\/[^/?#]+\/\?careerid=[a-z0-9]+$/;

export const ClubPlayerSourceSchema = z.strictObject({
  url: httpsUrl,
  kind: z.enum(CLUB_PLAYER_SOURCE_KINDS),
  /** The page's own words for what it is cited for, 1-300 characters. Kept for maintainers, never rendered. */
  quote: text.max(300),
  /** The school the page names, as it names it; null when it names none. */
  statedSchool: text.nullable(),
  /** The class the page gives; null when it gives none. */
  statedClassYear: z.number().int().min(2020).max(2040).nullable(),
  /** The club the page names, as it names it; null when it names none. */
  statedClub: text.nullable(),
}).refine((s) => s.kind !== 'maxpreps' || MAXPREPS_CAREER_PAGE.test(s.url), { message: 'a maxpreps source is a MaxPreps career page', path: ['url'] });
export type ClubPlayerSource = z.infer<typeof ClubPlayerSourceSchema>;

export const ClubPlayerSchoolSchema = z.strictObject({
  /** As her page names it ("Redwood High School"). */
  name: text,
  city: text.nullable(),
  /** The two-letter state, where a page gives one. */
  state: z.string().regex(/^[A-Z]{2}$/).nullable(),
  /** The registry school (src/catalog/teams/teams.ts, the volleyball build's) when this site covers it; null for any other school. */
  team: slugId.nullable(),
});
export type ClubPlayerSchool = z.infer<typeof ClubPlayerSchoolSchema>;

/** A school a page names that is no high school: a middle school, a junior high, an elementary or K-8 school. */
export const MIDDLE_SCHOOL = /\b(middle|junior high|intermediate|elementary|k-8)\b|\bM\.?S\.?$/i;

/** What a page puts where a school goes when it names none: "TBD", "N/A", "Unknown", "None". */
export const NO_SCHOOL = /^\s*(tbd|tba|n\/?a|unknown|none|undecided|-+)\s*$/i;

export const ClubPlayerRecordSchema = z
  .strictObject({
    playerId,
    /** The person's official name in the registry, for whoever reads the file: build-players keeps it so. */
    name: text,
    school: ClubPlayerSchoolSchema.nullable(),
    commitment: z.strictObject({ college: text, url: httpsUrl }).nullable(),
    alsoOn: z.array(z.strictObject({ url: httpsUrl, name: text })).optional(),
    confidence: z.enum(['high', 'medium']),
    sources: z.array(ClubPlayerSourceSchema).min(1),
    /** What the record rests on, for maintainers. Never rendered. */
    basis: text,
  })
  .refine((r) => r.school !== null || r.commitment !== null || (r.alsoOn?.length ?? 0) > 0, { message: 'a record says something: a school, a commitment or a row', path: ['school'] })
  .refine((r) => r.school === null || !MIDDLE_SCHOOL.test(r.school.name), { message: 'a middle school is no high school', path: ['school', 'name'] })
  .refine((r) => r.school === null || !NO_SCHOOL.test(r.school.name), { message: 'a placeholder ("TBD") names no school', path: ['school', 'name'] })
  .refine((r) => r.school === null || r.sources.some((s) => s.statedSchool !== null), { message: 'a school is one a source names', path: ['school'] })
  .refine((r) => r.commitment === null || r.sources.some((s) => s.url === r.commitment!.url), { message: 'a commitment\'s page is one of the sources', path: ['commitment'] });
export type ClubPlayerRecord = z.infer<typeof ClubPlayerRecordSchema>;

export const ClubPeopleFileSchema = z
  .strictObject({
    builtBy: text,
    capturedAt: calendarDateKey,
    notes: z.array(text),
    players: z.array(ClubPlayerRecordSchema),
    /**
     * Records `pnpm build-players` set aside rather than drop, for a person to move by hand and then delete: one whose
     * person a school player's club tie has since taken (her rows are his: its commitment belongs in
     * data/commitments.json, its sources with the tie in clubs.json), or one of two records that became one person's
     * and disagree on her school or commitment. Never read by the pages, and never a reason to fail a build: a refresh
     * commits the file with them (scripts/refresh/refresh-player-registry.sh, the owner's 2026-12-01 rule that refreshes are
     * never blocked). Ordered by player id; a person may have more than one.
     */
    toMove: z.array(ClubPlayerRecordSchema).optional(),
  })
  .superRefine((f, ctx) => {
    f.players.forEach((p, i) => {
      if (i > 0 && f.players[i - 1].playerId >= p.playerId) {
        ctx.addIssue({ code: 'custom', path: ['players', i, 'playerId'], message: `${p.playerId} is out of order or listed twice` });
      }
    });
  });
export type ClubPeopleFile = z.infer<typeof ClubPeopleFileSchema>;

/** data/volleyball/club-people.json, from the project folder. */
export const CLUB_PEOPLE_FILE = 'data/volleyball/club-people.json';
