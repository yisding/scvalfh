/**
 * The Zod contract for data/field-hockey/clubs.json — the youth field hockey clubs around the 43 schools swept on
 * 2026-10-03, plus any club a tracked player is tied to, plus three clubs met near the EAL teams'
 * schools on 2026-10-04 (notes[4]), and which players on the tracked varsity rosters a public page
 * ties to one (DATA-SOURCES §1.1j2, DESIGN §17).
 *
 * The file is research, not a script's output: it was begun by hand on its `capturedAt` date (the
 * first sweep), every affiliation checked twice (a checker re-opened each source, then an
 * independent refuter tried to break it); a later sweep added ties and three club records
 * (notes[5]), each tie checked twice, and each club record is dated by its own `checkedOn`; nothing
 * rebuilds it. Its facts are fixed; this contract only says what shape they must have.
 *
 * Separate from src/store/clubs/clubs.ts (the read API, which imports the file) so tests and scripts can parse
 * a file without loading one.
 *
 * A tie is a `membership`: a person (her registry id, data/players.json) and a club. Since 2026-11-26 it names
 * no roster row; data/<sport>/player-index.json finds the person on this season's rows, and src/store/clubs/clubs.ts
 * serves each tie as the row's (a varsity row's, a JV row's, or a listed player's).
 *
 * Invariants:
 *   1. club slugs are unique
 *   2. every membership's `club` names a club in clubs[]
 *   3. (playerId, club) is unique
 *   4. every URL is https and none is on a social-media host (BANNED_HOSTS): a website, a program
 *      or roster page, and every source, save that a tie may cite a YouTube video (isTieSourceVideo)
 *   5. every club and every membership has at least one source
 *   6. a quote is 1-300 characters (it is kept for maintainers and never rendered)
 *   7. `asOf` takes one of five shapes (isAsOf); `sourceDate` is free text ("2025 Fall Season")
 *   8. the join to this season's rows — the person has one, and every class year a source states agrees with
 *      its grade — lives in src/store/clubs/clubs.ts: this file cannot see the rosters; that every id is a registry
 *      player's, and `name` one of hers, is tests/data/clubs-file.test.ts's (the registry is never bundled)
 * 1-3 are one file-level `superRefine(checkClubsFile)`, whose every failure is a named issue with a path (the
 * src/domain/snapshot/snapshot-schema.ts idiom).
 *
 * Club records name no individual (no coaches, no directors) and that is deliberate; nothing here
 * can check it, so it is a rule for whoever edits the file.
 */

import { z } from 'zod';

import { calendarDateKey, isCalendarDate, isHttpsUrl, playerId, slugId } from '../../core/schema-primitives';
import { TEAMS } from '../../catalog/teams/teams';
import type { RegionId } from '../../model/ids';

/**
 * Where a club is based. Also the display order of /clubs' regions: Northern California's (DESIGN
 * §17.1), then Southern California's from Ventura County down to San Diego, then `elsewhere`. `sacramento` (D-City,
 * Roseville FHC) and `north-state` (Chico Hotshots) hold clubs met near the EAL teams' schools;
 * neither area was searched for every club (src/store/clubs/clubs.ts SEARCHED_REGIONS). The five Southern
 * California areas were added with the 2026-10-06 sweep of the Southern Section and San Diego
 * Section schools, and each was searched (`inland-empire` holds no club).
 */
export const CLUB_REGIONS = [
  'san-francisco',
  'peninsula',
  'south-bay',
  'east-bay',
  'marin',
  'central-coast',
  'sacramento',
  'north-state',
  'ventura',
  'los-angeles',
  'orange-county',
  'inland-empire',
  'san-diego',
  'elsewhere',
] as const;
export type ClubRegion = (typeof CLUB_REGIONS)[number];

