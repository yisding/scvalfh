/**
 * data/soccer/club-rosters.json: a kept copy of the public team rosters of the Northern California girls
 * leagues ECNL runs (ECNL Girls Northern Cal and the ECNL Regional League's NorCal and Golden State
 * conferences), written by `pnpm fetch-club-rosters`, and of Girls Academy teams' GotSport rosters and,
 * where a club keeps them there, their Hudl rosters, kept by hand; and the comparison of it with the high school rosters that `pnpm compare-club-rosters`
 * prints (README, "Club rosters").
 *
 * The copy exists so that a school's roster can be compared the day it is posted, without reading the
 * leagues' pages again. Nothing in the site imports this module, and the copies are never rendered: the
 * files name players who are on no tracked roster. The one exception, since 2026-12-13 (DESIGN §43): the
 * volleyball build's club team pages list a team's roster from volleyball's copy, which
 * src/domain/clubs/league-rosters.ts reads by a narrow contract of its own (the players' two names). Pure: the contract and the comparison take their inputs
 * as arguments, and the script reads the files.
 *
 * The league-roster rule (a narrower case of the clubs' linking rule, README "Clubs"): a roster row
 * and a high school row are the same player when
 *   1. the names are the same once folded (src/domain/names/name-compare.ts nameKey), first name then last;
 *   2. the roster row's class year is the high school row's: the one its grade gives, else (a row with
 *      no grade; loosened 2026-11-25) the one class year the player's own linked recruiting pages state,
 *      else, on a team whose rows carry a class year, the roster's own, when every row under the name that
 *      gives one gives the same year and it is a class in high school this season (`classYearFromRoster`);
 *      A roster row with no class year agrees when the team's name gives its birth years ("G2010/11") and
 *      they admit the row's class year, as a Girls Academy row's do (below; added 2026-11-26);
 *   3. no other tracked school has a row under that name, varsity or JV;
 *   4. every roster row that passes 1 and 2 is at one club, or, when they are at several, exactly one of
 *      those clubs is one a page other than a league roster already ties the row to (in the class-year
 *      tier only: a GotSport roster is undated): the match is then
 *      that club's, and the other clubs' rows are set aside (`setAside`), never linked (added 2026-11-26:
 *      a player a club has moved from can stay on its rosters, as Vivian Baker of Mitty stays on MVLA's
 *      with the same league account as on Bay Area Surf's, the club her other pages name);
 *   5. the club has a record in clubs.json and is based where the tracked schools are (LOCAL_REGIONS).
 * A name alone never links: a row with no grade whose name's roster rows give no class year (or two),
 * a roster row with no class year on a team whose name gives no birth years, and a class year that
 * disagrees are each reported and left alone. A
 * match is medium confidence on its own (a class year and the club's location, nothing naming the
 * school); it adds a source to a tie other pages already make. A match on a row with no grade says
 * where its class year came from (`classYearFrom`): MaxPreps posts no grade for whole schools (Los
 * Gatos, 2026-11-25), and the rule took none of their players while it asked for one.
 *
 * Two tiers. A league team whose page gives each player's class year (ECNL's) is compared as above. A
 * Girls Academy team's GotSport roster gives no class year, only the team's birth years ("08/09"); its
 * rows are compared on their own, rule 2 reading "the row's class year is one those birth years can
 * be in" (birthYearsAdmit: California's September 1 cutoff puts a 2008 birth in the class of 2026
 * or 2027). Rules 3-5 hold within each tier, so a GA row neither blocks nor is blocked by an ECNL row
 * at another club: a player's ties are per club, each with its own status.
 *
 * Other sports (added 2026-11-27). The same file shape holds each sport's kept copy, under its data
 * directory: data/volleyball/club-rosters.json (the NCVA Girls Power League's rosters on TM2Sign, which give
 * a name only: a team is compared on the classes its USA Volleyball age group admits, `classYears`) and
 * data/field-hockey/club-rosters.json (the few California clubs' own roster pages: SportsRecruits team
 * pages, which give a class year, and club sites) and data/basketball/club-rosters.json (The Passport's boys
 * event rosters: G365, 3SSB, The Stage and others, each row with a class year; and Circuit Stats' EYBL and UAA
 * team pages, a name only, compared on the classes the age group admits). Where a file holds two club seasons (the NCVA's 2026
 * and 2027 leagues, `clubSeason`), the agreeing rows of the latest season are compared and the older
 * season's set aside, so a player who changed clubs is matched to the one she plays for now. Which clubs
 * are near enough (rule 5) is the sport's (`ClubRosterCompareOptions.isLocal`).
 *
 * Another form of the name (added 2026-12-03). Rule 1 asks for the same name, so a row MaxPreps lists as "Addi
 * Bruni" never met the "Addison Bruni" of Bay Area Surf's ECNL rosters, and the report did not show her at all.
 * A row with no roster row under its own name in a tier is now also compared with the roster rows whose name is
 * another form of it (`isAnotherFormOf`: a nickname, a short form, a spelling, a middle name), by the same rules
 * 2-5, and reported apart (`nameForm: 'other'`): a candidate for a person to check, since a nickname is weaker
 * than a name (owner decision of 2026-11-28, README "Girls soccer: club rosters"). Rule 3 then also asks that no
 * tracked row has the roster's own name (that row is the roster row's), and that no other school has a row the
 * roster row is another form of. A row with no grade never takes its class year from such a roster row. The tie
 * names the roster's spelling on its source (`rosterName`, src/domain/clubs/clubs-schema.ts).
 *
 * Ruled out by a person (added 2026-12-06). A roster row a person has decided is not a player (clubs.json
 * `notSame`: her registry id, the roster's page and the name it lists) is left out for that player, under her own
 * name or another form of it, and no longer counts as a row she could claim; every other row is compared as before.
 * Crystal Springs' Ellie Lee is an Elizabeth, so ENCORE's "Eleanor Lee" is not her.
 *
 * A player's own page in a club directory (added 2026-12-06). A tie cites a roster when a source is the roster's
 * page or the player's own page beneath it: RUSH's player directory gives each player a page under the directory's
 * address that ends in her name as the directory lists it, and the ties cite those, so the comparison no longer
 * calls them ties without the roster. Any page beneath a kept directory is the roster's word, not a second page's
 * (rule 4), and clubs.json refuses a `notSame` entry for a roster one of the player's ties cites that way.
 *
 * Hudl (added 2026-11-26). A club that keeps a team on Hudl (Almaden FC's GA teams, OV Toros FC's U15G
 * Black) has a roster there for the season ("2026-2027"), listing the players this season's team
 * carries, many with a class year, where GotSport Rankings lists everyone a team has carried. Such a team
 * is kept from Hudl and compared in the class-year tier, as an ECNL team is: a row with a class year on
 * it, a row with none on the team's birth years (`birthYears`, its age group's). The GotSport roster of the same team is kept
 * with `supersededBy` naming the Hudl page and is no longer compared: a tie still citing it is one the
 * season's roster does not confirm.
 */

import { z } from 'zod';

