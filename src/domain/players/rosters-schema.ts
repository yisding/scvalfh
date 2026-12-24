/**
 * The Zod contract for data/field-hockey/rosters.json — every registry team's MaxPreps roster, all nine leagues and the five independents
 * (SPEC §1.1j). Slugs, team ids and divisions are checked against the 102-team registry.
 *
 * Separate from src/store/players/rosters.ts (the read API, which imports the file) so scripts/refresh/fetch-rosters.ts
 * can validate what it is about to write without importing what it is about to overwrite — the
 * same split as src/domain/snapshot/snapshot-schema.ts / src/store/season/snapshot.ts.
 *
 * Invariants:
 *   1. exactly one team per registry team (102), unique slugs, each with its registry id and division
 *   2. grade and its label are set together or null together, and agree
 *   3. position is exactly positions joined with ", " (what MaxPreps' table prints)
 *   4. height and heightInches are set together or null together
 *   5. a team's status says what its players[] are: read this run, empty upstream, carried forward
 *      from the previous file after a failure, nothing at all after a failure, or nothing yet
 *      because no run has covered the team ('pending')
 *   6. counts are recomputed from the rows, never trusted from the file
 */

import { z } from 'zod';

import { COMMIT_SPORTS } from './commits-schema';
import { ALL_DIVISIONS } from '../../catalog/leagues/leagues';
import { dateKey, httpUrl, httpsUrl, playerId, slugId } from '../../core/schema-primitives';
import { SPORT_ID } from '../../catalog/sports/current';
import { contentKey } from '../../core/stable-json';
import { TEAMS, getTeamBySlug } from '../../catalog/teams/teams';

/** Rosters cover every registry team, all nine leagues and the five independents: one entry per team of TEAMS. */
const ROSTER_SLUGS: ReadonlySet<string> = new Set(TEAMS.map((t) => t.slug));
const ROSTER_DIVISIONS: ReadonlySet<string> = new Set(ALL_DIVISIONS.map((d) => d.id));
/** How many teams a rosters file holds: TEAMS.length (102). */
export const ROSTER_TEAM_COUNT = ROSTER_SLUGS.size;

const teamSlug = slugId.refine((slug) => ROSTER_SLUGS.has(slug), 'not a registry team slug');

const division = slugId.refine((d) => ROSTER_DIVISIONS.has(d), 'not a registry division');

/** A team entry must carry its own registry id and division, not another team's. */
function agreesWithRegistry(t: { slug: string; teamId: string; division: string }): boolean {
  const team = getTeamBySlug(t.slug);
  return team !== undefined && team.id === t.teamId && team.division === t.division;
}

export const GRADE_CLASSES = ['Fr.', 'So.', 'Jr.', 'Sr.'] as const;

export const RosterPlayerSchema = z
  .object({
    /** MaxPreps per-season athlete GUID: a returning player gets a new one each year. */
    athleteId: z.string().min(1).nullable(),
    /** MaxPreps per-season roster-membership GUID. */
    rosterId: z.string().min(1).nullable(),
    /** MaxPreps' stable person id, the same across seasons. */
    careerProfileId: z.string().min(1).nullable(),
    /** The `?careerid=` short key in the career URL: the public identifier in links. */
    careerId: z.string().min(1).nullable(),
    firstName: z.string().min(1).nullable(),
    lastName: z.string().min(1).nullable(),
    /** As the table prints it. Never empty. */
    fullName: z.string().min(1),
    /** A string on purpose: "00" and "21/88" occur. null when blank. */
    jersey: z.string().min(1).nullable(),
    /** 9–12, or null when the coach left it blank. */
    grade: z.number().int().min(9).max(12).nullable(),
    /** "Sr." / "Jr." / "So." / "Fr.", or null: always in step with `grade`. */
    gradeClass: z.enum(GRADE_CLASSES).nullable(),
    /** position1..3 in order, blanks dropped (F / M / D / G observed). */
    positions: z.array(z.string().min(1)),
    /** `positions` joined with ", ": exactly the table's Position cell; null when blank. */
    position: z.string().min(1).nullable(),
    /** `5'7"`, as MaxPreps prints it; null when heightFeet is blank. */
    height: z.string().regex(/^\d'\d{1,2}"$/, 'expected feet\'inches"').nullable(),
    /** Total inches, or null. */
    heightInches: z.number().int().min(1).nullable(),
    isCaptain: z.boolean(),
    careerUrl: httpUrl.nullable(),
    /** When the row was created on MaxPreps (naive local time). */
    createdOn: z.string().nullable(),
  })
  .refine(
    (p) => (p.grade === null) === (p.gradeClass === null),
    'grade and gradeClass must be set together',
  )
  .refine(
    (p) => p.grade === null || GRADE_CLASSES[p.grade - 9] === p.gradeClass,
    'grade and gradeClass disagree',
  )
  .refine(
    (p) => (p.positions.length ? p.positions.join(', ') : null) === p.position,
    'position must be positions joined with ", "',
  )
  .refine(
    (p) => (p.height === null) === (p.heightInches === null),
    'height and heightInches must be set together',
  );