/**
 * Where a club must be based for a league roster's class year to link (src/ingest/club-rosters/compare-club-rosters.ts rule 5), in soccer,
 * basketball and volleyball: deliberately wide (owner decision, 2026-11-27). Club players travel: the East Bay's clubs (City Beach and Union
 * Volleyball Academy in Fremont, Mustang, Lakeshow, Team Lillard) draw South Bay, Peninsula and San Francisco players,
 * and Marin's (Absolute, Marin FC) San Francisco's and the Peninsula's. Until 2026-11-27 the list was San Francisco,
 * the Peninsula, the South Bay and the Central Coast, the soccer schools' own areas, which left those clubs' matches
 * unlinked. Sacramento, the North State and Southern California stay out. Field hockey has its own, wider still: a
 * club in the school's half of the state (scripts/refresh/compare-club-rosters.ts). The club season's hub (/club-season,
 * src/site/features/club-season/club-season-view.ts) lists the clubs based in these areas as the local clubs.
 */
export const LOCAL_REGIONS: readonly ClubRegion[] = ['san-francisco', 'peninsula', 'south-bay', 'central-coast', 'east-bay', 'marin'];

/**
 * The half of the site (the NorCal/SoCal toggle, src/catalog/leagues/config/sections.ts REGIONS) a club region sits in, which
 * /clubs scopes its region sections by. `elsewhere` is in neither, so it shows under both.
 */
export const CLUB_REGION_SITE_REGION: Record<ClubRegion, RegionId | null> = {
  'san-francisco': 'norcal',
  peninsula: 'norcal',
  'south-bay': 'norcal',
  'east-bay': 'norcal',
  marin: 'norcal',
  'central-coast': 'norcal',
  sacramento: 'norcal',
  'north-state': 'norcal',
  ventura: 'socal',
  'los-angeles': 'socal',
  'orange-county': 'socal',
  'inland-empire': 'socal',
  'san-diego': 'socal',
  elsewhere: null,
};

/**
 * current  the source reflects the 2025-26 or 2026-27 club season (dated August 2025 or later, a
 *          club's current-players page, or a live recruiting profile that lists the club)
 * past     dated earlier, an alumni list, or a club the player's own page lists for earlier years
 * unknown  listed with no usable date: a source names the club without saying whether the player
 *          is still with it (asOf, when set, is the date or season it gives); never worded as
 *          current
 * One exception, the owner's (2026-12-07): Lightning's ties of that day are past even where a Fall 2025 roster is
 * cited (asOf 2025-26), since the club has posted no 2026 roster (docs/people/club-rosters.md, "Club rosters in the other sports").
 */
export const AFFILIATION_STATUSES = ['current', 'past', 'unknown'] as const;
export type AffiliationStatus = (typeof AFFILIATION_STATUSES)[number];

/**
 * high    one first-hand page names player, club and school (or is the player's own profile)
 * medium  the match rests on a club or league roster's class year plus the club's location, on a
 *         team nickname standing for the school, on a player's nickname or given name the page
 *         does not tie to the school, or on a single self-reported line; since the owner's decision of
 *         2026-12-08 (data/soccer/clubs.json's note of that day), also on a roster of a club in the
 *         school's own city that lists a name no other tracked school has, where neither the row nor
 *         the roster gives a class year
 */
export const AFFILIATION_CONFIDENCES = ['high', 'medium'] as const;
export type AffiliationConfidence = (typeof AFFILIATION_CONFIDENCES)[number];

export const CLUB_SOURCE_KINDS = [
  /** the club's own site (a roster, a team page, a player page) */
  'club-site',
  /** a SportsRecruits athlete or organization page */
  'sportsrecruits',
  'ncsa',
  'hudl',
  'fieldlevel',
  /** a news story or a field hockey site's post (the Gilroy Dispatch, Stick Together) */
  'news',
  'school-site',
  /** a tournament or showcase list */
  'event',
  'college',
  /** the club-teams block on a MaxPreps career page */
  'maxpreps-career',
  /**
   * a team's public roster on its league's own schedule site (ECNL's team pages), on GotSport Rankings
   * (Girls Academy's and NorCal Premier's teams) or on Hudl (a club's GA teams, where it keeps them there),
   * read from the kept copy in data/soccer/club-rosters.json (src/ingest/club-rosters/club-rosters.ts); since 2026-11-27
   * also the NCVA Power League's TM2Sign rosters (data/volleyball/club-rosters.json) and The Passport's boys
   * event rosters (data/basketball/club-rosters.json): it never gives a school; ECNL's and The Passport's
   * give a class year, Hudl's most often, GotSport's only the team's birth years, TM2Sign's only an age group
   */
  'league-roster',
  'other',
] as const;
export type ClubSourceKind = (typeof CLUB_SOURCE_KINDS)[number];