import { slugId } from '../../core/schema-primitives';
import { LOCAL_REGIONS, pageBeneath, type ClubRegion, type ClubsView } from '../../domain/clubs/clubs-schema';
import { editDistance, nameKey, nameTokens, slipApart } from '../../domain/names/name-compare';
import { classesOfDivision } from '../player-registry/club-people';
import { givenForms } from '../../domain/names/nicknames';
import { rosterTeamId } from '../../domain/clubs/tm2-roster-address';

/** The kind an affiliation source built from the kept copy carries (src/domain/clubs/clubs-schema.ts CLUB_SOURCE_KINDS). */
export const LEAGUE_ROSTER_KIND = 'league-roster';

/** Moved to src/domain/clubs/clubs-schema.ts (the club season's hub lists the clubs it holds); re-exported for the scripts and tests. */
const text = z.string().min(1);
/**
 * A league's public page: Athlete One's for ECNL, GotSport's event page for Girls Academy, TM2Sign's event for
 * the NCVA; for a group of club pages that is no league (field hockey's), the club page the group starts from.
 */
const leagueUrl = z
  .string()
  .regex(
    /^https:\/\/(app\.athleteone\.com\/public\/event\/\d+\/|system\.gotsport\.com\/org_event\/events\/\d+$|tm2sign\.com\/api\/public\/events\/\d+$|[a-z0-9.-]+\.[a-z]{2,}\/)/,
    'expected a league page on app.athleteone.com, system.gotsport.com or tm2sign.com, or a club page',
  );
const ATHLETEONE_TEAM = /^https:\/\/app\.athleteone\.com\/public\/event\/\d+\//;
const GOTSPORT_TEAM = /^https:\/\/rankings\.gotsport\.com\/teams\/\d+\/roster$/;
const HUDL_TEAM = /^https:\/\/fan\.hudl\.com\/[a-z0-9/-]+\/team\/\d+\/[a-z0-9-]+\/roster$/;
const PASSPORT_TEAM = /^https:\/\/api\.the-passport\.com\/api\/events\/\d+\/teams\/\d+\/roster$/;
/** A Circuit Stats team page: the players with a box score for a circuit's (EYBL's, UAA's, 3SSB's) age-group team. */
const CIRCUITSTATS_TEAM = /^https:\/\/www\.circuitstats\.com\/(eybl|uaa|3ssb)\/u1[5-7]\/(session2\/)?team\/[a-z0-9-]+$/;
const SPORTSRECRUITS_TEAM = /^https:\/\/[a-z]+\.sportsrecruits\.com\/organization\/[A-Za-z0-9_-]+(\/[a-z0-9_-]+|\/embed\/\?type=players&teamid=all)$/;
/**
 * A team's public roster: its Athlete One team page, its GotSport Rankings roster page, its Hudl roster page, its
 * TM2Sign roster, a SportsRecruits team page (or a club's players list there), or a club's own roster page.
 */