export const TeamRosterStatus = z.enum(['ok', 'empty', 'carried-forward', 'error', 'pending']);

export const TeamRosterSchema = z
  .object({
    slug: teamSlug,
    /** The registry id (src/catalog/teams/teams.ts) — the join key to the snapshot. */
    teamId: z.string().min(1),
    /** The GUID the page itself reports; null when the page was not read. */
    maxprepsTeamId: z.string().min(1).nullable(),
    name: z.string().min(1),
    division,
    rosterUrl: httpUrl.nullable(),
    /**
     * ok              rows were read from the page this run
     * empty           the page was read and MaxPreps publishes no athletes
     * carried-forward this run failed for this team; players[] are the previous file's rows
     * error           this run failed and there was nothing to carry forward
     * pending         no run has covered this team yet (a league left out of a `--leagues` run, or
     *                 a team added to the registry since the file was built): nothing was
     *                 fetched, so nothing is claimed — not even "MaxPreps has no players"
     */
    status: TeamRosterStatus,
    /** MaxPreps' own count (excludes soft-deleted rows); null when no page was ever read. */
    athleteCount: z.number().int().min(0).nullable(),
    staffCount: z.number().int().min(0).nullable(),
    players: z.array(RosterPlayerSchema),
    /** Soft-deleted rows dropped by the parser. */
    deletedRows: z.number().int().min(0),
    warnings: z.array(z.string()),
    /** When THESE rows were read — older than the file's stamp when carried forward. */
    fetchedAt: z.string().nullable(),
    error: z.string().nullable(),
  })
  .refine((t) => t.status !== 'ok' || t.players.length > 0, 'status ok needs players')
  .refine((t) => t.status !== 'empty' || t.players.length === 0, 'status empty cannot have players')
  .refine((t) => t.status !== 'error' || t.players.length === 0, 'status error cannot have players')
  .refine((t) => t.status !== 'pending' || t.players.length === 0, 'status pending cannot have players')
  .refine(
    (t) => t.status !== 'pending' || (t.fetchedAt === null && t.maxprepsTeamId === null),
    'status pending means nothing was read: no fetchedAt, no page id',
  )
  .refine(agreesWithRegistry, 'teamId or division is not the registry team\'s')
  .refine(
    (t) => (t.status === 'carried-forward' || t.status === 'error') === (t.error !== null),
    'error is set exactly when the fetch failed',
  )
  .refine(
    (t) => (t.status === 'ok' || t.status === 'empty' || t.status === 'carried-forward') === (t.athleteCount !== null),
    'athleteCount is set exactly when a page was read (this run, or the one a carried-forward team keeps)',
  );

export const RosterCountsSchema = z.object({
  teams: z.number().int(),
  players: z.number().int(),
  withGrade: z.number().int(),
  withPosition: z.number().int(),
  withJersey: z.number().int(),
  withHeight: z.number().int(),
  captains: z.number().int(),
  /** Teams whose status is carried-forward or error. */
  errors: z.number().int(),
});

