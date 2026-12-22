/**
 * The team page's roster section (SPEC §1.1j), derived from the team's varsity squad in
 * lib/players/rosters.ts, for every team of all five leagues. Pure, so tests can assert it over built
 * squads (tests/ui/roster-view.test.ts) and over the real files (tests/refresh/team-pages.test.ts).
 *
 * What the page promises, and this module enforces:
 *   - varsity only: rows a school source marks JV are left out and counted (Los Gatos' MaxPreps
 *     page is the whole program);
 *   - one list says who is on the squad (its list of record): MaxPreps' roster page, or the school's own
 *     list where MaxPreps lists nobody or a person chose the school's (`record`);
 *   - a blank is a blank: a fact nobody published is simply not printed, never guessed;
 *   - a value that did NOT come from that list carries `elsewhere`, which the page marks with †
 *     and explains under the list, with a link to every page those values came from;
 *   - where a source disagrees with the value shown, the disagreement is published (DESIGN §9's
 *     posture: trust comes from showing the disagreement, not from silently picking a side);
 *   - a player's own recruiting pages (NCSA and the like, and a MaxPreps page the player or a parent
 *     has claimed) are linked from that player's row;
 *   - a player a public page ties to a club gets a club line linking that club's page on this site
 *     (DESIGN §17.4), current clubs first; a club a source only lists, with no date that makes it
 *     current, is never worded as current. The words are components/clubs/club-view.ts'
 *     (`playerClubGroups`), so the team page and the club pages say the same thing;
 *   - a player a public page says has committed to play a college sport (field hockey or another,
 *     which the line names) gets a commitment line linking that player's row on /commits (DESIGN
 *     §21.5), which cites the sources. It says "Signed" only where a source does. The words are
 *     components/commits/commit-view.ts' (`playerCommitLine`), shared with /commits.
 */

import { getCommitsFile } from '../../lib/players/commits';
import { dateWithYear, gradeWord, shortDate, toLocalTimestamp } from '../../lib/format';
import { reporterPost } from '../../lib/players/reporter-posts';
import { PROFILE_HOSTS } from '../../lib/players/rosters-schema';
import {
  classOf,
  getEnrichedTeamRoster,
  getRosterSeason,
  sortedPlayers,
  type MergedPlayer,
  type MergedTeamRoster,
  type OtherRosters,
  type PlayerProfile,
  type ProfilePlatform,
  type RowConflict,
  type RowSourceKind,
} from '../../lib/players/rosters';
import { summarizeClubTeams, type SummaryGroup } from '../../lib/players/club-team-summary';
import { HAS_CLUB_TEAM_GROUPS } from '../../lib/sports/current';
import type { TeamSlug } from '../../lib/types';
import { playerClubGroups, type RosterClubGroup } from '../clubs/club-view';
import { SPORT_WORDS, playerCommitLine, sportLabel, type RosterCommitLine } from '../commits/commit-view';
import { positionWords } from '../words/position-words';
import { playerAnchors, rowPositionWords } from './player-anchors';

/**
 * How a conflict sentence names the source that disagrees. A MaxPreps roster page of an earlier
 * season is named by its URL instead (seasonPage below): the `maxpreps-career` and `maxpreps-jv`
 * kinds cover those pages too, since they give a dated class year the same way a career page does.
 * `news` covers student papers and local news alike (the Redwood Bark, BenitoLink), so it says
 * neither.
 */
const KIND_WORDS: Record<RowSourceKind, string> = {
  'maxpreps-roster': 'MaxPreps’ roster',
  'school-site': 'the school site',
  'school-pdf': 'the school’s roster PDF',
  news: 'a news story',
  'maxpreps-jv': 'MaxPreps’ JV roster',
  'maxpreps-freshman': 'MaxPreps’ freshman roster',
  'maxpreps-career': 'a MaxPreps career page',
  'maxpreps-team': 'MaxPreps’ team page',
  hudl: 'the team’s Hudl page',
  'recruiting-profile': 'the player’s recruiting profile',
  'scouting-site': 'a scouting site’s player page',
  placement: 'the page that places the player on the team',
};

/** Scouting services a `scouting-site` conflict may cite, by host, as a sentence names them. */
const SCOUTING_SITE_WORDS: Record<string, string> = {
  'prephoops.com': 'Prep Hoops',
  'on3.com': 'On3',
};

