/**
 * The sport this build covers: the one switch point (docs/MULTI-SPORT.md). Every module that needs a
 * sport fact reads it from SPORT or SPORT_SEASON here, or from the src/catalog/sports/current-season.ts constants derived from
 * them, never from a literal. One sport per build: `SCVAL_SPORT` picks it ('field-hockey', the default,
 * 'soccer', 'basketball', 'volleyball', or 'val-soccer', the Valley Athletic League's middle school girls soccer,
 * a second soccer build read from the league's own site rather than MaxPreps), and next.config.ts and vite.config.ts inline the variable so the browser bundles, the
 * prerender and a Worker all read the same value. Any other value fails the build here.
 *
 * Server modules only: it imports every sport's definition, which a client bundle must not carry
 * (tests/architecture/client-boundary.test.ts); a client module gets a per-build fact as a prop.
 */

import { BASKETBALL_BOYS_SEASON } from './basketball';
import { FIELD_HOCKEY_GIRLS_SEASON } from './field-hockey';
import { SOCCER_GIRLS_SEASON } from './soccer';
import { VAL_SOCCER_GIRLS_SEASON } from './val-soccer';
import { VOLLEYBALL_GIRLS_SEASON } from './volleyball';

/** The sports a build can cover, by `Sport.id`. */
export const SPORT_IDS = ['field-hockey', 'soccer', 'basketball', 'volleyball', 'val-soccer'] as const;
export type SportId = (typeof SPORT_IDS)[number];

/** `SCVAL_SPORT`, else field hockey. */
export const SPORT_ID: SportId = (() => {
  const raw = process.env.SCVAL_SPORT;
  if (raw === undefined || raw === '') return 'field-hockey';
  if ((SPORT_IDS as readonly string[]).includes(raw)) return raw as SportId;
  throw new Error(`src/catalog/sports/current.ts: SCVAL_SPORT=${raw} is not one of ${SPORT_IDS.join(', ')}`);
})();

/** Whether this build is field hockey's: the pages and files only field hockey has branch on this. */
export const IS_FIELD_HOCKEY = SPORT_ID === 'field-hockey';
/** Whether this build is boys basketball's: for a check that is about basketball alone (a choice among sports is `bySport`). */
export const IS_BASKETBALL = SPORT_ID === 'basketball';

/** Whether this build is girls volleyball's: for a check that is about volleyball alone (a choice among sports is `bySport`). */
export const IS_VOLLEYBALL = SPORT_ID === 'volleyball';

/** Whether this build is the VAL's middle school girls soccer: for a check that is about it alone (a choice among sports is `bySport`). */
export const IS_VAL_SOCCER = SPORT_ID === 'val-soccer';

/**
 * This build's value out of one value per sport: the way every per-sport choice is made (docs/MULTI-SPORT.md, "The
 * seam"). The record must name every SportId, so a sport added to SPORT_IDS is a type error at each choice that has
 * no value for it, never a silent fall into another sport's (tests/architecture/sport-choices.test.ts holds the code to this).
 * Under tsx and the tests every value is evaluated, so pass ones that are cheap and safe in any build. The site's
 * builds fold a call written with an object literal naming each sport to the build's own value
 * (scripts/bundler/fold-by-sport.ts), so the other values, and the modules only they import, stay out of the bundle; a
 * data file is still a literal `process.env.SCVAL_SPORT` chain, which the bundler folds too.
 */
export function bySport<T>(values: Readonly<Record<SportId, T>>): T {
  return values[SPORT_ID];
}

export const SPORT_SEASON = bySport<
  | typeof FIELD_HOCKEY_GIRLS_SEASON
  | typeof SOCCER_GIRLS_SEASON
  | typeof BASKETBALL_BOYS_SEASON
  | typeof VOLLEYBALL_GIRLS_SEASON
  | typeof VAL_SOCCER_GIRLS_SEASON
>({
  'field-hockey': FIELD_HOCKEY_GIRLS_SEASON,
  soccer: SOCCER_GIRLS_SEASON,
  basketball: BASKETBALL_BOYS_SEASON,
  volleyball: VOLLEYBALL_GIRLS_SEASON,
  'val-soccer': VAL_SOCCER_GIRLS_SEASON,
});
export const SPORT = SPORT_SEASON.sport;

/**
 * Where this build's games are read first (src/catalog/sports/shape.ts PrimarySourceId): MaxPreps for every high school
 * build, the league's own TeamSideline site for the VAL. The pipeline's first stage, and every MaxPreps-only fetcher,
 * branch on it (src/ingest/pipeline/primary.ts).
 */