/** The sources whose class year may be marked one off the roster grade's (`classYearDiffers`): a club's league roster, and a player's own recruiting page. */
export const ONE_YEAR_OFF_KINDS = ['league-roster', 'sportsrecruits', 'ncsa', 'hudl', 'fieldlevel'] as const satisfies readonly ClubSourceKind[];

/**
 * Social media is never a source, nor a club's website. A host is banned when it IS one of these or
 * a subdomain of one (`www.instagram.com`, `m.facebook.com`) — never by substring, so `notx.com`
 * and `maxpreps.com` pass. The list covers the networks themselves and their short links (`fb.me`,
 * `instagr.am`, `t.co`, `youtu.be`), and is shared with data/commitments.json (src/domain/players/commits-schema.ts),
 * whose commitments are most often announced on one of them. A roster list put together here is held to it too,
 * but for a named reporter's own post (src/domain/clubs/reporter-posts.ts, owner decision 2026-12-22).
 */
export const BANNED_HOSTS = [
  'instagram.com',
  'instagr.am',
  'facebook.com',
  'fb.com',
  'fb.me',
  'tiktok.com',
  'x.com',
  'twitter.com',
  't.co',
  'threads.net',
  'threads.com',
  'youtube.com',
  'youtu.be',
  'snapchat.com',
  'linkedin.com',
] as const;

export function isBannedHost(url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false; // not a URL at all: isHttpsUrl refuses it under its own message
  }
  return BANNED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/**
 * Hosts that serve many unrelated sites, and how many leading path segments name one site there:
 * Google Sites `/view/<site>` or `/<domain>/<site>` (2; 3 for classic `/a/<domain>/<site>`), TeamLinkt `/<league slug>` (1). A club's own
 * site on one of them is the host plus those segments, so Davis High's Google Site is never taken
 * for D-City's. Shared with src/site/features/commits/commit-view.ts.
 */
export const SHARED_SITE_HOSTS: ReadonlyMap<string, number> = new Map([
  ['sites.google.com', 2],
  ['leagues.teamlinkt.com', 1],
]);

/** Which site a URL is on: the host without `www.`, or, on a shared host, the host plus its site's path segments, lowercased. */
export function clubSiteKey(url: string): string {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const depth = SHARED_SITE_HOSTS.get(host);
  if (depth === undefined) return host;
  const segments = u.pathname.toLowerCase().split('/').filter(Boolean);
  // Classic Google Sites: /a/<domain>/<site>, one segment deeper than /<domain>/<site>.
  const n = host === 'sites.google.com' && segments[0] === 'a' ? depth + 1 : depth;
  return [host, ...segments.slice(0, n)].join('/');
}

/** A club season as a league roster's `sourceDate` gives it: "2025-26", the second year the first plus one. */
export function isClubSeason(v: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(v);
  return m !== null && Number(m[2]) === (Number(m[1]) + 1) % 100;
}

/**
 * The five shapes an affiliation's `asOf` may take:
 *   YYYY-MM-DD   a real day                        2026-07-08
 *   YYYY-MM      a month, 01-12                    2025-10
 *   YYYY                                           2025
 *   a season     the second year is the first + 1  2025-26
 *   a range      start <= end                      2015-2018
 * "2025-27", "2025-13", "2025/26" and "2018-2015" are none of them.
 */