/**
 * How a conflict sentence names a page about one player, which KIND_WORDS' kind alone cannot: a
 * player's Hudl profile is not the team's Hudl page, and a recruiting profile or scouting page says
 * which site it is on ("the player’s NCSA profile", "the player’s Prep Hoops page").
 */
function conflictSourceLabel(c: Pick<RowConflict, 'kind' | 'source'>): string {
  const host = c.source === null ? null : hostLabel(c.source);
  if (host === null || c.source === null) return KIND_WORDS[c.kind];
  const on = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (c.kind === 'hudl' && on('hudl.com') && /^\/profile\//.test(new URL(c.source).pathname)) {
    return 'the player’s Hudl profile';
  }
  if (c.kind === 'recruiting-profile') {
    const platform = (Object.keys(PROFILE_HOSTS) as Array<keyof typeof PROFILE_HOSTS>).find((k) => on(PROFILE_HOSTS[k]));
    return platform ? `the player’s ${PROFILE_WORDS[platform].link}` : KIND_WORDS[c.kind];
  }
  if (c.kind === 'scouting-site') {
    const site = Object.keys(SCOUTING_SITE_WORDS).find(on);
    return site ? `the player’s ${SCOUTING_SITE_WORDS[site]} page` : `the player’s page on ${host}`;
  }
  return KIND_WORDS[c.kind];
}

/** How the † footnote names each kind of source a shown value came from. */
const FOOTNOTE_WORDS: Partial<Record<RowSourceKind, [one: string, many: string]>> = {
  'maxpreps-roster': ['MaxPreps’ roster', 'MaxPreps’ roster'],
  'school-site': ['the school’s athletics site', 'the school’s athletics site'],
  'school-pdf': ['the school’s roster PDF', 'the school’s roster PDF'],
  news: ['a news story', 'news stories'],
  'maxpreps-jv': ['MaxPreps’ JV roster', 'MaxPreps’ JV rosters'],
  'maxpreps-freshman': ['MaxPreps’ freshman roster', 'MaxPreps’ freshman rosters'],
  'maxpreps-career': ['a MaxPreps career page', 'MaxPreps career pages'],
  'maxpreps-team': ['MaxPreps’ team page', 'MaxPreps’ team page'],
  hudl: ['the team’s Hudl page', 'the team’s Hudl page'],
  placement: ['the page that places a player on the team', 'the pages that place each player on the team'],
};

/**
 * A MaxPreps roster page of a given season ("/field-hockey/25-26/roster/", "/field-hockey/jv/25-26/
 * roster/"): what it is, so a label says "MaxPreps 2025-26 roster" rather than "career". null for
 * anything else (a career page, a current-season page with no year in its path).
 */
export function seasonPage(url: string): { season: string; jv: boolean; label: string } | null {
  // Any sport's: field hockey's "/field-hockey/25-26/roster/", soccer's "/soccer/girls/winter/jv/25-26/roster/".
  const m = /^https:\/\/www\.maxpreps\.com\/.+?\/(?:(jv|freshman)\/)?(\d{2})-(\d{2})\/roster\/?$/.exec(url);
  if (!m) return null;
  const season = `20${m[2]}-${m[3]}`;
  const level = m[1] === 'jv' ? ' JV' : m[1] === 'freshman' ? ' freshman' : '';
  return { season, jv: m[1] === 'jv', label: `${season}${level} roster` };
}

/** Seasons between a page's season ("2025-26") and the roster file's ("26-27"): 1. */
function seasonsSince(pageSeason: string): number {
  const current = /^(\d{2})-\d{2}$/.exec(getRosterSeason());
  const page = /^20(\d{2})-\d{2}$/.exec(pageSeason);
  return current && page ? Number(current[1]) - Number(page[1]) : 0;
}