const RostersShape = z.object({
  season: z.string().min(1),
  /** ISO UTC, when the run started. */
  fetchedAt: z.string().min(1),
  source: z.object({
    id: z.literal('maxpreps-html'),
    builtBy: z.string().min(1),
    notes: z.array(z.string()),
  }),
  teams: z.array(TeamRosterSchema),
  counts: RosterCountsSchema,
});

/**
 * Any rosters file whose teams are valid, unique and correctly counted — possibly not every
 * registry team. This is how scripts/refresh/fetch-rosters.ts reads the PREVIOUS file: one written before
 * the other leagues were added (15 SCVAL teams), or before a team joined the registry, still
 * supplies the rows a failed team carries forward. The file the site loads is RostersSchema.
 */
export const RostersPartialSchema = RostersShape
  .refine((r) => new Set(r.teams.map((t) => t.slug)).size === r.teams.length, 'team slugs are not unique')
  .refine((r) => {
    const c = countRosters(r.teams);
    return (Object.keys(c) as Array<keyof typeof c>).every((k) => c[k] === r.counts[k]);
  }, 'counts do not match the rows');

/** The file the site loads: exactly one entry per registry team. */
export const RostersSchema = RostersPartialSchema.refine(
  (r) => r.teams.length === ROSTER_TEAM_COUNT,
  `expected one entry per registry team (${ROSTER_TEAM_COUNT})`,
);

export type RosterPlayer = z.infer<typeof RosterPlayerSchema>;
export type TeamRoster = z.infer<typeof TeamRosterSchema>;
export type RosterCounts = z.infer<typeof RosterCountsSchema>;
export type Rosters = z.infer<typeof RostersSchema>;

// ---------------------------------------------------------------- the enrichment overlay

/**
 * data/field-hockey/rosters-enrichment.json — what OTHER public sources add to the MaxPreps rosters, each record
 * joined to its row on team slug + MaxPreps athleteId (SPEC §1.1j), or, once MaxPreps has reissued or respelled
 * that row, to the row its person (`playerId`) is on (src/ingest/player-registry/overlay-join.ts).
 *
 * It is an overlay, never a replacement. The three rules, enforced by src/store/players/rosters.ts at load time:
 *   1. a value is filled only where MaxPreps has null for that field
 *   2. where a source disagrees with MaxPreps, MaxPreps stays and the disagreement is recorded
 *   3. every filled value names its source URL, its kind and a confidence
 * It also carries links to players' own recruiting profiles (PlayerProfileSchema below), which
 * fill no field: they sit beside the row, and a class year they state must agree with its grade.
 */

export const ENRICHMENT_KINDS = [
  /** an official school athletics site (roster page or player profile) */
  'school-site',
  /** an official school roster PDF */
  'school-pdf',
  /** a school newspaper or similar public article */
  'news',
  /** MaxPreps' own JV roster page for the same career id */
  'maxpreps-jv',
  /** a dated class year on a MaxPreps career page plus the years elapsed */
  'maxpreps-career',
  /** a MaxPreps team home page (coach names) */
  'maxpreps-team',
  /** the team's own page on Hudl, kept by its coaches: its roster and the players' profiles */
  'hudl',
] as const;
const enrichmentKind = z.enum(ENRICHMENT_KINDS);

/**
 * The kinds a recorded conflict may cite: every enrichment kind, and two that may only ever say a
 * value disagrees — never fill one, nor list a team's sources. Both name a page about one player that
 * states a class year, which is how a stale MaxPreps grade shows (`rosterBehind` below).
 */
export const CONFLICT_KINDS = [
  ...ENRICHMENT_KINDS,
  /** a player's own recruiting profile: NCSA, SportsRecruits, FieldLevel, Captain U or the like (a Hudl profile is `hudl`) */
  'recruiting-profile',
  /** a scouting or recruiting-news service's page for the player: Prep Hoops, On3 and the like */
  'scouting-site',
] as const;
const conflictKind = z.enum(CONFLICT_KINDS);

/**
 * high   an official 2026-27 school roster, or MaxPreps' own data for the same career
 * medium a school-site profile field that is not season-dated, a school-paper statement, or a
 *        derived grade
 * low    a profile field not tied to the season at all
 */
const confidence = z.enum(['high', 'medium', 'low']);