export function isAsOf(v: string): boolean {
  if (isCalendarDate(v)) return true;
  if (/^\d{4}$/.test(v)) return true;
  const short = /^(\d{4})-(\d{2})$/.exec(v);
  if (short) {
    const [year, tail] = [Number(short[1]), Number(short[2])];
    return (tail >= 1 && tail <= 12) || tail === (year + 1) % 100;
  }
  const range = /^(\d{4})-(\d{4})$/.exec(v);
  return range !== null && Number(range[1]) <= Number(range[2]);
}

// ---------------------------------------------------------------- building blocks

const TEAM_SLUGS: ReadonlySet<string> = new Set(TEAMS.map((t) => t.slug));
const teamSlug = slugId.refine((slug) => TEAM_SLUGS.has(slug), 'not a registry team slug');

/**
 * A URL a club or commit row cites or links to. Two refusals, two messages: not an https URL at all,
 * or a social-media host. src/domain/players/commits-schema.ts takes it from here.
 */
export const sourceUrl = z
  .string()
  .refine(isHttpsUrl, 'expected an https URL')
  .refine((v) => !isBannedHost(v), 'social media is not a source');

/**
 * The one social host a club tie may cite (owner decision, 2026-11-28): a video on YouTube, such as a school team's
 * own channel posting a player's highlight video that names her club. Only a video's own address (`/watch?v=<id>`,
 * `/shorts/<id>`, `youtu.be/<id>`), never the site's home page or a channel. Never a club's website or a club record's
 * source, and never a commitment's (src/domain/players/commits-schema.ts keeps `sourceUrl`).
 */
export const TIE_SOURCE_HOSTS = ['youtube.com', 'youtu.be'] as const;

/** Whether `url` is a YouTube video's own address (TIE_SOURCE_HOSTS): the one social-media page a tie may cite. */
export function isTieSourceVideo(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const host = u.hostname.toLowerCase();
  const id = /^[A-Za-z0-9_-]{6,}$/;
  if (host === 'youtu.be') return id.test(u.pathname.slice(1));
  if (host !== 'youtube.com' && !host.endsWith('.youtube.com')) return false;
  if (u.pathname === '/watch') return id.test(u.searchParams.get('v') ?? '');
  const short = /^\/shorts\/([^/]+)\/?$/.exec(u.pathname);
  return short !== null && id.test(short[1]);
}

/** A URL a club tie cites: `sourceUrl`, except that a YouTube video may be one (isTieSourceVideo). */
const tieSourceUrl = z
  .string()
  .refine(isHttpsUrl, 'expected an https URL')
  .refine((v) => !isBannedHost(v) || isTieSourceVideo(v), 'social media is not a source');

const text = z.string().min(1);

// ---------------------------------------------------------------- clubs

/** A team or program the club lists (a U16 team, a clinic, a tournament), where it says so. */
export const ClubProgramSchema = z.object({
  name: text,
  detail: text.nullable(),
  source: sourceUrl,
});

/** A page the club record was read from, and what it gave. */
export const ClubSourceSchema = z.object({
  url: sourceUrl,
  what: text,
});

export const ClubSchema = z.object({
  /** Ours, kebab-case: the /clubs/<slug> path. */
  slug: slugId,
  name: text,
  /** The display name when set ("SF Hawks"); `name` otherwise. */
  shortName: text.nullable(),
  /** Other names sources use for the club or its teams. Kept for maintainers; not rendered. */
  aliases: z.array(text),
  website: sourceUrl.nullable(),
  city: text.nullable(),
  region: z.enum(CLUB_REGIONS),
  youth: z.boolean(),
  /** One factual sentence. */
  description: text,
  founded: z.number().int().nullable(),
  programs: z.array(ClubProgramSchema),
  /** The club's own public roster pages: linked instead of naming players who are not tracked here. */
  rosterPages: z.array(sourceUrl),
  sources: z.array(ClubSourceSchema).min(1, 'a club needs at least one source'),
  checkedOn: calendarDateKey,
});

// ---------------------------------------------------------------- affiliations