const teamUrl = z.string().regex(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//, 'expected an https page');

/**
 * Where a kept team's roster was read: the source decides its tier and its club key. Any page none of the
 * patterns names is a club's own (`club-site`).
 */
export type RosterSource = 'athleteone' | 'gotsport' | 'hudl' | 'tm2' | 'passport' | 'circuitstats' | 'sportsrecruits' | 'club-site';
export const rosterSource = (team: Pick<ClubRosterTeam, 'url'>): RosterSource =>
  ATHLETEONE_TEAM.test(team.url)
    ? 'athleteone'
    : GOTSPORT_TEAM.test(team.url)
      ? 'gotsport'
      : HUDL_TEAM.test(team.url)
        ? 'hudl'
        : rosterTeamId(team.url) !== null
          ? 'tm2'
          : PASSPORT_TEAM.test(team.url)
            ? 'passport'
          : CIRCUITSTATS_TEAM.test(team.url)
            ? 'circuitstats'
          : SPORTSRECRUITS_TEAM.test(team.url)
            ? 'sportsrecruits'
            : 'club-site';
/** A soccer source's page must be one of its own patterns: a kept page on a host none names is a club's own. */
const NAMED_HOSTS = /^https:\/\/(app\.athleteone\.com|rankings\.gotsport\.com|fan\.hudl\.com|tm2sign\.com|api\.the-passport\.com|www\.circuitstats\.com|[a-z]+\.sportsrecruits\.com)\//;

export const ClubRosterPlayerSchema = z
  .object({
    firstName: z.string(),
    lastName: z.string(),
    /** The class year the team page's data carries (Hudl's "Class of"); null when it has none. */
    gradYear: z.number().int().min(2020).max(2040).nullable(),
    position: text.nullable(),
    /** The roster's own label: "First Team Player", "Club Player Pool", "Discovery Player", "Guest Player". */
    playerType: text.nullable(),
    /**
     * Her jersey number on a TM2Sign league roster (`uniform_number`), kept since 2026-12-13 for the team's page
     * (DESIGN §43.5); absent where the roster gives none or the read was made before then. Never compared.
     */
    number: z.number().int().min(0).max(999).optional(),
  })
  .strict();

export const ClubRosterTeamSchema = z
  .object({
    league: slugId,
    /** The age group, as the league names it: "GU17" (on a Hudl team, the GA age group it plays in). */
    division: text,
    /** The source's team id; on Circuit Stats, which numbers no team, the team's slug ("oakland-soldiers"). */
    teamId: z.union([z.number().int(), text]),
    teamName: text,
    /** The source's club id; on TM2Sign, a club site or SportsRecruits, its club name or host as the source writes it. */
    clubId: z.union([z.number().int(), text]),
    clubName: text,
    /** The team's public page: an Athlete One team page (its Roster button lists the players) or a GotSport Rankings roster. */
    url: teamUrl,
    /**
     * The birth years the team is for ([2008, 2009] for "08/09"): on a GotSport roster, which gives no
     * class year, and on a Hudl GA team, whose name gives none ("AFC U17 GA"), for its rows with no class
     * year; absent on an Athlete One team (its rows carry one, or its name gives the birth years).
     */
    birthYears: z.array(z.number().int().min(2000).max(2030)).min(1).optional(),
    /**
     * The classes the team's age group admits, on a roster that gives no class year and whose age group is
     * not a birth year (a TM2Sign volleyball team: USA Volleyball's July 1 age definition, README "Club
     * rosters in the other sports"; a Circuit Stats basketball team: its circuit's grade-based age group and the
     * class below it, README "Club rosters in the other sports"); its rows are compared on these. On a TM2Sign team whose own classes have all
     * graduated (the 2026 league's 18s, kept for its season page's roster, src/store/clubs/league-rosters.ts), the two
     * classes after them: a player still in high school played up on it (2026-12-13). May be empty on a TM2Sign
     * team, which no row of it ever agrees with.
     */
    classYears: z.array(z.number().int().min(2020).max(2040)).optional(),
    /**
     * On a TM2Sign team only: the league's other team rows (their row ids) that are this registered team under
     * another code, which the fetch leaves unread (scripts/refresh/fetch-club-rosters-ncva.mjs `sameRosterRows`): this
     * roster is theirs too. The pages find a team's roster by any of them.
     */
    sameRoster: z.array(z.number().int()).min(1).optional(),
    /**
     * On a GotSport roster only: the Hudl roster of the same team, kept in this file, which replaces it in
     * the comparison (the season's roster, where Rankings lists everyone the team has carried).
     */
    supersededBy: teamUrl.optional(),
    /** Players the team hides from its public roster: counted, never kept. */
    hidden: z.number().int().min(0),
    /** Players too young to be in high school this season: counted, never kept. */
    tooYoung: z.number().int().min(0),
    players: z.array(ClubRosterPlayerSchema),
    /**
     * Set where the source no longer lists the players an earlier read did (scripts/lib/club-rosters-carry.mjs; owner
     * decision, 2026-12-12: clubs empty their rosters for a new season, so what we knew is kept and ties stand for
     * now): `emptied`, the page now lists nobody; `gone`, the team is no longer in its league's team list. `players`
     * are those of the read of `lastListed`; `since` is the first read that found them missing. A read that lists
     * players again replaces the team.
     */
    carriedForward: z
      .object({
        reason: z.enum(['emptied', 'gone']),
        lastListed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .strict()
      .optional(),
  })
  .strict();

/**
 * Why a citation of a kept roster is no longer backed by the copy (src/ingest/club-rosters/moved-ties.ts `checkCitations`, the one
 * rule): the roster does not list her exactly as the tie names her (`rosterName`, else her name) and no row is another
 * form of her name (`not-listed`; a roster that lists nobody and is not carried forward is one); it does not list her
 * exactly but a row is another form of her name (`name-differs`: the roster spells her name otherwise now, so the tie's
 * `rosterName` wants setting, or the row is another player); the team's name or age group is not the one the tie's quote
 * gives (`team-differs`); the team is another club's now (`club-differs`); or the copy no longer has the roster
 * (`roster-gone`). A citation with two problems is stored once for each.
 */
export const STALE_CITATION_KINDS = ['not-listed', 'name-differs', 'team-differs', 'club-differs', 'roster-gone'] as const;
export type StaleCitationKind = (typeof STALE_CITATION_KINDS)[number];

/** A tie's citation the copy does not back: the tie's player (her registry id), the cited roster's address, and why. */
export const StaleCitationSchema = z.object({ playerId: text, url: teamUrl, kind: z.enum(STALE_CITATION_KINDS) }).strict();

export const ClubRostersFileSchema = z
  .object({
    builtBy: text,
    fetchedAt: z.string().datetime(),
    /** The high school season the copy is for ("26-27"): the class years kept are that season's. */
    season: z.string().regex(/^\d{2}-\d{2}$/),
    notes: z.array(text),
    leagues: z
      .array(
        z
          .object({
            id: slugId,
            name: text,
            /** The source's event number; absent where the source numbers none (Circuit Stats). */
            eventId: z.number().int().optional(),
            url: leagueUrl,
            /**
             * The club season the league's rosters are for ("2025-26"), where a file holds more than one: the
             * comparison prefers the latest season's rows. Absent where every league is this season's.
             */
            clubSeason: z.string().regex(/^\d{4}-\d{2}$/).optional(),
          })
          .strict(),
      )
      .min(1),
    /**
     * A league club (clubKey: Athlete One's club id, or "gotsport-" and GotSport's, or "hudl-" and Hudl's
     * organization id, or "passport-" and The Passport's program number, or "tm2-", "circuitstats-", "sportsrecruits-" or "club-site-" and the club's name, slug or host as the source
     * writes it) → the club's slug in clubs.json. Hand-kept; a club with no entry is never linked.
     */
    clubSlugs: z.record(z.string().regex(/^((gotsport-|hudl-)?\d+|(tm2|passport|circuitstats|sportsrecruits|club-site)-.+)$/), slugId),
    counts: z
      .object({ teams: z.number().int(), players: z.number().int(), hidden: z.number().int(), tooYoung: z.number().int(), emptyTeams: z.number().int() })
      .strict(),
    /**
     * The citations in clubs.json this copy does not back, by ties of any status, written by `pnpm moved-club-ties:volleyball
     * --write` and never by hand (omitted when there are none): the weekly roster check commits a copy in which a tied player
     * left her roster, and tests/data/club-rosters-file.test.ts holds every problem src/ingest/club-rosters/moved-ties.ts `checkCitations` finds
     * to be named here (player, address and that kind), so such a commit never turns the suite red. One entry per problem of
     * a citation; sorted by player, address and kind.
     */
    staleCitations: z.array(StaleCitationSchema).min(1).optional(),
    teams: z.array(ClubRosterTeamSchema),
  })
  .strict()
  .superRefine((f, ctx) => {
    const leagues = new Set(f.leagues.map((l) => l.id));
    const seen = new Set<string>();
    const urls = new Map(f.teams.map((t) => [t.url, t]));
    f.teams.forEach((t, i) => {
      if (!leagues.has(t.league)) ctx.addIssue({ code: 'custom', path: ['teams', i, 'league'], message: `${t.league} is not in leagues[]` });
      const key = `${rosterSource(t)} ${t.league} ${t.teamId}`;
      if (seen.has(key)) ctx.addIssue({ code: 'custom', path: ['teams', i], message: `duplicate team ${key}` });
      seen.add(key);
      const source = rosterSource(t);
      if (source === 'club-site' && NAMED_HOSTS.test(t.url)) {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'url'], message: `${t.url} is on a named source's host but not one of its team pages` });
      }
      if ((source === 'gotsport' || source === 'hudl') !== (t.birthYears !== undefined) && source !== 'sportsrecruits' && source !== 'club-site') {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'birthYears'], message: 'a GotSport or Hudl roster, and only one, gives the team\'s birth years' });
      }
      const byAgeGroup = source === 'tm2' || source === 'circuitstats';
      if (byAgeGroup !== (t.classYears !== undefined)) {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'classYears'], message: 'a TM2Sign or Circuit Stats roster, and only one, gives the classes its age group admits' });
      }
      if (t.classYears !== undefined && t.classYears.length === 0 && source !== 'tm2') {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'classYears'], message: 'only a TM2Sign roster may be kept with no class' });
      }
      if (t.sameRoster !== undefined && source !== 'tm2') {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'sameRoster'], message: 'only a TM2Sign roster names other rows of its team' });
      }
      if (source !== 'tm2' && t.players.some((p) => p.number !== undefined)) {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'players'], message: 'only a TM2Sign roster keeps a jersey number' });
      }
      if (byAgeGroup && t.players.some((p) => p.gradYear !== null)) {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'players'], message: 'a TM2Sign or Circuit Stats roster gives no class year' });
      }
      if (source === 'gotsport' && t.players.some((p) => p.gradYear !== null)) {
        ctx.addIssue({ code: 'custom', path: ['teams', i, 'players'], message: 'a team compared on its birth years keeps no class year' });
      }
      if (t.supersededBy !== undefined) {
        const by = urls.get(t.supersededBy);
        if (source !== 'gotsport' || by === undefined || rosterSource(by) !== 'hudl' || by.league !== t.league) {
          ctx.addIssue({ code: 'custom', path: ['teams', i, 'supersededBy'], message: 'only a GotSport roster is superseded, and by a Hudl roster of the same league in this file' });
        }
      }
    });
    const players = f.teams.reduce((n, t) => n + t.players.length, 0);
    if (f.counts.teams !== f.teams.length || f.counts.players !== players) {
      ctx.addIssue({ code: 'custom', path: ['counts'], message: 'counts disagree with teams[]' });
    }
  });