const sourced = {
  kind: enrichmentKind,
  source: httpUrl,
  confidence,
  note: z.string().min(1).nullable(),
};

export const EnrichedGradeSchema = z.object({
  value: z.number().int().min(9).max(12),
  /** true when computed from a class year on another season, not read for this one. */
  derived: z.boolean(),
  ...sourced,
});

/**
 * A name for a row MaxPreps names nobody on: its stat-entry stand-in, "Player #11"
 * (src/domain/names/placeholder-name.ts), which another source ties to a player by the same number on the
 * same team this season. Never a second spelling of a name MaxPreps has (that is `sourceName`).
 */
export const EnrichedNameSchema = z
  .object({
    /** As the source spells it: "Grace Gnagne". */
    value: z.string().min(1),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    ...sourced,
  })
  .refine((n) => n.value === `${n.firstName} ${n.lastName}`, 'value must be firstName and lastName joined with a space');

export const EnrichedPositionsSchema = z.object({
  value: z.array(z.string().min(1)).min(1),
  ...sourced,
});

export const EnrichedJerseySchema = z.object({
  value: z.string().min(1),
  ...sourced,
});

export const EnrichedHeightSchema = z
  .object({
    value: z.string().regex(/^\d'\d{1,2}"$/, 'expected feet\'inches"'),
    inches: z.number().int().min(1),
    ...sourced,
  })
  .refine((h) => {
    const m = /^(\d)'(\d{1,2})"$/.exec(h.value);
    return !!m && Number(m[1]) * 12 + Number(m[2]) === h.inches;
  }, 'inches must agree with value');

/**
 * A player's own recruiting page: a profile the athlete (or their family) published for college
 * coaches — NCSA, SportsRecruits, FieldLevel, Hudl, Captain U, MAX Field Hockey, a claimed PrepSoccer or Prep Hoops
 * page, a TopDrawerSoccer page the player has filled in, a SoccerWire player page, or a personal recruiting site.
 * Social media, news stories and team rosters are not profiles.
 *
 * Linked only when the page (or, for NCSA, whose pages are behind a bot wall, the search result
 * for it) names this player and a sport, and either this school, or a class year that agrees with
 * the roster grade together with a hometown in the school's half of California. A stated graduation
 * year must agree with the grade the roster shows: src/store/players/rosters.ts checks that at load time.
 * A row with no grade (since 2026-11-25, owner's decision) takes a page whose class year is any high
 * school class this season, with the school, a hometown in its own area, or the club the player is tied
 * to standing in for the grade; tests/operations/ungraded-profiles.test.ts holds the class-year part.
 *
 * Field hockey profiles came first and carry no `sport`; since 2026-10-12 a profile in any other
 * sport is linked too (a lacrosse or softball profile is often the one a player keeps up), and
 * names its sport. A player may have several profiles on one platform in a sport (data/player-accounts.json, owner
 * decision 2026-12-15): her primary page comes first.
 *
 * `maxpreps` (since 2026-10-13) is the row's own MaxPreps career page, linked only where the player
 * or a parent has claimed it (the page's `isClaimed`): an unclaimed one is just the roster MaxPreps
 * keeps for every player. It needs no name match, being the page the row comes from, so
 * src/store/players/rosters.ts checks at load that its URL is the row's `careerUrl`. One page covers every sport,
 * so it carries no `sport`.
 *
 * `maxfh` (since 2026-11-16) is a MAX Field Hockey athlete page (`maxfh.longstreth.com/athlete/?Athlete_ID=…`):
 * the site's player directory, a profile per player with class year, position, hometown, high school, club
 * and college commitment, which the player can claim and keep up. It is a field hockey page: in the field hockey
 * build it names no sport, in any other it names `field-hockey`.
 *
 * `prepsoccer` (since 2026-12-03, owner decision) is a PrepSoccer player page (`prepsoccer.com/player/<slug>/`),
 * linked only where the page itself says the player has claimed it ("Player Claimed: This player is currently
 * claimed"). PrepSoccer is a scouting site and writes a page for any player it covers, so an unclaimed page is the
 * site's and stays a club-tie and commitment source only; a claimed one is the player's to keep up, as a claimed
 * MaxPreps page is. It is a soccer page: in the soccer build it names no sport, in any other it names `soccer`.
 *
 * `prephoops` (since 2026-12-13, owner decision) is the same for Prep Hoops, PrepSoccer's basketball sister site: a
 * player page (`prephoops.com/player/<slug>/`) linked only where it reads "Player Claimed: This player is currently
 * claimed". The slug is the site's own and not always the name the page shows (Damian Arellano's page is at
 * `damien-arellano`), so the URL is kept as the site serves it. It is a basketball page: in the basketball build it
 * names no sport, in any other it names `basketball`.
 *
 * `prepdig` (since 2026-12-14, owner decision: "Link all the recruiting pages you can find for the players") is the same
 * for Prep Dig, the network's volleyball site: a player page (`prepdig.com/player/<slug>/`) linked only where it reads
 * "Player Claimed: This player is currently claimed". It is a volleyball page: in the volleyball build it names no
 * sport, in any other it names `volleyball`.
 *
 * `topdrawersoccer` (since 2026-12-19, owner decision) is a TopDrawerSoccer player page
 * (`www.topdrawersoccer.com/club-player-profile/<slug>/pid-<id>`). TopDrawerSoccer writes a page for any player it
 * covers and shows no claimed mark (every page offers "Update Profile"), so a page is linked only where it carries
 * something the player or family put there: a "Follow" link to the player's own social account, the line "This
 * player has enabled contact info sharing to verified college coaches", or a profile photo. Its note names which.
 * Its "Verified signing" check is about the commitment, not the page, and counts for nothing here.
 *
 * `soccerwire` (since 2026-12-19, owner decision) is a SoccerWire player page (`www.soccerwire.com/player/<slug>/`).
 * SoccerWire has no claimed mark because it needs none: a player page is a listing the family buys and fills in
 * (Basic, Featured or Featured PLUS) and keeps up through SoccerWire's free update form, so every one is the player's
 * own. Its commitment tracker and monthly lists stay sources, not profiles.
 *
 * Both are soccer pages: in the soccer build they name no sport, in any other they name `soccer`.
 */