export const PRIMARY_SOURCE = SPORT_SEASON.primary;

/** Whether MaxPreps carries this build's season at all: false for the VAL, whose middle schools MaxPreps does not list. */
export const HAS_MAXPREPS = PRIMARY_SOURCE === 'maxpreps';

/** The season with its MaxPreps ids (src/catalog/sports/shape.ts MaxprepsSportSeason), or null in a build MaxPreps does not carry. */
export const MAXPREPS_SPORT_SEASON = SPORT_SEASON.primary === 'maxpreps' ? SPORT_SEASON : null;

/**
 * The repo-relative folder of this sport's data files: data/<sport>/ for every sport (field hockey's moved from data/ to data/field-hockey/ on 2026-11-18), so soccer's are
 * under data/soccer/, basketball's under data/basketball/ and volleyball's under data/volleyball/. The fetchers write here; the bundled imports (src/store/season/snapshot.ts and the other loaders) pick
 * the same folder's file.
 */
export const DATA_DIR = `data/${SPORT_ID}`;

/**
 * The pages and sections a sport has beyond the ones every build has (the 2025-26 archive, /jv and the rest).
 *
 * - `recruiting`: the hand-researched recruiting pages (/clubs, /clubs/[slug], /commits, /recruiting): field
 *   hockey's, volleyball's since 2026-11-13, and girls soccer's and boys basketball's since 2026-11-21
 *   (docs/MULTI-SPORT.md, "one sport per build"). Every high school build has them; the VAL's middle school build,
 *   which lists no players (SPORT_LISTS_PLAYERS), does not, and renders each as a 404 and links to none of them.
 *   A recruiting build's data files may hold nothing yet (a file with no `notes` is a placeholder no research has
 *   filled), and the pages say so rather than report a search that was not made.
 * - `clubCalendar`: /club-calendar and the club pages' "Tournaments and leagues" section, from the build's own
 *   data/<sport>/club-events.json: field hockey's, and volleyball's since 2026-12-06 (the NCVA's girls' events,
 *   docs/DATA-SOURCES.md §1.18). Every other build renders the page as a 404 and links to it from nowhere.
 * - `festival`: /festival and its pages, the 2026 National Hockey Festival's results from TourneyMachine
 *   (data/field-hockey/festival.json, DESIGN §35). USA Field Hockey's event is field hockey's alone; every other
 *   build renders the pages as a 404, lists none of them in the sitemap and links to none.
 * - `clubResults`: the archived editions' pages under /tournaments (DESIGN §44, §58): last season's results of the club
 *   tournaments and national events Northern California club teams play in (data/field-hockey/past-results/) and the
 *   editions kept for the club rating (data/field-hockey/ranking-results/), the index's archive sections, and the links
 *   to them from the club pages, the club calendar and the event pages. Field hockey's alone; every other build renders
 *   them as 404s and links to none.
 * - `clubHub`: /club-season, the club season's hub (DESIGN §40): volleyball's. It is also what `/` renders while
 *   SPORT_HOME is 'club-season'; the page keeps its address when `/` goes back to the scores. Every other build
 *   renders it as a 404.
 * - `clubLeague`: the NCVA league's pages (DESIGN §41): an age group's page and its rounds' pages under
 *   /club-season/<season>/<key>/, and a club team's season page under /clubs/<slug>/<season>/<team>, read from the
 *   NCVA event files at build time (src/store/club-season/ncva.ts): volleyball's. Every other build prerenders none of them and
 *   links to none.
 * - `clubTeamGroups`: a club page's players grouped by club team (src/domain/clubs/club-team-groups.ts; docs/MULTI-SPORT.md,
 *   "One club page", item 6): volleyball's, by the NCVA league's teams, since 2026-12-12. Soccer and basketball take it
 *   in a pull request of their own in mid-season, feeding the rule their own teams; until then their club pages are
 *   what they were. Item 7's team links on a school's club lines and its summary of players by club team follow the same switch
 *   (DESIGN §17.4, §17.8): they are the school's side of the same grouping, and need the event files besides (`clubLeague`).
 * - `nationalClubs`: /national-clubs and its pages, every club of the national club registry with a team at a
 *   tournament this site has pages for (data/field-hockey/national-clubs.json, DESIGN §59), and the links to them from
 *   the club pages, the tournament pages and the More sheet. Field hockey's alone; every other build renders them as
 *   404s and links to none.
 */