export type ClubRosterPlayer = z.infer<typeof ClubRosterPlayerSchema>;
export type ClubRosterTeam = z.infer<typeof ClubRosterTeamSchema>;
export type ClubRostersFile = z.infer<typeof ClubRostersFileSchema>;

/** The last part of a page's path ("…/elite-performance-group/ann-lee/" is "ann-lee"), without a query or a fragment. */
const lastSegment = (url: string): string => url.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').at(-1) ?? '';

/** The key clubSlugs maps a team's club by: GotSport's and Hudl's club ids are their own series, apart from Athlete One's. */
export const clubKey = (team: Pick<ClubRosterTeam, 'clubId' | 'url'>): string => {
  const source = rosterSource(team);
  return source === 'athleteone' ? String(team.clubId) : `${source}-${team.clubId}`;
};

/** The club season a team's league is for (`leagues[].clubSeason`), or null where the file gives none. */
export const clubSeasonOf = (file: Pick<ClubRostersFile, 'leagues'>, team: Pick<ClubRosterTeam, 'league'>): string | null =>
  file.leagues.find((l) => l.id === team.league)?.clubSeason ?? null;

/**
 * The tier a team's rows are compared in: a GotSport roster's on the team's birth years alone, every
 * other's (ECNL's, Hudl's) on the class year a row carries, else the team's birth years.
 */
export const teamTier = (team: Pick<ClubRosterTeam, 'url'>): CompareTier => (rosterSource(team) === 'gotsport' ? 'birth-years' : 'class-year');

/**
 * The class years a team's birth years admit. California's school-entry cutoff is September 1, so a
 * player born in 2008 is in the class of 2026 (January-August) or 2027 (September-December):
 * [2008, 2009] admits 2026 through 2028.
 */
export function birthYearClassYears(birthYears: readonly number[]): { first: number; last: number } {
  return { first: Math.min(...birthYears) + 18, last: Math.max(...birthYears) + 19 };
}

/**
 * Whether a class year is one of a team's birth years can be in: some listed year is the class year
 * less 18 or less 19 (the September 1 cutoff). Each year is checked on its own, so a team listed
 * [2008, 2011] admits 2026, 2027, 2029 and 2030 and not 2028, which no listed year gives.
 */
export function birthYearsAdmit(birthYears: readonly number[], classYear: number): boolean {
  return birthYears.some((y) => classYear - y === 18 || classYear - y === 19);
}

// ---------------------------------------------------------------- the comparison

/** A high school roster row, as the comparison needs it. */
export interface SchoolRow {
  level: 'varsity' | 'jv';
  teamSlug: string;
  /** The row's person (data/players.json `id`); null on a row that is nobody the registry knows (such a row is never tied in clubs.json). */
  playerId: string | null;
  fullName: string;
  /**
   * The name the site shows for the row's person, nickname in quotes ('Aaron "Yaozeng" Huang', src/domain/names/name-parts.ts),
   * where it is not `fullName`: a roster that lists her by the nickname lists another form of it.
   */
  shownName?: string;
  /** The class year the row's grade gives; null for a row with no grade. */
  classYear: number | null;
  /**
   * The class years the player's own linked recruiting pages state (the roster overlay's and the JV
   * list's `profiles[].classOf`). A row with no grade takes its class year from them when they agree;
   * on any row, one that disagrees with the class year compared on rules the match out.
   */
  statedClassYears?: readonly number[];
}

/** One roster row under a high school row's name. */
export interface RosterHit {
  team: ClubRosterTeam;
  player: ClubRosterPlayer;
  /** The club's slug in clubs.json, when clubSlugs maps it. */
  club: string | null;
}

export type CompareOutcome =
  /** Passes the league-roster rule. */
  | 'match'
  /** Rules 1-3 hold, but the agreeing rows are at more than one club, and other pages do not pick one of them out. */
  | 'several-clubs'
  /** Rules 1-4 hold, but the club has no record in clubs.json. */
  | 'no-club-record'
  /** Rules 1-4 hold, but the club is based outside LOCAL_REGIONS. */
  | 'club-elsewhere'
  /** Another tracked school has a row under this name. */
  | 'name-at-two-schools'
  /**
   * The high school row has no grade and nothing else gives its class year: no linked page states one,
   * and the roster rows under the name give none, two different ones, or one no high school player has
   * this season. The name is all there is.
   */
  | 'no-grade'
  /** No roster row under the name carries a class year, nor is on a team whose name gives its birth years. */
  | 'no-class-year'
  /** Every class year under the name disagrees with the row's. */
  | 'class-year-differs';

/** How a match stands in clubs.json. */
export type TieState =
  /** The tie is there and cites this roster. */
  | 'linked'
  /** The tie is there on other pages; the roster is not cited. */
  | 'tie-without-roster'
  /** No tie to this club yet. */
  | 'new';

/**
 * Which roster rows an outcome rests on: those that give each player's class year, or those that give
 * only the team's birth years (Girls Academy's). Each tier is judged on its own (see the header).
 */
export type CompareTier = 'class-year' | 'birth-years';

/** Where the class year a row was compared on came from: its grade, its own linked pages, or the roster (a row with no grade). */
export type ClassYearFrom = 'grade' | 'profile' | 'roster';

/**
 * How the roster rows of a result are named: under the row's own name (rule 1), or under another form of it
 * (`isAnotherFormOf`), which a person checks before it is tied.
 */
export type NameForm = 'same' | 'other';

export interface CompareRow {
  row: SchoolRow;
  tier: CompareTier;
  nameForm: NameForm;
  outcome: CompareOutcome;
  /** The class year compared on, and where it came from; null when there was none (no-grade, name-at-two-schools). */
  classYear: number | null;
  classYearFrom: ClassYearFrom | null;
  /** For a match (and the outcomes that fail only rule 4 or 5): the roster rows whose class year agrees. Otherwise every row under the name. */
  hits: RosterHit[];
  /** Set for a match only. */
  tie: TieState | null;
  /**
   * For a match rule 4 resolved by another page's tie: the agreeing rows at the other clubs, which the
   * match leaves unlinked. Empty otherwise.
   */
  setAside: RosterHit[];
}