/** A row's link text, and how the footnote names the platform. */
const PROFILE_WORDS: Record<ProfilePlatform, { link: string; footnote: string }> = {
  ncsa: { link: 'NCSA profile', footnote: 'NCSA' },
  sportsrecruits: { link: 'SportsRecruits profile', footnote: 'SportsRecruits' },
  fieldlevel: { link: 'FieldLevel profile', footnote: 'FieldLevel' },
  hudl: { link: 'Hudl profile', footnote: 'Hudl' },
  captainu: { link: 'Captain U profile', footnote: 'Captain U' },
  maxfh: { link: 'MAX Field Hockey profile', footnote: 'MAX Field Hockey' },
  prepsoccer: { link: 'PrepSoccer profile', footnote: 'PrepSoccer' },
  prephoops: { link: 'Prep Hoops profile', footnote: 'Prep Hoops' },
  prepdig: { link: 'Prep Dig profile', footnote: 'Prep Dig' },
  topdrawersoccer: { link: 'TopDrawerSoccer profile', footnote: 'TopDrawerSoccer' },
  soccerwire: { link: 'SoccerWire profile', footnote: 'SoccerWire' },
  maxpreps: { link: 'MaxPreps profile', footnote: 'MaxPreps' },
  personal: { link: 'Recruiting site', footnote: 'personal sites' },
};
const PROFILE_ORDER = Object.keys(PROFILE_WORDS) as ProfilePlatform[];

/**
 * A profile link's text: "NCSA profile" for field hockey, the site's own sport; a profile in another
 * sport names it, "SportsRecruits lacrosse profile", "Hudl softball profile", "Lacrosse recruiting site".
 */
export function profileLabel(x: Pick<PlayerProfile, 'platform' | 'sport'>): string {
  const link = PROFILE_WORDS[x.platform].link;
  if (x.sport === undefined) return link;
  if (x.platform === 'personal') return `${sportLabel(x.sport)} recruiting site`;
  return link.replace(/ profile$/, ` ${SPORT_WORDS[x.sport]} profile`);
}

/**
 * A row's profile links in the roster's order, NCSA first and field hockey first; shared with the
 * JV roster (components/jv/jv-roster-view.ts), so both lists word and order them the same. A player may have
 * several pages on one platform in a sport (data/player-accounts.json, owner decision 2026-12-15), but a row
 * shows one link per site and sport (owner decision 2026-12-15, later): her primary page, which comes first
 * (lib/players/accounts-schema.ts primaryFirst). The others stay in the data and are not shown: a roster's rows
 * have them taken out already, by every sport each page names (lib/players/player-index-schema.ts oneEachSite), and
 * here a second link that would read the same as an earlier one is left out too (the club season page's pages).
 */
export function profileLinks(profiles: readonly PlayerProfile[]): RosterProfileLink[] {
  const seen = new Set<string>();
  return [...profiles]
    .sort(
      (a, b) =>
        PROFILE_ORDER.indexOf(a.platform) - PROFILE_ORDER.indexOf(b.platform) ||
        (a.sport ?? '').localeCompare(b.sport ?? ''),
    )
    .flatMap((x) => {
      const label = profileLabel(x);
      if (seen.has(label)) return [];
      seen.add(label);
      return [{ label, url: x.url }];
    });
}

/** The words a footnote lists the platforms in ("NCSA", "SportsRecruits"), in the links' order. */
export function profilePlatformWords(platforms: readonly ProfilePlatform[]): string[] {
  return PROFILE_ORDER.filter((k) => k !== 'maxpreps' && platforms.includes(k)).map((k) => PROFILE_WORDS[k].footnote);
}

const FIELD_WORDS: Record<RowConflict['field'], string> = {
  jersey: 'number',
  grade: 'grade',
  position: 'position',
  height: 'height',
};

export interface RosterFact {
  text: string;
  /** true when the value came from a page other than the squad's list of record (the page marks it †). */
  elsewhere: boolean;
}

export interface RosterProfileLink {
  /** "NCSA profile", "Recruiting site" … */
  label: string;
  url: string;
}