export const SPORT_FEATURES = bySport<{
  readonly recruiting: boolean;
  readonly clubCalendar: boolean;
  readonly festival: boolean;
  readonly clubHub: boolean;
  readonly clubLeague: boolean;
  readonly clubTeamGroups: boolean;
  readonly clubResults: boolean;
  readonly nationalClubs: boolean;
}>({
  'field-hockey': { recruiting: true, clubCalendar: true, festival: true, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: true, nationalClubs: true },
  soccer: { recruiting: true, clubCalendar: false, festival: false, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: false, nationalClubs: false },
  basketball: { recruiting: true, clubCalendar: false, festival: false, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: false, nationalClubs: false },
  volleyball: { recruiting: true, clubCalendar: true, festival: false, clubHub: true, clubLeague: true, clubTeamGroups: true, clubResults: false, nationalClubs: false },
  'val-soccer': { recruiting: false, clubCalendar: false, festival: false, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: false, nationalClubs: false },
});

/**
 * Whether a build lists players at all, by build: its rosters, player stats, leader boards of players, and its place
 * in the cross-sport player registry (data/players.json, src/ingest/player-registry/registry-file.ts). Every high school build does;
 * the VAL's middle school build never does, whatever a source publishes: its players are children.
 */
export const SPORT_LISTS_PLAYERS: Readonly<Record<SportId, boolean>> = {
  'field-hockey': true,
  soccer: true,
  basketball: true,
  volleyball: true,
  'val-soccer': false,
};

/** Whether this build lists players (SPORT_LISTS_PLAYERS). */
export const LISTS_PLAYERS = SPORT_LISTS_PLAYERS[SPORT_ID];

/** The recruiting pages (SPORT_FEATURES.recruiting). */
export const HAS_RECRUITING = SPORT_FEATURES.recruiting;

/** /club-calendar (SPORT_FEATURES.clubCalendar). */
export const HAS_CLUB_CALENDAR = SPORT_FEATURES.clubCalendar;

/** /festival and its pages (SPORT_FEATURES.festival). */
export const HAS_FESTIVAL = SPORT_FEATURES.festival;

/** /club-season, the club season's hub (SPORT_FEATURES.clubHub). */
export const HAS_CLUB_HUB = SPORT_FEATURES.clubHub;

/** The archived editions' tournament pages, last season's club results among them (SPORT_FEATURES.clubResults). */
export const HAS_CLUB_RESULTS = SPORT_FEATURES.clubResults;

/** /national-clubs, the national club registry's clubs at the tournaments (SPORT_FEATURES.nationalClubs). */
export const HAS_NATIONAL_CLUBS = SPORT_FEATURES.nationalClubs;

/** The NCVA league's age group, round and team season pages (SPORT_FEATURES.clubLeague). */
export const HAS_CLUB_LEAGUE = SPORT_FEATURES.clubLeague;

/** A club page's players grouped by club team (SPORT_FEATURES.clubTeamGroups). */
export const HAS_CLUB_TEAM_GROUPS = SPORT_FEATURES.clubTeamGroups;

/**
 * What `/` is in this build (docs/MULTI-SPORT.md, "The home page and the high school season", owner, 2026-12-06;
 * DESIGN §40): the score day view ('scores': DESIGN §33, "Home is Scores") or the club season's hub ('club-season',
 * the page of /club-season). Volleyball's is the hub from December 2026 until the build rolls to its next high school
 * season in August, and setting it back is this one word (README, "Rolling a build to a new season"). src/catalog/sports/home.ts
 * derives every address and rule that follows from it; a client module gets them as props.
 */
export type SportHome = 'scores' | 'club-season';
export const SPORT_HOMES: Readonly<Record<SportId, SportHome>> = {
  'field-hockey': 'scores',
  soccer: 'scores',
  basketball: 'scores',
  volleyball: 'club-season',
  'val-soccer': 'scores',
};
export const SPORT_HOME = bySport(SPORT_HOMES);

/** 'Girls': the program's gender as MaxPreps and the schools' calendars capitalize it. */
export const GENDER_NAME = `${SPORT_SEASON.gender.charAt(0).toUpperCase()}${SPORT_SEASON.gender.slice(1)}`;

/**
 * 'girls varsity': the program, as a sentence names it. A grade level comes first, as people say it: '7th/8th grade
 * girls'.
 */
export const PROGRAM_WORDS =
  SPORT_SEASON.level === 'Varsity'
    ? `${SPORT_SEASON.gender} ${SPORT_SEASON.level.toLowerCase()}`
    : `${SPORT_SEASON.level.toLowerCase()} ${SPORT_SEASON.gender}`;

/** 'girls varsity field hockey': what the site covers, as a sentence names it. */
export const SPORT_AUDIENCE = `${PROGRAM_WORDS} ${SPORT.noun}`;