/** The class years in high school during a season: "26-27" is 2027 (seniors) through 2030 (freshmen). */
export function seasonClassYears(season: string): { first: number; last: number } {
  const m = /^(\d{2})-(\d{2})$/.exec(season);
  if (!m) throw new Error(`src/ingest/club-rosters/club-rosters.ts: cannot read season "${season}"`);
  const first = 2000 + Number(m[2]);
  return { first, last: first + 3 };
}

/**
 * The class year a row with no grade takes from a team tier's roster rows (rule 2's last case): the one
 * year every row under the name that gives a class year gives, when it is a class in high school this
 * season; null when the rows give none or two. A year out of season is returned too, so the caller can
 * report it as disagreeing (a class of 2026 on a 2026-27 high school roster).
 */
export function classYearFromRoster(hits: readonly RosterHit[]): number | null {
  const years = new Set(hits.filter((h) => teamTier(h.team) === 'class-year' && h.player.gradYear !== null).map((h) => h.player.gradYear!));
  return years.size === 1 ? [...years][0] : null;
}

/**
 * The birth years an ECNL team's name gives: "Bay Area Surf ECNL G2009/10" is [2009, 2010], "Union FC ECNL
 * RL G 2008/09" and "Diablo Valley Futbol Club ECNL RL G07/08" read the same way, and a single year
 * ("G2012") is [2012]; null when the name gives none.
 */
export function birthYearsFromTeamName(teamName: string): number[] | null {
  const m = /\bG ?((?:20)?\d{2})(?:\/(\d{2}))?\b/.exec(teamName);
  if (!m) return null;
  const first = Number(m[1].length === 2 ? `20${m[1]}` : m[1]);
  if (m[2] === undefined) return [first];
  const second = 2000 + Number(m[2]);
  return second === first + 1 ? [first, second] : null;
}

/**
 * Pairs of names judged one player each, one by one, where the rules of `isAnotherFormOf` read two (the owner's word of
 * 2026-12-14: "use your best judgment to figure out if it's the same person"). Each pair rests on the player's own
 * recruiting page, which names her school, her class year as the school's roster gives it and the club's team, and
 * which an earlier round had already linked to the school's player (data/player-accounts.json): a name the page and
 * the club roster give and the school's roster shortens; a pair with no such page says what it rests on. Never a
 * rule: a hyphenated surname stays whole elsewhere ("Sam Smith-Jones" is not "Sam Smith"), and "Millie" is no short
 * form of any name in src/domain/names/nicknames.ts.
 */
const ONE_PLAYER_NAMES: ReadonlyArray<readonly [string, string]> = [
  // Monterey; Sand City's SAND 17-Gold (2025-26); her Hudl profile names Monterey High School and the class of 2027.
  ['Della Daniels', 'Della Daniels-Rienecker'],
  // Saint Francis (Mountain View); MVVC G 15 Red (2025-26); her Hudl profile names Saint Francis and the class of 2029.
  ['Millie Young', 'Kamille Young'],
  // Saint Francis (Mountain View), class of 2028; Red Rock's 2025-26 roster as Genevieve: her NCSA and Hudl pages, filed
  // under her on the school's list, spell her Genevieve Casamento, and the Hudl page lists her Red Rock team.
  ['Vivi Casamento', 'Genevieve Casamento'],
  // San Mateo, class of 2028; UVA 16 Matt (2025-26) as Luella LaRochelle, the first half of her surname: her Hudl profile
  // names that team and San Mateo's varsity, and her claimed Prep Dig page San Mateo (the owner's word, 2026-12-14).
  ['Luella Larochelle-Tran', 'Luella LaRochelle'],
  // Burlingame, class of 2028; Academy North 16 National (2025-26) as Catarina Brione de Oliveira, her surname whole:
  // her own pages name Burlingame and the class of 2028 (2026-12-14, after Luella Larochelle-Tran).
  ['Catarina Brione', 'Catarina Brione de Oliveira'],
  // Westmont, class of 2027; Red Rock 17 Eric (2025-26) as Kai Oberhofer: her MaxPreps career (2u1npetfc0t) names her
  // Kai on the 2025-26 stat sheet and Lena on the 2026-27 roster (2026-12-14, the past rosters' read).
  ['Lena Oberhofer', 'Kai Oberhofer'],
  // Monterey, class of 2029; IMUA 15 National Veronica (2025-26) as Katelyn Gera: her MaxPreps career (66dr9mvkfb3sc)
  // names her Katy on Monterey's JV, and IMUA plays in Marina, next to Monterey (2026-12-14, the second web round).
  ['Katy Gera', 'Katelyn Gera'],
  // Saint Francis (Mountain View) JV, class of 2030; MVLA ECNL RL G2011/12 (2026-27) as Gabriela Basterra Ronda: a short
  // form of the first name and a second surname left out, each of which the rules read alone but not together. No page of
  // hers joins the two: it rests on a surname no other tracked school or kept club roster has, the class year, the
  // position (forward) and a schoolmate on the team (the owner's word, 2026-12-22).
  ['Gabi Basterra', 'Gabriela Basterra Ronda'],
];

/** The names (as `nameKey`s) a person has judged to be the same player as this one (`ONE_PLAYER_NAMES`). */
const judgedOneWith = (name: string): string[] => {
  const key = nameKey(name);
  return ONE_PLAYER_NAMES.flatMap(([a, b]) => (nameKey(a) === key ? [nameKey(b)] : nameKey(b) === key ? [nameKey(a)] : []));
};

/** "Delaney Kumer": the roster's two fields as one name. */
/**
 * Whether a club roster's `rosterName` is another form of a high school row's name (src/domain/clubs/clubs-schema.ts
 * `rosterName`): the same last word, and first names that are a nickname pair (src/domain/names/nicknames.ts), one the
 * start of the other ("Ben", "Benjamin"; three letters at least), or one spelling of the other (`respelled`). A middle
 * name on either side is not compared ("Ranvijay Abhimanyu Sinha" and "Ranvijay Sinha"); a second given name in
 * parentheses after the first is one of the first names (`givenNames`: "Aaron (Yaozeng) Huang", "Yaozeng Huang").
 * Or the same first name and a one-word last name respelled (`slipApart`: "Mikkel Palateo", "Mikkel Palattao"): a
 * school roster that corrects a surname's spelling must not leave a tie its club roster backs unbacked (2026-12-01).
 * Or a middle name gone by (`byMiddleName`: "Regina Stella Broshear", "Stella Broshear"; 2026-12-13).
 * Or a second surname left out (`bySecondSurname`: "Marlenne Monge Caceres", "Marlenne Monge"; 2026-12-13).
 * Or a pair a person has judged one player by name (`ONE_PLAYER_NAMES`), which no rule here reads as one.
 */