export const PROFILE_PLATFORMS = [
  'ncsa',
  'sportsrecruits',
  'fieldlevel',
  'hudl',
  'captainu',
  /** a MAX Field Hockey athlete page (maxfh.longstreth.com) */
  'maxfh',
  /** a PrepSoccer player page (prepsoccer.com) the player has claimed */
  'prepsoccer',
  /** a Prep Hoops player page (prephoops.com) the player has claimed */
  'prephoops',
  /** a Prep Dig player page (prepdig.com) the player has claimed */
  'prepdig',
  /** a TopDrawerSoccer player page (topdrawersoccer.com) the player or family has filled in */
  'topdrawersoccer',
  /** a SoccerWire player page (soccerwire.com): a listing the family publishes */
  'soccerwire',
  /** the row's own MaxPreps career page, once the player or a parent has claimed it */
  'maxpreps',
  /** a site built for this one athlete, on any host */
  'personal',
] as const;
export type ProfilePlatform = (typeof PROFILE_PLATFORMS)[number];

/** Where each platform's profiles live; a URL on any other host is refused. */
export const PROFILE_HOSTS: Record<Exclude<ProfilePlatform, 'personal'>, string> = {
  ncsa: 'ncsasports.org',
  sportsrecruits: 'sportsrecruits.com',
  fieldlevel: 'fieldlevel.com',
  hudl: 'hudl.com',
  captainu: 'captainu.com',
  maxfh: 'maxfh.longstreth.com',
  prepsoccer: 'prepsoccer.com',
  prephoops: 'prephoops.com',
  prepdig: 'prepdig.com',
  topdrawersoccer: 'topdrawersoccer.com',
  soccerwire: 'soccerwire.com',
  maxpreps: 'maxpreps.com',
};