export interface RosterRow {
  key: string;
  /** The row's `id`, `player-jane-doe` (components/teams/player-anchors.ts). */
  anchor: string | null;
  name: string;
  /**
   * The name was read from a page other than the list of record, marked †: a source that named MaxPreps'
   * "Player #11", or the other list where it spells the player's official name and the list of record does not.
   */
  nameElsewhere: boolean;
  jersey: RosterFact | null;
  captain: boolean;
  /** Grade, position(s), height — only the ones somebody published, in that order. */
  facts: RosterFact[];
  /**
   * The player's own recruiting pages, NCSA first, field hockey first; one a site and sport: of several, her primary
   * page alone (profileLinks).
   */
  profiles: RosterProfileLink[];
  /**
   * The clubs a public page ties the player to, grouped current, listed, earlier; [] for most rows.
   * Internal links to /clubs/<slug>: they never join `sources`, which back up values the list shows.
   */
  clubs: RosterClubGroup[];
  /**
   * The college a public page says the player has committed to, or null (most rows). An internal
   * link to the player's row on /commits: it never joins `sources`, which back up values the list
   * shows.
   */
  commitment: RosterCommitLine | null;
}

export interface RosterConflictLine {
  key: string;
  name: string;
  /** "number", "grade" … */
  field: string;
  /** What the list shows; null when it shows nothing for that field. */
  shown: string | null;
  /** What the other source shows, in the list's words ("freshman" on a 2025-26 roster). */
  other: string;
  /**
   * The grade that value means now, when the source is an earlier season's roster ("sophomore"
   * for a 2025-26 freshman); null when `other` is already this season's.
   */
  now: string | null;
  /**
   * true when `other` is this season's grade worked out from a dated class year on a MaxPreps
   * career page, which shows a class year, not this grade.
   */
  derived: boolean;
  /**
   * "the school site", "a news story", "MaxPreps' 2025-26 roster" …; for a `listBehind` line, the page the
   * grade shown was read from.
   */
  sourceLabel: string;
  /** null for a school's list no public page carries: the line names it and links nothing. */
  sourceUrl: string | null;
  /**
   * true for a grade the squad's list of record is a season behind on: the row shows the grade a person
   * recorded from `source` (`shown` names the class year too, "senior (class of 2027)"), `other` is the grade
   * the list still shows, and `listWords` names that list ("MaxPreps’ roster").
   */
  listBehind: boolean;
  /**
   * true for any value a person marked as right where the list of record is not: the row shows the value read
   * from `source`, `other` is what the list shows, and `listWords` names that list.
   */
  listOverruled: boolean;
  /** true where the list of record names the player twice: `other` is what its other row says, and `listWords` names the list. */
  listTwice: boolean;
  listWords: string | null;
}

export interface RosterSourceLink {
  label: string;
  url: string;
}

export interface RosterView {
  teamName: string;
  /** What MaxPreps' own roster page read came to, whichever list the squad is read from. */
  status: MergedTeamRoster['status'];
  /** The list the rows are read from; null when no list names anybody (no rows). */
  record: MergedTeamRoster['record'];
  /** How many players MaxPreps' roster page lists for the squad: 0 when it lists nobody. */
  maxprepsCount: number;
  rows: RosterRow[];
  /** false when nobody published a number for any listed player: the column is dropped. */
  showNumbers: boolean;
  /** The longest number on the list, in characters ("21/88" is 5), to size that column. */
  numberChars: number;
  /** Rows a school source says are JV, left off this varsity list. */
  jvLeftOut: number;
  /** Any value on the list came from a page other than its list of record. */
  hasElsewhere: boolean;
  /** Some grade is worked out from a class year on another season (Los Altos, Saratoga). */
  hasDerivedGrade: boolean;
  /**
   * The platforms the listed rows link to, as the footnote names them ("NCSA", "SportsRecruits"),
   * matched by name; claimed MaxPreps profiles are not matched, so they have their own flag.
   */
  profilePlatforms: string[];
  /** Some listed row links its own MaxPreps career page, which the player or a parent has claimed. */
  hasClaimedMaxPreps: boolean;
  /** Some listed row has a club line: the footnote explains them. */
  hasClubs: boolean;
  /** Some club line is a "Listed club" (status unknown): the footnote says what that means. */
  hasListedClub: boolean;
  /**
   * The listed players by club team, above the footnote (volleyball's build, `clubTeamGroups`; DESIGN §17.8): absent when
   * the build does not group, or no listed row has a link to a team.
   */
  clubTeams?: SummaryGroup[];
  /** Some listed row has a commitment line: the footnote explains them. */
  hasCommitments: boolean;
  /**
   * "Oct 3, 2026": when the commitments were researched. The footnote dates them, since the roster's
   * other "as of" is MaxPreps' twice-daily read and a commitment line is not refreshed with it.
   */
  commitsCheckedOn: string;
  /**
   * `/recruiting#<slug>`: this school's block on the page that gathers every school's profiles, clubs
   * and commitments; null when no listed row has any of them (the school is not listed there).
   */
  recruitingHref: string | null;
  coaches: Array<{ key: string; name: string; role: string | null }>;
  conflicts: RosterConflictLine[];
  /** MaxPreps' roster page first, then one link per other site a shown value came from. */
  sources: RosterSourceLink[];
  rosterUrl: string | null;
  /** "Fri Oct 2": when MaxPreps was read (older than the file when carried forward). */
  asOf: string | null;
  /** For a squad read from the school's list: "Nov 26, 2026", the day that list was read. */
  schoolListAsOf: string | null;
  /** The kinds of source the †-marked values came from, as the footnote names them. */
  elsewhereSources: string[];
  /**
   * What other public sources showed for the current roster, as the enrichment file records it
   * per team (lib/players/rosters.ts `OtherRosters`). The empty state says only what this says: "none" is
   * the one case that may claim no other source has a roster.
   */
  otherRosters: OtherRosters;
}