export const AffiliationSourceSchema = z.object({
  /** Any page but social media's, save a YouTube video's own address (isTieSourceVideo). */
  url: tieSourceUrl,
  kind: z.enum(CLUB_SOURCE_KINDS),
  /** Verbatim from the page. Kept in the file so a maintainer can re-check it; never rendered. */
  quote: text.max(300),
  /** The school as the page names it, when it does. */
  statedSchool: text.nullable(),
  /** The graduation year the page states; src/store/clubs/clubs.ts checks it against the roster grade. */
  statedClassYear: z.number().int().min(2020).max(2040).nullable(),
  /** The page's own date, as it gives it: free text ("2025-26", "2025 Fall Season"). */
  sourceDate: text.nullable(),
  /**
   * Set by hand, on a `league-roster` source or the player's own recruiting page (`ONE_YEAR_OFF_KINDS`): the
   * source's class year is one off the class year the row's grade gives, and the tie was made anyway on the owner's
   * decision (2026-11-25: a club's class year is often entered by the family, or the player plays up or down; and
   * 2026-12-14 for her own page, which the family keeps too: "one year off class year can still be linked").
   * src/domain/players/roster-join.ts then accepts that one year's difference for this source and no other.
   */
  classYearDiffers: z.literal(true).optional(),
  /**
   * Set by hand, on a `league-roster` source only: the team's birth years as its name gives them ("Stanford Strikers
   * ECNL RL G2011/12" is [2011, 2012]), where the roster's class year is more than one off the class year the row's
   * grade gives and the team's own birth years admit the grade's (an 18- or 19-year gap, as the league-roster rule
   * reads them). The roster's class year is then the club's entry, wrong by its own team's ages, and the tie was made
   * on the owner's decision (2026-12-14: five Menlo-Atherton JV players, the class of 2030 by their grades, on a
   * G2011/12 roster that gives each the class of 2028). src/domain/players/roster-join.ts then accepts a row whose class those
   * birth years admit, for this source; tests/data/club-rosters-file.test.ts holds the years to the kept team's name.
   */
  teamBirthYears: z.array(z.number().int().min(2000).max(2030)).min(1).max(2).optional(),
  /**
   * Set by hand, on a `league-roster` source only: the name the roster lists the player under, when it is not the
   * row's, and the tie was made on the owner's decision that they are one player (2026-11-28): the same last name,
   * and a first name that is a short form of the other ("Gigi" and "Giuliana", src/domain/names/nicknames.ts; "Ben" and
   * "Benjamin"), or a spelling one letter or two apart ("Viviana" and "Vivianna"); or the same first name and a last
   * name respelled ("Palateo" and "Palattao", 2026-12-01); or the middle name she goes by ("Regina Stella Broshear"
   * and "Stella Broshear", 2026-12-13). `isAnotherFormOf`
   * (src/ingest/player-registry/name-forms.ts) is the test. The league-roster rule never makes such a match itself (its rule 1
   * asks for the same name).
   */
  rosterName: text.optional(),
}).refine((s) => s.classYearDiffers === undefined || (ONE_YEAR_OFF_KINDS as readonly string[]).includes(s.kind), {
  message: 'only a league-roster source or the player\'s own recruiting page may differ from the roster grade',
  path: ['classYearDiffers'],
}).refine((s) => s.kind !== 'league-roster' || s.sourceDate === null || isClubSeason(s.sourceDate), {
  message: 'a league-roster source\'s sourceDate is the club season (YYYY-YY, the second year the first plus one) or null: the season picks the event file a cited row id is looked up in',
  path: ['sourceDate'],
}).refine((s) => s.teamBirthYears === undefined || (s.kind === 'league-roster' && s.statedClassYear !== null && s.classYearDiffers === undefined), {
  message: 'only a league-roster source that states a class year may give its team\'s birth years, and not with classYearDiffers',
  path: ['teamBirthYears'],
}).refine((s) => s.rosterName === undefined || s.kind === 'league-roster', {
  message: 'only a league-roster source may name the player otherwise',
  path: ['rosterName'],
});