export function isAnotherFormOf(rowName: string, rosterName: string): boolean {
  if (judgedOneWith(rowName).includes(nameKey(rosterName))) return true;
  const row = nameTokens(rowName);
  const roster = nameTokens(rosterName);
  if (row.length < 2 || roster.length < 2) return false;
  // Two generations of a name are two people: "John Smith Jr." is never "John Smith Sr.", though either may be "John Smith".
  const [rowSuffix, rosterSuffix] = [generationOf(rowName), generationOf(rosterName)];
  if (rowSuffix !== null && rosterSuffix !== null && rowSuffix !== rosterSuffix) return false;
  if (surnameRespelled(withoutGeneration(rowName), withoutGeneration(rosterName))) return true;
  if (byMiddleName(nameWords(rowName), nameWords(rosterName))) return true;
  if (bySecondSurname(nameWords(rowName), nameWords(rosterName))) return true;
  if (!sameSurname(rowName, rosterName)) return false;
  return givenNames(rowName, row[0]).some((a) => givenNames(rosterName, roster[0]).some((b) => sameGivenName(a, b)));
}

/**
 * A name's words as it spaces them, each folded, the generation and anything that is no name ("(GK)", a grade) left
 * out: a hyphenated surname is one word here ("Smith-Jones"), where `nameTokens` reads two. What `byMiddleName` and
 * `bySecondSurname` count, so "Sam Smith-Jones" is never "Sam Smith" with a second surname left out.
 */
function nameWords(name: string): string[] {
  return withoutGeneration(name)
    .trim()
    .split(/\s+/)
    .map((w) => nameTokens(w).join('-'))
    .filter((w) => w !== '');
}

/**
 * One who goes by her middle name: one side is three words, the other its last two ("Regina Stella Broshear" on a
 * club roster, "Stella Broshear" on her school's; the owner's word, 2026-12-13). The words are compared as they are:
 * no nickname and no respelling, since the first name is already set aside.
 */
function byMiddleName(a: readonly string[], b: readonly string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length === 2 && long.length === 3 && short[0] === long[1] && short[1] === long[2];
}

/**
 * A second surname one side leaves out: one side is three words, the other its first two ("Marlenne Monge Caceres" on
 * a club roster, "Marlenne Monge" on her school's; 2026-12-13). The words are compared as they are.
 */
function bySecondSurname(a: readonly string[], b: readonly string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length === 2 && long.length === 3 && short[0] === long[0] && short[1] === long[1];
}

/**
 * The same first name and a one-word last name a slip of the pen apart ("Mikkel Palateo", "Mikkel Palattao"): the
 * weaker of `isAnotherFormOf`'s two cases, since two people can share a first name and have surnames that close
 * ("Isabella Cortes", "Isabella Porten"). Never true of the same surname.
 */
export function surnameRespelled(rowName: string, rosterName: string): boolean {
  const row = nameTokens(rowName);
  const roster = nameTokens(rosterName);
  return (
    oneWordSurname(rowName) && oneWordSurname(rosterName) && row.length === 2 && roster.length === 2 && row[0] === roster[0] && row[1] !== roster[1] && slipApart(row[1], roster[1])
  );
}

/** "Mikkel Palateo": a first name and one plain last word. Not "Sam O-Martin" (a compound surname is compared whole). */
function oneWordSurname(name: string): boolean {
  const words = name.trim().split(/\s+/);
  return words.length === 2 && /^[\p{L}'’]+$/u.test(words[1]);
}

function sameGivenName(a: string, b: string): boolean {
  if (a === b) return true;
  if (givenForms(a).has(b) || givenForms(b).has(a)) return true;
  if (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))) return true;
  return respelled(a, b);
}

/**
 * The first name, and a second given name the name itself gives in parentheses straight after it: "Aaron (Yaozeng)
 * Huang" is Aaron and Yaozeng, so a club roster's "Yaozeng Huang" is another form of it. Only one word, and only
 * there: "(GK)" or a parenthesised note anywhere else is not a name.
 */
function givenNames(name: string, first: string): string[] {
  const m = /^\s*\S+\s+(?:\(\s*([^()\s]+)\s*\)|"([^"\s]+)"|“([^“”\s]+)”)\s+\S/u.exec(name);
  const other = m ? nameTokens(m[1] ?? m[2] ?? m[3]) : [];
  return other.length === 1 && other[0] !== first ? [first, other[0]] : [first];
}

/**
 * The same last name, compared whole: a hyphenated surname is one word ("Gklaros-Stavropoulos" is never
 * "Papas-Stavropoulos"), and a space where the other has a hyphen changes nothing ("Gklaros Stavropoulos"). A middle
 * name one side gives and the other leaves out is the one difference allowed ("Ranvijay Abhimanyu Sinha", "Ranvijay
 * Sinha"): the side with one surname word must have the other side's last word.
 */
function sameSurname(rowName: string, rosterName: string): boolean {
  const [a, b] = [surnameWords(rowName), surnameWords(rosterName)];
  if (a.length === 0 || b.length === 0) return false;
  if (nameKey(a.join(' ')) === nameKey(b.join(' '))) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length === 1 && long.length > 1 && nameKey(short[0]) === nameKey(long.at(-1)!);
}

/**
 * Every word after the first that has a letter in it: the surname, and any middle name before it. A generational
 * suffix after it ("Jr.", "Sr", "II" to "IV") is not part of the surname: Hollister's "Rudy Lopez Jr." is the
 * "Rudy Lopez" of his club's roster (2026-12-12).
 */
const surnameWords = (name: string): string[] => {
  const words = name.trim().split(/\s+/).slice(1).filter((w) => nameKey(w) !== '');
  return words.length > 1 && GENERATIONAL.test(words.at(-1)!) ? words.slice(0, -1) : words;
};

const GENERATIONAL = /^(jr|sr|ii|iii|iv)\.?,?$/i;

/** A name's generational suffix ("jr", "iii"), when its last word after the surname is one; else null. */
function generationOf(name: string): string | null {
  const words = name.trim().split(/\s+/);
  const last = words.at(-1)!;
  return words.length > 2 && GENERATIONAL.test(last) ? last.replace(/[.,]/g, '').toLowerCase() : null;
}

/** The name without its generational suffix: "Mikkel Palateo Jr." is "Mikkel Palateo" (surnameRespelled reads two words). */
function withoutGeneration(name: string): string {
  return generationOf(name) === null ? name : name.trim().split(/\s+/).slice(0, -1).join(' ');
}

/**
 * The keys two names must share one of for `isAnotherFormOf` to hold, so that a comparison need not try every
 * pair: the first name (a surname respelled keeps it), the whole surname, and its last word (a middle name left
 * out). A superset, but for a judged pair (`ONE_PLAYER_NAMES`), looked up by itself: `isAnotherFormOf` still decides.
 */
function formKeys(name: string): { first: string | null; surname: string; last: string } {
  const words = surnameWords(name);
  return { first: nameTokens(name)[0] ?? null, surname: nameKey(words.join(' ')), last: nameKey(words.at(-1) ?? '') };
}

/**
 * One spelling of a first name for another: a letter doubled or dropped ("Viviana", "Vivianna"; "Citlaly", "Citaly")
 * or one vowel for another ("Garren", "Gerren"), in names of five letters or more. Two names one consonant apart are
 * two names ("Rylan", "Dylan"; "Gigi", "Gina"), and so are two letters apart ("Olivia", "Alicia").
 */