/** A conflict's value in the list's own words, lower-cased for the middle of a sentence. */
function conflictValue(field: RowConflict['field'], value: string): string {
  if (field === 'grade' && /^\d+$/.test(value)) return gradeWord(Number(value)).toLowerCase();
  if (field === 'position') return positionWords(value.split(/\s*[,/]\s*/)).toLowerCase();
  return value;
}

/**
 * One recorded disagreement as the list states it. A grade from an earlier season's roster is
 * stored a season on (a 2025-26 freshman is stored as 10); the line says what that page shows and
 * what it means now, so it never prints a grade the page does not show.
 */
export function conflictLine(
  p: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> & Partial<Pick<MergedPlayer, 'shownName'>>,
  c: RowConflict,
  i: number,
  record: MergedTeamRoster['record'] = 'maxpreps',
): RosterConflictLine {
  const page = c.source === null ? null : seasonPage(c.source);
  const base = {
    key: `${p.key}-${c.field}-${i}`,
    // The name the roster above shows for the player.
    name: p.shownName ?? p.fullName,
    field: FIELD_WORDS[c.field],
    shown: c.kept === null ? null : conflictValue(c.field, c.kept),
    sourceUrl: c.source,
    listBehind: false,
    listOverruled: false,
    listTwice: false,
    listWords: null,
  };
  const listWords = record === 'school' ? 'the school’s list' : 'MaxPreps’ roster';
  if (c.listTwice) {
    // The list names the player twice; the row shows its first row's value and the conflict holds the other's.
    return { ...base, other: conflictValue(c.field, c.other), now: null, derived: false, sourceLabel: listWords, listTwice: true, listWords };
  }
  if (c.listOverruled) {
    // The row shows the value a person marked as right from another page; the conflict holds the list's own.
    const from = elsewhereSource(p.provenance[c.field === 'position' ? 'positions' : c.field]);
    return {
      ...base,
      other: conflictValue(c.field, c.other),
      now: null,
      derived: false,
      sourceLabel: from ? conflictSourceLabel(from) : KIND_WORDS[c.kind],
      sourceUrl: from ? from.source : null,
      listOverruled: true,
      listWords,
    };
  }
  if (c.listBehind) {
    // The row shows the grade a person recorded from another page; the conflict holds the list's own, a season behind.
    const from = elsewhereSource(p.provenance.grade);
    return {
      ...base,
      shown: c.kept === null ? null : `${conflictValue('grade', c.kept)} (class of ${classOf(getRosterSeason(), Number(c.kept))})`,
      other: conflictValue('grade', c.other),
      now: null,
      derived: false,
      sourceLabel: from ? conflictSourceLabel(from) : KIND_WORDS[c.kind],
      sourceUrl: from ? from.source : null,
      listBehind: true,
      listWords,
    };
  }
  if (page) {
    const sourceLabel = `MaxPreps’ ${page.label}`;
    const since = seasonsSince(page.season);
    const then = Number(c.other) - since;
    if (c.field === 'grade' && /^\d+$/.test(c.other) && since > 0 && then >= 9) {
      return {
        ...base,
        other: conflictValue('grade', String(then)),
        now: conflictValue('grade', c.other),
        derived: false,
        sourceLabel,
      };
    }
    return { ...base, other: conflictValue(c.field, c.other), now: null, derived: false, sourceLabel };
  }
  return {
    ...base,
    other: conflictValue(c.field, c.other),
    now: null,
    derived: c.field === 'grade' && c.kind === 'maxpreps-career',
    sourceLabel: conflictSourceLabel(c),
  };
}