/** A PrepSoccer player page, as the site addresses it: one slug, a trailing slash, nothing after. */
export const PREPSOCCER_PLAYER_PAGE = /^https:\/\/prepsoccer\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
/** A Prep Hoops player page, addressed the same way. */
export const PREPHOOPS_PLAYER_PAGE = /^https:\/\/prephoops\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
/** A Prep Dig player page, addressed the same way. */
export const PREPDIG_PLAYER_PAGE = /^https:\/\/prepdig\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
/** A TopDrawerSoccer player page, as the site addresses it: a slug and the player id, nothing after. */
export const TOPDRAWERSOCCER_PLAYER_PAGE = /^https:\/\/www\.topdrawersoccer\.com\/club-player-profile\/[a-z0-9]+(?:-[a-z0-9]+)*\/pid-[1-9]\d*$/;
/** A SoccerWire player page: one slug, a trailing slash, nothing after. */
export const SOCCERWIRE_PLAYER_PAGE = /^https:\/\/www\.soccerwire\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export const PlayerProfileSchema = z
  .object({
    platform: z.enum(PROFILE_PLATFORMS),
    url: httpsUrl,
    /** The graduation year the profile states, when it states one. */
    classOf: z.number().int().min(2020).max(2040).nullable(),
    note: z.string().min(1).nullable(),
    /**
     * The profile's sport when it is not the build's own (field hockey's file names no field hockey profile's
     * sport, volleyball's no volleyball profile's); a profile in the build's sport has none.
     */
    sport: z.enum(COMMIT_SPORTS).optional(),
  })
  .refine((p) => p.sport !== SPORT_ID, { message: `a ${SPORT_ID} profile names no sport: it is this build's own`, path: ['sport'] })
  .refine((p) => {
    const host = hostOf(p.url);
    if (host === null) return false;
    if (p.platform === 'personal') return true;
    const want = PROFILE_HOSTS[p.platform];
    return host === want || host.endsWith(`.${want}`);
  }, 'url is not a valid URL on the platform it names')
  .refine((p) => p.platform !== 'maxpreps' || p.sport === undefined, 'a maxpreps profile covers every sport and names none')
  .refine((p) => p.platform !== 'maxfh' || (p.sport ?? SPORT_ID) === 'field-hockey', 'a maxfh profile is a field hockey page')
  .refine((p) => p.platform !== 'prepsoccer' || (p.sport ?? SPORT_ID) === 'soccer', 'a prepsoccer profile is a soccer page')
  .refine((p) => p.platform !== 'prepsoccer' || PREPSOCCER_PLAYER_PAGE.test(p.url), 'a prepsoccer profile is a player page: https://prepsoccer.com/player/<slug>/')
  .refine((p) => p.platform !== 'prephoops' || (p.sport ?? SPORT_ID) === 'basketball', 'a prephoops profile is a basketball page')
  .refine((p) => p.platform !== 'prephoops' || PREPHOOPS_PLAYER_PAGE.test(p.url), 'a prephoops profile is a player page: https://prephoops.com/player/<slug>/')
  .refine((p) => p.platform !== 'prepdig' || (p.sport ?? SPORT_ID) === 'volleyball', 'a prepdig profile is a volleyball page')
  .refine((p) => p.platform !== 'prepdig' || PREPDIG_PLAYER_PAGE.test(p.url), 'a prepdig profile is a player page: https://prepdig.com/player/<slug>/')
  .refine((p) => p.platform !== 'topdrawersoccer' || (p.sport ?? SPORT_ID) === 'soccer', 'a topdrawersoccer profile is a soccer page')
  .refine(
    (p) => p.platform !== 'topdrawersoccer' || TOPDRAWERSOCCER_PLAYER_PAGE.test(p.url),
    'a topdrawersoccer profile is a player page: https://www.topdrawersoccer.com/club-player-profile/<slug>/pid-<id>',
  )
  .refine((p) => p.platform !== 'soccerwire' || (p.sport ?? SPORT_ID) === 'soccer', 'a soccerwire profile is a soccer page')
  .refine((p) => p.platform !== 'soccerwire' || SOCCERWIRE_PLAYER_PAGE.test(p.url), 'a soccerwire profile is a player page: https://www.soccerwire.com/player/<slug>/');