/**
 * A person's tie to a club, as the file records it: under her registry id (data/players.json), which follows her
 * from season to season, school to school and squad to squad. Since 2026-11-26; before, a tie named a roster row
 * (team slug and MaxPreps' per-season athleteId, or a listed player's name), so a new season's rows lost them.
 */
export const MembershipSchema = z
  .object({
    /** The person's registry id: this season's rosters name her row by it (data/<sport>/team-rosters.json). */
    playerId,
    /** Her official name in the registry, for whoever reads the file: `pnpm build-players` keeps it so. */
    name: text,
    club: slugId,
    /** The club's own team name ("U19 Hawks Blue"), when a source gives one. */
    clubTeam: text.nullable(),
    status: z.enum(AFFILIATION_STATUSES),
    /** The date or season the status rests on (isAsOf), when a source gives one. */
    asOf: z.string().refine(isAsOf, 'expected YYYY-MM-DD, YYYY-MM, YYYY, a season (2025-26) or a range (2015-2018)').nullable(),
    confidence: z.enum(AFFILIATION_CONFIDENCES),
    sources: z.array(AffiliationSourceSchema).min(1, 'a membership needs at least one source'),
    /** What the match rests on, for maintainers. Never rendered: it can name people who are not players. */
    basis: text,
  })
  .strict();

/**
 * A tie as the pages read it (src/store/clubs/clubs.ts): a membership found on one of this season's roster rows, named
 * by the row's team and the name the row shows. The row is the person's (`playerId`): the rosters name every row
 * by the person (src/domain/players/team-rosters-schema.ts). Never written to a file.
 */
export const ClubAffiliationSchema = z.object({
  teamSlug,
  /** The person's registry id (data/players.json): the membership's, and her roster row's. */
  playerId,
  /** As the row spells it. */
  fullName: text,
  club: slugId,
  /** The club's own team name ("U19 Hawks Blue"), when a source gives one. */
  clubTeam: text.nullable(),
  status: z.enum(AFFILIATION_STATUSES),
  /** The date or season the status rests on (isAsOf), when a source gives one. */
  asOf: z.string().refine(isAsOf, 'expected YYYY-MM-DD, YYYY-MM, YYYY, a season (2025-26) or a range (2015-2018)').nullable(),
  confidence: z.enum(AFFILIATION_CONFIDENCES),
  sources: z.array(AffiliationSourceSchema).min(1, 'an affiliation needs at least one source'),
  /** What the match rests on, for maintainers. Never rendered: it can name people who are not players. */
  basis: text,
});

/**
 * Whether `url` is a page beneath the directory page `page` ("…/player-directory/" and
 * "…/player-directory/elite-performance-group/ann-lee/"): a club directory gives each player a page of her own under
 * its address. Only beneath a page whose address ends in a slash, and never the page itself with a query or a
 * fragment.
 */