/** A provenance tag that is not the squad's list of record: the page the value was read from. */
function elsewhereSource(tag: MergedPlayer['provenance'][keyof MergedPlayer['provenance']]) {
  return tag !== null && tag !== 'list' ? tag : null;
}

function rowFor(team: TeamSlug, p: MergedPlayer, anchor: string | null): RosterRow {
  const facts: RosterFact[] = [];
  if (p.grade !== null) {
    facts.push({ text: gradeWord(p.grade), elsewhere: elsewhereSource(p.provenance.grade) !== null });
  }
  const position = rowPositionWords(p);
  if (position !== null) {
    facts.push({ text: position, elsewhere: elsewhereSource(p.provenance.positions) !== null });
  }
  if (p.height !== null) {
    facts.push({ text: p.height, elsewhere: elsewhereSource(p.provenance.height) !== null });
  }
  return {
    key: p.key,
    anchor,
    // Her nickname in it, as every roster shows it (lib/players/nickname.ts).
    name: p.shownName,
    nameElsewhere: elsewhereSource(p.provenance.name) !== null,
    jersey:
      p.jersey === null
        ? null
        : { text: p.jersey, elsewhere: elsewhereSource(p.provenance.jersey) !== null },
    captain: p.isCaptain,
    facts,
    profiles: profileLinks(p.profiles),
    clubs: p.playerId === null ? [] : playerClubGroups(team, p.playerId),
    commitment: p.playerId === null ? null : playerCommitLine(team, p.playerId),
  };
}

