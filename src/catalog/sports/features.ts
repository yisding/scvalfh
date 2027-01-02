/**
 * What each sport's build has beyond the pages every build has (the archive of last season, /jv and the rest), and
 * whether it lists players at all. A page a build does not have renders as a 404 there, is in no sitemap, and nothing
 * links to it: every module that would link to it reads its switch here.
 *
 * Server modules only, as src/catalog/sports/current.ts is; a client module gets a switch as a prop.
 */
import { SPORT_ID, bySport, type SportId } from './current';

/**
 * - `recruiting`: the hand-researched recruiting pages (/clubs, /clubs/[slug], /commits, /recruiting). Every high
 *   school build has them; the VAL's middle school build, which lists no players (SPORT_LISTS_PLAYERS), does not. A
 *   recruiting build's data files may hold nothing yet (a file with no `notes` is a placeholder no research has
 *   filled), and the pages say so rather than report a search that was not made.
 * - `clubCalendar`: /club-calendar and the club pages' section of the same events, from the build's own
 *   data/<sport>/club-events.json: field hockey's, and volleyball's (the NCVA's girls' events, DATA-SOURCES
 *   §1.18).
 * - `festival`: the live events' pages under /tournaments, the National Hockey Festival's results from TourneyMachine
 *   among them (DESIGN §35, §57). USA Field Hockey's event is field hockey's alone.
 * - `clubResults`: the archived editions' pages under /tournaments (DESIGN §44, §58): last season's results of the club
 *   tournaments and national events Northern California club teams play in (data/field-hockey/past-results/) and the
 *   editions kept for the club rating (data/field-hockey/ranking-results/), the index's archive sections, and the links
 *   to them from the club pages, the club calendar and the event pages. Field hockey's alone.
 * - `nationalClubs`: /national-clubs and its pages, every club of the national club registry with a team at a
 *   tournament this site has pages for (data/field-hockey/national-clubs.json, DESIGN §59), and the links to them from
 *   the club pages, the tournament pages and the More sheet. Field hockey's alone.
 * - `clubRankings`: /rankings, the rated clubs in order and on a map of the country, from the national club rating's own
 *   file (data/field-hockey/club-rankings.json, DESIGN §78), and the links to it from the lists of clubs, the
 *   tournaments' index and the More sheet. Field hockey's alone.
 * - `collegeRankings`: /college-rankings, every NCAA team in order and on the same map, from the college rating's own file
 *   (data/field-hockey/college-rankings.json, DESIGN §83), and the links to it. Field hockey's alone.
 * - `clubHub`: /club-season, the club season's hub (DESIGN §40): volleyball's. It is also what `/` renders while
 *   SPORT_HOME (src/catalog/sports/home-switch.ts) is 'club-season'; the page keeps its address when `/` goes back to
 *   the scores.
 * - `clubLeague`: the NCVA league's pages (DESIGN §41): an age group's page and its rounds' pages under
 *   /club-season/<season>/<key>/, and a club team's season page under /clubs/<slug>/<season>/<team>, read from the
 *   NCVA event files at build time (src/store/club-season/ncva.ts): volleyball's.
 * - `clubTeamGroups`: a club page's players grouped by club team (src/domain/clubs/club-team-groups.ts;
 *   DESIGN §17.7), and the school's side of the same grouping (DESIGN §17.4, §17.8): the team links on a school's club
 *   lines and its summary of players by club team, which need the event files besides (`clubLeague`). Volleyball's, by
 *   the NCVA league's teams; soccer and basketball need a source of club teams of their own first.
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
  readonly clubRankings: boolean;
  readonly collegeRankings: boolean;
}>({
  'field-hockey': { recruiting: true, clubCalendar: true, festival: true, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: true, nationalClubs: true, clubRankings: true, collegeRankings: true },
  soccer: { recruiting: true, clubCalendar: false, festival: false, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: false, nationalClubs: false, clubRankings: false, collegeRankings: false },
  basketball: { recruiting: true, clubCalendar: false, festival: false, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: false, nationalClubs: false, clubRankings: false, collegeRankings: false },
  volleyball: { recruiting: true, clubCalendar: true, festival: false, clubHub: true, clubLeague: true, clubTeamGroups: true, clubResults: false, nationalClubs: false, clubRankings: false, collegeRankings: false },
  'val-soccer': { recruiting: false, clubCalendar: false, festival: false, clubHub: false, clubLeague: false, clubTeamGroups: false, clubResults: false, nationalClubs: false, clubRankings: false, collegeRankings: false },
});

/**
 * Whether a build lists players at all, by build: its rosters, player stats, leader boards of players, and its place
 * in the cross-sport player registry (data/players.json, src/ingest/player-registry/registry-file.ts). Every high
 * school build does; the VAL's middle school build never does, whatever a source publishes: its players are children.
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

/** The live events' pages under /tournaments (SPORT_FEATURES.festival). */
export const HAS_FESTIVAL = SPORT_FEATURES.festival;

/** /club-season, the club season's hub (SPORT_FEATURES.clubHub). */
export const HAS_CLUB_HUB = SPORT_FEATURES.clubHub;

/** The archived editions' tournament pages, last season's club results among them (SPORT_FEATURES.clubResults). */
export const HAS_CLUB_RESULTS = SPORT_FEATURES.clubResults;

/** /national-clubs, the national club registry's clubs at the tournaments (SPORT_FEATURES.nationalClubs). */
export const HAS_NATIONAL_CLUBS = SPORT_FEATURES.nationalClubs;

/** /rankings, the national club rating's clubs in order and on a map (SPORT_FEATURES.clubRankings). */
export const HAS_CLUB_RANKINGS = SPORT_FEATURES.clubRankings;

/** /college-rankings, every NCAA field hockey team in order and on a map (SPORT_FEATURES.collegeRankings). */
export const HAS_COLLEGE_RANKINGS = SPORT_FEATURES.collegeRankings;

/** The NCVA league's age group, round and team season pages (SPORT_FEATURES.clubLeague). */
export const HAS_CLUB_LEAGUE = SPORT_FEATURES.clubLeague;

/** A club page's players grouped by club team (SPORT_FEATURES.clubTeamGroups). */
export const HAS_CLUB_TEAM_GROUPS = SPORT_FEATURES.clubTeamGroups;