/** A grade as a conflict records it: "9" to "12". */
const GRADE_TEXT = /^(9|1[0-2])$/;

/**
 * A source that disagrees with MaxPreps. `kept` is what the merged roster shows.
 *
 * `rosterBehind` (since 2026-11-21, grade conflicts only): the cited page shows that MaxPreps' roster
 * still carries LAST season's grade for this row — the player is one grade above `kept`, so `other`
 * is exactly kept + 1. The roster keeps MaxPreps' grade (rule 2 of the overlay), but a class year a
 * profile, club-tie or commitment source states may then be either grade's, and the recruiting pages
 * group the player by the corrected class (src/store/players/rosters.ts effectiveGrade). src/store/players/rosters.ts
 * checks at load that `kept` is MaxPreps' own grade, not one the overlay filled.
 *
 * `preferred` (since 2026-12-05, any field): a person read both and says the cited page is the right one, so the
 * roster shows `other` in place of the list's own value and prints the list's as the note (a number the coach
 * changed and MaxPreps still shows the old one of, a position MaxPreps has wrong). `note` says why, in a sentence.
 * It holds only while the list still shows `kept`: once a refresh changes the list's value the statement is an
 * ordinary disagreement again, and `pnpm roster-drift` says so (src/ingest/player-registry/team-rosters/build-team-rosters.ts). A grade a
 * season behind is `rosterBehind`, never `preferred`: it has its own wording and class-year rule.
 */
export const RosterConflictSchema = z
  .object({
    field: z.enum(['jersey', 'grade', 'position', 'height']),
    kept: z.string().min(1).nullable(),
    other: z.string().min(1),
    kind: conflictKind,
    source: httpUrl,
    note: z.string().min(1).nullable(),
    rosterBehind: z.literal(true).optional(),
    preferred: z.literal(true).optional(),
  })
  .refine((c) => c.preferred === undefined || c.rosterBehind === undefined, {
    message: 'a conflict is rosterBehind or preferred, not both',
    path: ['preferred'],
  })
  .refine((c) => c.preferred === undefined || (c.kept !== null && c.note !== null), {
    message: 'preferred needs the value it replaces (kept) and a note saying why the cited page is the right one',
    path: ['preferred'],
  })
  .refine(
    (c) =>
      c.rosterBehind === undefined ||
      (c.field === 'grade' && c.kept !== null && GRADE_TEXT.test(c.kept) && GRADE_TEXT.test(c.other) &&
        Number(c.other) === Number(c.kept) + 1),
    { message: 'rosterBehind is only for a grade conflict whose other grade is exactly kept + 1', path: ['rosterBehind'] },
  )
  .refine(
    (c) => (c.kind !== 'recruiting-profile' && c.kind !== 'scouting-site') || c.field === 'grade',
    { message: 'a recruiting profile or scouting page is cited only for a grade', path: ['kind'] },
  );

export const EnrichedPlayerSchema = z
  .object({
    /** The MaxPreps row the record was written against: its per-season id. With `fullName`, the first join key. */
    athleteId: z.string().min(1),
    /**
     * The person the record is about: her id in the player registry (data/players.json), written by
     * `pnpm build-players`. It outlasts `athleteId`, which MaxPreps reissues every season and whenever a coach
     * re-enters a roster: a record whose row is gone or respelled follows her to the row she is on
     * (src/ingest/player-registry/overlay-join.ts). Never read by the site.
     */
    playerId: playerId.optional(),
    /** As MaxPreps spells it on that row: a record sits on its own row only under this name. */
    fullName: z.string().min(1),
    /** As the source spells it, when that differs (e.g. "Gabriella" for "Gigi"). */
    sourceName: z.string().min(1).nullable(),
    /** The name of a row MaxPreps names nobody on ("Player #11"); only on such a row (src/store/players/rosters.ts checks). */
    name: EnrichedNameSchema.nullable().optional(),
    /** Only where a school source says which squad a row belongs to (Los Gatos). */
    level: z.enum(['varsity', 'jv']).nullable(),
    levelSource: httpUrl.nullable(),
    grade: EnrichedGradeSchema.nullable(),
    positions: EnrichedPositionsSchema.nullable(),
    jersey: EnrichedJerseySchema.nullable(),
    height: EnrichedHeightSchema.nullable(),
    conflicts: z.array(RosterConflictSchema),
    note: z.string().min(1).nullable(),
  })
  .strict()
  .refine(
    (p) =>
      p.sourceName !== null || (p.name ?? null) !== null || p.level !== null || p.grade !== null || p.positions !== null ||
      p.jersey !== null || p.height !== null || p.conflicts.length > 0,
    'an enrichment record must add something',
  )
  .refine((p) => (p.level === null) === (p.levelSource === null), 'level and levelSource go together')
  .refine(
    (p) => p.conflicts.filter((c) => c.rosterBehind).length <= 1,
    'at most one rosterBehind grade conflict per player',
  );