function respelled(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || editDistance(a, b) !== 1) return false;
  if (a.length !== b.length) return true;
  const i = [...a].findIndex((c, k) => c !== b[k]);
  return /[aeiouy]/.test(a[i]) && /[aeiouy]/.test(b[i]);
}

export const rosterName = (p: Pick<ClubRosterPlayer, 'firstName' | 'lastName'>): string => `${p.firstName} ${p.lastName}`.trim();

/** What a sport changes in the comparison. */
export interface ClubRosterCompareOptions {
  /**
   * Rule 5: whether a club in this region is near enough to the row's school. Default: the club is in
   * LOCAL_REGIONS (the Bay Area and the Central Coast: soccer's, basketball's and volleyball's).
   */
  isLocal?: (region: ClubRegion, row: SchoolRow) => boolean;
}

/**
 * Every high school row a roster row shares a name with, and what the league-roster rule makes of it
 * (see the header): one entry per row and tier that has a roster row under the name, or, when it has none,
 * under another form of the name (`nameForm: 'other'`). `clubs` is the
 * clubs file the ties are read from, as src/store/clubs/clubs.ts serves it: a varsity row's in `affiliations`, a JV row's in
 * `jvAffiliations`.
 */
export function compareClubRosters(
  file: ClubRostersFile,
  rows: readonly SchoolRow[],
  clubs: Pick<ClubsView, 'clubs' | 'affiliations'> & Partial<Pick<ClubsView, 'jvAffiliations' | 'notSame'>>,
  options: ClubRosterCompareOptions = {},
): CompareRow[] {
  const isLocal = options.isLocal ?? ((region: ClubRegion) => LOCAL_REGIONS.includes(region));
  // Roster rows a person has decided are not a player (clubs.json `notSame`): never hers, under any form of the name.
  const notSame = new Set((clubs.notSame ?? []).map((n) => `${n.playerId}\n${n.url}\n${nameKey(n.rosterName)}`));
  const ruledOut = (r: SchoolRow, h: RosterHit): boolean =>
    r.playerId !== null && notSame.has(`${r.playerId}\n${h.team.url}\n${nameKey(rosterName(h.player))}`);
  const keptPages = new Set(file.teams.map((t) => t.url));
  // A page beneath a kept directory page is the roster's too (a player's own page in a club directory), not another page's word.
  const keptDirectories = [...keptPages].filter((url) => url.endsWith('/'));
  const byName = new Map<string, RosterHit[]>();
  for (const team of file.teams) {
    if (team.supersededBy !== undefined) continue; // its Hudl roster is compared instead
    const club = file.clubSlugs[clubKey(team)] ?? null;
    for (const player of team.players) {
      const key = nameKey(rosterName(player));
      if (key === '') continue;
      byName.set(key, [...(byName.get(key) ?? []), { team, player, club }]);
    }
  }
  const schoolsByName = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = nameKey(r.fullName);
    schoolsByName.set(key, (schoolsByName.get(key) ?? new Set()).add(r.teamSlug));
  }
  const regionOf = new Map(clubs.clubs.map((c) => [c.slug, c.region]));
  // 'linked' only when the tie cites one of the rosters this match rests on: a tie citing a club's ECNL
  // roster does not make its GA match linked, nor the other way round.
  const tiesOf = (r: SchoolRow) =>
    r.playerId === null
      ? []
      : (r.level === 'jv' ? (clubs.jvAffiliations ?? []) : clubs.affiliations).filter((a) => a.teamSlug === r.teamSlug && a.playerId === r.playerId);
  // A tie cites a roster when a source is one of its pages, whatever kind the source is given (a field hockey
  // club's own roster page is a `club-site` or `sportsrecruits` source).
  const tieOf = (r: SchoolRow, club: string, agreeing: readonly RosterHit[]): TieState => {
    const tie = tiesOf(r).find((a) => a.club === club);
    if (!tie) return 'new';
    const pages = new Set(agreeing.map((h) => h.team.url));
    // A club's directory lists each player with a page of her own beneath it (RUSH's player directory): a tie
    // that cites her page there cites the roster (2026-12-06). Her own page only: the one whose address ends in
    // the name the roster lists her under, so another player's page or any other page beneath the directory does not.
    const cites = (url: string) => pages.has(url) || agreeing.some((h) => pageBeneath(url, h.team.url) && lastSegment(url) === nameTokens(rosterName(h.player)).join('-'));
    return tie.sources.some((s) => cites(s.url)) ? 'linked' : 'tie-without-roster';
  };
  // A team's birth years: a GotSport team's own; for a row with no class year on another team, the team's
  // own (Hudl's) or its name's (ECNL's).
  const birthYearsOf = (h: RosterHit): readonly number[] | null =>
    teamTier(h.team) === 'birth-years'
      ? h.team.birthYears!
      : h.player.gradYear === null
        ? (h.team.birthYears ?? birthYearsFromTeamName(h.team.teamName))
        : null;
  const agrees = (h: RosterHit, classYear: number): boolean => {
    if (teamTier(h.team) === 'class-year' && h.player.gradYear !== null) return h.player.gradYear === classYear;
    if (h.team.classYears !== undefined) {
      if (h.team.classYears.includes(classYear)) return true;
      // A TM2Sign team's age group also admits a player playing up on it, as USA Volleyball allows: up to two classes
      // younger than the age group's own (src/ingest/player-registry/club-people.ts `classesOfDivision`, the rule club people and
      // the club lists are read by). Never an older one: a player may not play down. The owner's decision of
      // 2026-12-14 (Washington's Samira Zamora Espinoza, class of 2028, on SF Tremors' 2025-26 17s).
      const season = clubSeasonOf(file, h.team);
      const admits = season === null ? null : classesOfDivision(season, h.team.division);
      return admits !== null && h.team.classYears.length > 0 && classYear > Math.max(...h.team.classYears) && classYear <= admits.last;
    }
    const years = birthYearsOf(h);
    return years !== null && birthYearsAdmit(years, classYear);
  };
  // Rule 4 counts clubs as clubs.json does: hits mapped to one record are one club whatever their league
  // ids; an unmapped hit is its own club, by its league key, so two unknown clubs still count as two.
  const clubOf = (h: RosterHit): string => (h.club !== null ? `slug:${h.club}` : `key:${clubKey(h.team)}`);

  const season = seasonClassYears(file.season);
  const out: CompareRow[] = [];

  // Another form of the name: the roster rows a row's name is another form of, found through the keys the two
  // names must share (`formKeys`). A roster row under some tracked row's own name is that row's and is never
  // offered to another at the same school; at another school it is a name at two schools.
  const index = { first: new Map<string, RosterHit[]>(), surname: new Map<string, RosterHit[]>(), last: new Map<string, RosterHit[]>() };
  const put = (m: Map<string, RosterHit[]>, k: string | null, h: RosterHit) => {
    if (k !== null && k !== '') m.set(k, [...(m.get(k) ?? []), h]);
  };
  for (const hits of byName.values()) {
    for (const h of hits) {
      const k = formKeys(rosterName(h.player));
      put(index.first, k.first, h);
      put(index.surname, k.surname, h);
      put(index.last, k.last, h);
    }
  }
  const otherForms = (row: SchoolRow): RosterHit[] => {
    const key = nameKey(row.fullName);
    if (key === '') return [];
    const k = formKeys(row.fullName);
    const candidates = new Set([
      ...(k.first === null ? [] : (index.first.get(k.first) ?? [])),
      ...(index.surname.get(k.surname) ?? []),
      ...(index.last.get(k.surname) ?? []),
      ...(index.surname.get(k.last) ?? []),
      // A judged pair need share no key ("Gabi Basterra", "Gabriela Basterra Ronda").
      ...judgedOneWith(row.fullName).flatMap((judged) => byName.get(judged) ?? []),
    ]);
    return [...candidates].filter((h) => nameKey(rosterName(h.player)) !== key && !ruledOut(row, h) && (isAnotherFormOf(row.fullName, rosterName(h.player)) || (row.shownName !== undefined && isAnotherFormOf(row.shownName, rosterName(h.player)))));
  };
  // Who a roster row is another form of. A row that shares its surname (a nickname, a spelling of the first
  // name, a middle name) comes before one that shares only the first name and has a surname a slip apart: where
  // a roster row has both, the second kind is dropped ("Isabella Porten" is Bella Porten's, not Isabella Cortes').
  const claims = new Map<RosterHit, SchoolRow[]>();
  for (const row of rows) {
    for (const h of otherForms(row)) {
      if (!schoolsByName.get(nameKey(rosterName(h.player)))?.has(row.teamSlug)) claims.set(h, [...(claims.get(h) ?? []), row]);
    }
  }
  const otherOf = new Map<SchoolRow, RosterHit[]>();
  /** The schools whose rows a roster row is another form of. */
  const claimedBy = new Map<RosterHit, Set<string>>();
  for (const [h, claimants] of claims) {
    const bySurname = claimants.filter((r) => !surnameRespelled(r.fullName, rosterName(h.player)));
    const kept = bySurname.length > 0 ? bySurname : claimants;
    claimedBy.set(h, new Set(kept.map((r) => r.teamSlug)));
    for (const r of kept) otherOf.set(r, [...(otherOf.get(r) ?? []), h]);
  }

  const judge = (row: SchoolRow, tier: CompareTier, nameForm: NameForm, all: RosterHit[]): void => {
    const key = nameKey(row.fullName);
    let classYear: number | null = null;
    let classYearFrom: ClassYearFrom | null = null;
    const result = (outcome: CompareOutcome, hits: RosterHit[] = all, tie: TieState | null = null, setAside: RosterHit[] = []) =>
      out.push({ row, tier, nameForm, outcome, classYear, classYearFrom, hits, tie, setAside });
    // Rule 3. Under another form of the name, the roster's own name must be on no other school's rows either,
    // nor the roster row another form of one.
    const elsewhere =
      nameForm === 'other' &&
      all.some((h) => (schoolsByName.get(nameKey(rosterName(h.player)))?.size ?? 0) > 0 || (claimedBy.get(h)?.size ?? 0) > 1);
    if ((schoolsByName.get(key)?.size ?? 0) > 1 || elsewhere) {
      result('name-at-two-schools');
      return;
    }
    const stated = [...new Set(row.statedClassYears ?? [])];
    if (row.classYear !== null) [classYear, classYearFrom] = [row.classYear, 'grade'];
    else if (stated.length === 1) [classYear, classYearFrom] = [stated[0], 'profile'];
    else if (stated.length === 0 && tier === 'class-year' && nameForm === 'same') {
      const fromRoster = classYearFromRoster(all);
      if (fromRoster !== null) [classYear, classYearFrom] = [fromRoster, 'roster'];
    }
    if (classYear === null) {
      result('no-grade');
      return;
    }
    const year = classYear;
    const inSeason = year >= season.first && year <= season.last;
    if (stated.some((y) => y !== year) || (classYearFrom === 'roster' && !inSeason)) {
      result('class-year-differs');
      return;
    }
    const agreeing = all.filter((h) => agrees(h, year));
    if (agreeing.length === 0) {
      result(
        all.every((h) => birthYearsOf(h) === null && h.player.gradYear === null && h.team.classYears === undefined) ? 'no-class-year' : 'class-year-differs',
      );
      return;
    }
    let kept = agreeing;
    let setAside: RosterHit[] = [];
    // Where the file holds two club seasons, the latest season's rows are the ones compared.
    const seasons = [...new Set(agreeing.map((h) => clubSeasonOf(file, h.team)))];
    if (seasons.length > 1 && seasons.every((x) => x !== null)) {
      const latest = (seasons as string[]).sort().at(-1)!;
      kept = agreeing.filter((h) => clubSeasonOf(file, h.team) === latest);
      setAside = agreeing.filter((h) => clubSeasonOf(file, h.team) !== latest);
    }
    if (new Set(kept.map(clubOf)).size > 1) {
      // Rule 4's second case: exactly one of the clubs is tied by a page other than a league roster. The
      // class-year tier only: its rosters (ECNL's, Hudl's) are this season's, where a GotSport roster is
      // undated and keeps players a team once carried, so a second club there says nothing about which is
      // current.
      if (tier !== 'class-year') {
        result('several-clubs', kept);
        return;
      }
      const byOtherPage = new Set(
        tiesOf(row)
          .filter((a) => a.sources.some((s) => s.kind !== LEAGUE_ROSTER_KIND && !keptPages.has(s.url) && !keptDirectories.some((page) => pageBeneath(s.url, page))))
          .map((a) => `slug:${a.club}`),
      );
      const picked = [...new Set(kept.map(clubOf))].filter((c) => byOtherPage.has(c));
      if (picked.length !== 1) {
        result('several-clubs', kept);
        return;
      }
      setAside = [...setAside, ...kept.filter((h) => clubOf(h) !== picked[0])];
      kept = kept.filter((h) => clubOf(h) === picked[0]);
    }
    const club = kept[0].club;
    const region = club === null ? undefined : regionOf.get(club);
    if (club === null || region === undefined) result('no-club-record', kept);
    else if (!isLocal(region, row)) result('club-elsewhere', kept);
    else result('match', kept, tieOf(row, club, kept), setAside);
  };

  for (const row of rows) {
    const key = nameKey(row.fullName);
    const named = key === '' ? [] : (byName.get(key) ?? []).filter((h) => !ruledOut(row, h));
    const other = otherOf.get(row) ?? [];
    for (const tier of ['class-year', 'birth-years'] as const) {
      const same = named.filter((h) => teamTier(h.team) === tier);
      if (same.length > 0) {
        judge(row, tier, 'same', same);
        continue;
      }
      // Only a row with no roster row under its own name in the tier is compared under another form of it.
      const forms = other.filter((h) => teamTier(h.team) === tier);
      if (forms.length > 0) judge(row, tier, 'other', forms);
    }
  }
  return out;
}