function hostLabel(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** What a source link backs up, in the order its label lists them. */
const USE_WORDS = {
  name: ['name', 'names'],
  grade: ['grade', 'grades'],
  position: ['position', 'positions'],
  number: ['number', 'numbers'],
  height: ['height', 'heights'],
  coaches: ['coaches', 'coaches'],
} as const;
type SourceUse = keyof typeof USE_WORDS;

const PROVENANCE_USE: Record<keyof MergedPlayer['provenance'], SourceUse> = {
  name: 'name',
  grade: 'grade',
  positions: 'position',
  jersey: 'number',
  height: 'height',
};

/** More pages than this from one site and kind fold into that site's team page. */
const FOLD_OVER = 2;

/** A source link's label: the site, or for MaxPreps what the page is (by its URL, not its kind). */
function siteLabel(kind: RowSourceKind, host: string, url: string): string {
  // A list put together here may place a player by a MaxPreps roster of another season: it says which.
  const page = kind.startsWith('maxpreps-') || kind === 'placement' ? seasonPage(url) : null;
  if (page) return `MaxPreps ${page.label}`;
  // Or by a named reporter's post: whose it is says more than "x.com".
  const reporter = kind === 'placement' ? reporterPost(url) : null;
  if (reporter) return `${reporter.name} (${reporter.outlet}) on X`;
  switch (kind) {
    case 'maxpreps-roster':
      return 'MaxPreps roster';
    case 'maxpreps-team':
      return 'MaxPreps team page';
    case 'maxpreps-jv':
      return 'MaxPreps JV roster';
    case 'maxpreps-freshman':
      return 'MaxPreps freshman roster';
    case 'maxpreps-career':
      return 'MaxPreps career';
    case 'school-pdf':
      return `${host} roster PDF`;
    default:
      return host;
  }
}

function usesText(uses: Map<SourceUse, number>): string {
  return (Object.keys(USE_WORDS) as SourceUse[])
    .filter((u) => uses.has(u))
    .map((u) => USE_WORDS[u][uses.get(u)! === 1 ? 0 : 1])
    .join(', ');
}

/**
 * Every page behind a value the list shows, so each † can be checked: MaxPreps' roster first,
 * then one link per source URL in first-use order, labelled with the site and what it supplied
 * ("MaxPreps JV roster: grade", "losgatosathletics.org: coaches").
 *
 * Deduplicated by URL, never by site: MaxPreps' career, JV and team pages each back up values the
 * roster page does not carry. Where one site supplied a value from a separate page per player
 * (Saratoga's and Lynbrook's player profiles), the pages fold into the one team roster page the
 * enrichment file lists for that site, which links to every profile. Disagreements are linked
 * where they are listed, not here: they are not values the list shows.
 */
function sourceLinks(team: MergedTeamRoster, players: MergedPlayer[]): RosterSourceLink[] {
  interface Entry {
    url: string;
    host: string;
    kind: RowSourceKind;
    uses: Map<SourceUse, number>;
    names: string[];
  }
  const entries = new Map<string, Entry>();
  const note = (url: string | null, kind: RowSourceKind, use: SourceUse, name?: string) => {
    // A list no public page carries has nothing to link; MaxPreps' roster page is the first link already.
    if (url === null || url === team.rosterUrl) return;
    const host = hostLabel(url);
    if (!host) return;
    let e = entries.get(url);
    if (!e) {
      e = { url, host, kind, uses: new Map(), names: [] };
      entries.set(url, e);
    }
    e.uses.set(use, (e.uses.get(use) ?? 0) + 1);
    if (name && !e.names.includes(name)) e.names.push(name);
  };
  for (const p of players) {
    for (const field of Object.keys(PROVENANCE_USE) as Array<keyof MergedPlayer['provenance']>) {
      const source = elsewhereSource(p.provenance[field]);
      if (source) note(source.source, source.kind, PROVENANCE_USE[field], p.lastName ?? p.fullName);
    }
  }
  for (const c of team.coaches) {
    const kind =
      team.sources.find((s) => s.url === c.source)?.kind ??
      (hostLabel(c.source) === 'maxpreps.com' ? 'maxpreps-team' : 'school-site');
    note(c.source, kind, 'coaches');
  }

  const groups = new Map<string, Entry[]>();
  for (const e of entries.values()) {
    // A coaches page is linked as itself: only runs of per-player pages fold into the roster page.
    const coachesOnly = e.uses.size === 1 && e.uses.has('coaches');
    const key = `${e.host} ${e.kind}${coachesOnly ? ' coaches' : ''}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  const links: RosterSourceLink[] = [];
  if (team.rosterUrl) links.push({ label: 'MaxPreps roster', url: team.rosterUrl });
  for (const group of groups.values()) {
    const { host, kind } = group[0];
    const label = siteLabel(kind, host, group[0].url);
    // MaxPreps career and JV pages are never folded: each backs up values the roster page lacks.
    if (group.length > FOLD_OVER && !kind.startsWith('maxpreps-')) {
      const teamPage = team.sources.find(
        (s) => s.kind === kind && hostLabel(s.url) === host && !entries.has(s.url),
      );
      if (teamPage) {
        const uses = new Map<SourceUse, number>();
        for (const e of group) for (const [u, n] of e.uses) uses.set(u, (uses.get(u) ?? 0) + n);
        links.push({ label: `${label}: ${usesText(uses)} (player pages)`, url: teamPage.url });
        continue;
      }
    }
    const labels = group.map((e) => `${siteLabel(e.kind, e.host, e.url)}: ${usesText(e.uses)}`);
    group.forEach((e, i) => {
      // Two pages that would read the same ("lahstalon.org: grade" twice) say whose values they hold.
      const clash = labels.filter((l) => l === labels[i]).length > 1;
      const who =
        e.names.length > 2 ? `${e.names.slice(0, 2).join(', ')} +${e.names.length - 2}` : e.names.join(', ');
      links.push({ label: clash && who ? `${labels[i]} (${who})` : labels[i], url: e.url });
    });
  }
  return links;
}

/**
 * The kinds of page the list's †-marked values came from, in first-use order, as the footnote
 * names them ("the school's athletics site", "a news story", "MaxPreps' 2025-26 roster"): the
 * footnote names only sources this team's list actually uses.
 */
function elsewhereSources(players: MergedPlayer[]): string[] {
  const urls = new Map<string, Set<string>>();
  for (const p of players) {
    for (const tag of Object.values(p.provenance)) {
      const source = elsewhereSource(tag);
      if (!source) continue;
      const page =
        source.source !== null && (source.kind.startsWith('maxpreps-') || source.kind === 'placement') ? seasonPage(source.source) : null;
      const key = page ? `MaxPreps’ ${page.label}` : source.kind;
      urls.set(key, (urls.get(key) ?? new Set()).add(source.source ?? ''));
    }
  }
  return [...urls].map(([key, set]) => {
    const words = FOOTNOTE_WORDS[key as RowSourceKind];
    return words ? words[set.size === 1 ? 0 : 1] : key;
  });
}

/** `{ clubTeams }` for a build that groups and a roster with a link to a team; nothing otherwise, so no other view gains a key. */
function clubTeamsOf(rows: readonly RosterRow[]): { clubTeams?: SummaryGroup[] } {
  const groups = HAS_CLUB_TEAM_GROUPS ? summarizeClubTeams(rows) : null;
  return groups === null ? {} : { clubTeams: groups };
}

/**
 * The roster section for any registry team, in every league. null only for a slug lib/players/rosters.ts
 * does not hold (not a registry team), so the team page never prints an empty state for something
 * that does not exist. A team no run has covered yet has status 'pending' and says so; one whose
 * fetch failed with nothing to fall back on has status 'error'; one MaxPreps lists no players for
 * has status 'empty', and shows its school's own list when one is on file. Never throws for a registry slug.
 */
export function buildRosterView(slug: TeamSlug): RosterView | null {
  const team = getEnrichedTeamRoster(slug);
  if (!team) return null;

  const players = sortedPlayers(team);
  const anchors = playerAnchors(team.players);
  const rows = players.map((p) => rowFor(slug, p, anchors.get(p.key) ?? null));

  const conflicts: RosterConflictLine[] = players.flatMap((p) => p.conflicts.map((c, i) => conflictLine(p, c, i, team.record)));
  const schoolList = team.record === 'school' ? team.lists.find((l) => l.source === 'school') : undefined;

  return {
    teamName: team.name,
    status: team.status,
    record: team.record,
    maxprepsCount: team.lists.find((l) => l.source === 'maxpreps')?.count ?? 0,
    rows,
    showNumbers: rows.some((r) => r.jersey !== null),
    numberChars: Math.max(0, ...rows.map((r) => r.jersey?.text.length ?? 0)),
    jvLeftOut: team.jvLeftOut,
    hasElsewhere: rows.some((r) => r.nameElsewhere || r.jersey?.elsewhere || r.facts.some((f) => f.elsewhere)),
    hasDerivedGrade: players.some((p) => elsewhereSource(p.provenance.grade)?.derived === true),
    profilePlatforms: PROFILE_ORDER.filter(
      (k) => k !== 'maxpreps' && players.some((p) => p.profiles.some((x) => x.platform === k)),
    ).map((k) => PROFILE_WORDS[k].footnote),
    hasClaimedMaxPreps: players.some((p) => p.profiles.some((x) => x.platform === 'maxpreps')),
    hasClubs: rows.some((r) => r.clubs.length > 0),
    hasListedClub: rows.some((r) => r.clubs.some((g) => g.status === 'unknown')),
    ...clubTeamsOf(rows),
    hasCommitments: rows.some((r) => r.commitment !== null),
    commitsCheckedOn: dateWithYear(getCommitsFile().capturedAt),
    recruitingHref: rows.some((r) => r.commitment !== null || r.clubs.length > 0 || r.profiles.length > 0)
      ? `/recruiting#${slug}`
      : null,
    coaches: team.coaches.map((c, i) => ({ key: `${c.name}-${i}`, name: c.name, role: c.role })),
    conflicts,
    sources: sourceLinks(team, players),
    rosterUrl: team.rosterUrl,
    asOf: team.fetchedAt ? shortDate(toLocalTimestamp(team.fetchedAt)) : null,
    schoolListAsOf: schoolList?.readAt ? dateWithYear(`${schoolList.readAt}T12:00:00`) : null,
    elsewhereSources: elsewhereSources(players),
    otherRosters: team.otherRosters,
  };
}