export const RosterCoachSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1).nullable(),
  source: httpUrl,
});

export const EnrichmentSourceSchema = z.object({
  kind: enrichmentKind,
  url: httpUrl,
  title: z.string().min(1),
  capturedAt: dateKey,
  confidence,
});

export const EnrichedTeamSchema = z
  .object({
    slug: teamSlug,
    sources: z.array(EnrichmentSourceSchema),
    players: z.array(EnrichedPlayerSchema),
    coaches: z.array(RosterCoachSchema),
    notes: z.array(z.string().min(1)),
  })
  .refine(
    (t) => new Set(t.players.map((p) => p.athleteId)).size === t.players.length,
    'athleteIds are not unique within the team',
  );

export const RosterEnrichmentSchema = z
  .object({
    season: z.string().min(1),
    capturedAt: dateKey,
    builtBy: z.string().min(1),
    notes: z.array(z.string().min(1)),
    /** One entry per registry team; a team nothing has been added for has empty lists. */
    teams: z.array(EnrichedTeamSchema).length(ROSTER_TEAM_COUNT),
  })
  .refine((e) => new Set(e.teams.map((t) => t.slug)).size === ROSTER_TEAM_COUNT, 'team slugs are not unique');

export type EnrichedGrade = z.infer<typeof EnrichedGradeSchema>;
export type EnrichedPositions = z.infer<typeof EnrichedPositionsSchema>;
export type EnrichedJersey = z.infer<typeof EnrichedJerseySchema>;
export type EnrichedName = z.infer<typeof EnrichedNameSchema>;
export type EnrichedHeight = z.infer<typeof EnrichedHeightSchema>;
export type PlayerProfile = z.infer<typeof PlayerProfileSchema>;
export type RosterConflict = z.infer<typeof RosterConflictSchema>;
export type EnrichedPlayer = z.infer<typeof EnrichedPlayerSchema>;
export type RosterCoach = z.infer<typeof RosterCoachSchema>;
export type EnrichmentSource = z.infer<typeof EnrichmentSourceSchema>;
export type EnrichedTeam = z.infer<typeof EnrichedTeamSchema>;
export type RosterEnrichment = z.infer<typeof RosterEnrichmentSchema>;

/** The one place the summary numbers are computed; the schema refuses a file that disagrees. */
export function countRosters(teams: readonly TeamRoster[]): RosterCounts {
  const players = teams.flatMap((t) => t.players);
  return {
    teams: teams.length,
    players: players.length,
    withGrade: players.filter((p) => p.grade !== null).length,
    withPosition: players.filter((p) => p.position !== null).length,
    withJersey: players.filter((p) => p.jersey !== null).length,
    withHeight: players.filter((p) => p.height !== null).length,
    captains: players.filter((p) => p.isCaptain).length,
    errors: teams.filter((t) => t.status === 'carried-forward' || t.status === 'error').length,
  };
}

/**
 * The file's content with every `fetchedAt` and `error` dropped and keys sorted. Two files with the
 * same key differ only in when they were read and in a failure's message text, so
 * scripts/refresh/fetch-rosters.ts leaves the old one in place and a run that found nothing new commits
 * nothing — the same guard as playerStatsContentKey. A team's `status` stays in the key.
 */
export function rostersContentKey(file: Rosters): string {
  return contentKey(file, ['fetchedAt', 'error']);
}