export function pageBeneath(url: string, page: string): boolean {
  return page.endsWith('/') && url.startsWith(page) && /^[^?#]/.test(url.slice(page.length));
}

/**
 * A person's decision that one row of a kept league roster is not this player (added 2026-12-06): the roster row
 * named `rosterName` on the roster page `url` (data/<sport>/club-rosters.json) is somebody else, though her name,
 * or another form of it, and her class year match. `pnpm compare-club-rosters` then leaves that row out for her
 * and stops listing the match (src/ingest/club-rosters/compare-club-rosters.ts). Never rendered: `rosterName` is a person who is on no
 * tracked roster.
 */
export const RosterNotSameSchema = z
  .object({
    /** The player's registry id (data/players.json); `pnpm build-players` keeps it and `name` current. */
    playerId,
    /** Her official name in the registry, for whoever reads the file. */
    name: text,
    /** The name the roster lists the other person under. */
    rosterName: text,
    /** The kept roster's page: a team's `url` in club-rosters.json. */
    url: sourceUrl,
    /** Who decided, when and on what. */
    basis: text,
  })
  .strict();

const ClubsFileObject = z
  .object({
    /** How the file was made. */
    builtBy: text,
    capturedAt: calendarDateKey,
    /** Method, rules and recall, in words. */
    notes: z.array(text),
    /** Empty only in a placeholder no research round has filled yet (src/core/schema-primitives.ts isResearched). */
    clubs: z.array(ClubSchema),
    /**
     * Every tie, by person. Which list a page shows it in follows from the squad the person is on this season
     * (src/store/clubs/clubs.ts): varsity or JV.
     */
    memberships: z.array(MembershipSchema),
    /** Roster rows a person has decided are not a player, though the league-roster comparison would match them. */
    notSame: z.array(RosterNotSameSchema).optional(),
  })
  .strict();

/**
 * The file as the pages read it (src/store/clubs/clubs.ts getClubsFile): its clubs, and its memberships found on this
 * season's rows, each list as the pages have always read it.
 */
export interface ClubsView extends Omit<z.infer<typeof ClubsFileObject>, 'memberships'> {
  /** The season of the rows the ties were found on: the rosters'. */
  season: string;
  /** Ties of people on a varsity squad, whichever list the squad is read from. */
  affiliations: ClubAffiliation[];
  /** Ties of people on a JV squad. */
  jvAffiliations: ClubAffiliation[];
}

type Ctx = z.RefinementCtx;

function issue(ctx: Ctx, path: Array<string | number>, message: string): void {
  ctx.addIssue({ code: 'custom', path, message });
}

/** Invariants 1-3, and 9's one-list rule: what no single record can see. */
function checkClubsFile(f: z.infer<typeof ClubsFileObject>, ctx: Ctx): void {
  const slugs = new Set<string>();
  f.clubs.forEach((c, i) => {
    if (slugs.has(c.slug)) issue(ctx, ['clubs', i, 'slug'], `duplicate club slug ${c.slug}`);
    slugs.add(c.slug);
  });
  const pairs = new Set<string>();
  f.memberships.forEach((m, i) => {
    if (!slugs.has(m.club)) issue(ctx, ['memberships', i, 'club'], `${m.club} is not a club in clubs[]`);
    const key = `${m.playerId} ${m.club}`;
    if (pairs.has(key)) issue(ctx, ['memberships', i], `duplicate membership: ${m.name} (${m.playerId}) / ${m.club}`);
    pairs.add(key);
  });
  // A roster row cannot be both ruled out for a player and cited as hers.
  const ruledOut = new Set<string>();
  (f.notSame ?? []).forEach((n, i) => {
    const key = `${n.playerId} ${n.url} ${n.rosterName}`;
    if (ruledOut.has(key)) issue(ctx, ['notSame', i], `duplicate decision: ${n.name} (${n.playerId}) / ${n.rosterName}`);
    ruledOut.add(key);
    // A page beneath the roster's page (the player's own page in a club directory) cites the roster too.
    const cited = f.memberships.some((m) => m.playerId === n.playerId && m.sources.some((s) => s.url === n.url || pageBeneath(s.url, n.url)));
    if (cited) issue(ctx, ['notSame', i, 'url'], `${n.name} (${n.playerId}) has a tie that cites this roster`);
  });
}

export const ClubsFileSchema = ClubsFileObject.superRefine(checkClubsFile);

export type ClubProgram = z.infer<typeof ClubProgramSchema>;
export type ClubSource = z.infer<typeof ClubSourceSchema>;
export type RosterNotSame = z.infer<typeof RosterNotSameSchema>;
export type Club = z.infer<typeof ClubSchema>;
export type AffiliationSource = z.infer<typeof AffiliationSourceSchema>;
export type ClubAffiliation = z.infer<typeof ClubAffiliationSchema>;
export type Membership = z.infer<typeof MembershipSchema>;
export type ClubsFile = z.infer<typeof ClubsFileSchema>;

/** The name a club goes by on this site: its short name when it has one ("SF Hawks"), else its name. */
export function clubDisplayName(club: Pick<Club, 'name' | 'shortName'>): string {
  return club.shortName ?? club.name;
}
