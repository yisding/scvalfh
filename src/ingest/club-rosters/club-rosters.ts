/**
 * The contract of data/<sport>/club-rosters.json: a kept copy of the public rosters of the club teams a sport's high
 * school players also play for.
 *
 * The copy exists so that a school's roster can be compared the day it is posted, without reading the leagues' pages
 * again (compare-club-rosters.ts holds the rule). It names players who are on no tracked roster, so no page imports
 * this module or shows the copy, with one exception: volleyball's club team pages list a team's roster, read by the
 * narrow contract of src/store/clubs/league-rosters.ts.
 *
 * Each source gives something else, and the address of a team's page says which source it is (`rosterSource`): a class
 * year a player (ECNL on Athlete One, Hudl, SportsRecruits, The Passport), the team's birth years (Girls Academy on
 * GotSport), or a name only on a team whose age group admits known classes (the NCVA on TM2Sign, Circuit Stats).
 */

import { z } from 'zod';

import { slugId } from '../../core/schema-primitives';
import { rosterTeamId } from '../../domain/clubs/tm2-roster-address';

/** The kind an affiliation source built from the kept copy carries (src/domain/clubs/clubs-schema.ts CLUB_SOURCE_KINDS). */
export const LEAGUE_ROSTER_KIND = 'league-roster';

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
     * class below it, docs/people/club-rosters.md, "Club rosters in the other sports"); its rows are compared on these. On a TM2Sign team whose own classes have all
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

/** The key clubSlugs maps a team's club by: GotSport's and Hudl's club ids are their own series, apart from Athlete One's. */
export const clubKey = (team: Pick<ClubRosterTeam, 'clubId' | 'url'>): string => {
  const source = rosterSource(team);
  return source === 'athleteone' ? String(team.clubId) : `${source}-${team.clubId}`;
};

/** The club season a team's league is for (`leagues[].clubSeason`), or null where the file gives none. */
export const clubSeasonOf = (file: Pick<ClubRostersFile, 'leagues'>, team: Pick<ClubRosterTeam, 'league'>): string | null =>
  file.leagues.find((l) => l.id === team.league)?.clubSeason ?? null;

export const rosterName = (p: Pick<ClubRosterPlayer, 'firstName' | 'lastName'>): string => `${p.firstName} ${p.lastName}`.trim();
