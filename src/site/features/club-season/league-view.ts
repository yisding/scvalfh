/**
 * The NCVA league's pages as words and links (DESIGN §41; docs/MULTI-SPORT.md, "Ready to build", item 5a): an age
 * group's page (`/club-season/<season>/<key>/<age group>`), a round's page under it, and a club team's season page
 * (`/clubs/<club>/<season>/<team>`). The counting and the drawing are src/domain/club-season/club-season.ts; this module chooses every
 * word the pages print and every link they carry, so tests/site/features/club-season/club-league.test.ts can read them over the real files.
 *
 * The event files are read through src/store/club-season/ncva.ts (`ncvaEvents`, at build time, never imported), only inside a page's
 * render, `generateStaticParams` or `generateMetadata`: each function here is called from there. Outside the volleyball
 * build (and on the Worker) `ncvaEvents()` is [], so every params list is [] and every view null: the routes prerender
 * nothing and 404 (HAS_CLUB_LEAGUE).
 *
 * Links. A team whose `clubSlug` names a record of the clubs file (`clubHasRecord`, the one check of every producer of a
 * team address) has a season page, and every mention of it links there; any other team is plain text everywhere. A team page links its age groups' pages, its club's page and each opponent that has a page.
 *
 * Players. A team page lists the team's "Roster" (DESIGN §43; owner decision, 2026-12-13): every player the NCVA's
 * league roster of the team names, by the two names the kept copy holds and with her jersey number there
 * (src/store/clubs/league-rosters.ts, read at build time), and with them the players on this site's varsity rosters and JV lists (the rule /clubs/<slug> names players
 * by, src/store/clubs/clubs.ts) whose club link cites one of the team's rows on that roster (src/domain/clubs/club-teams.ts
 * `playersOf`): each of those by her high school roster's own spelling, with the school, the grade and position on
 * its roster, a link to the row on the school's team page and the sources, in place of the roster row that is hers
 * (whose number she keeps). A player with no such link is a number and a name and nothing more. The page's title and description name no player. No coach, official or staff member and no
 * work assignment is shown anywhere.
 */
import {
  getClub,
  getAffiliatedPlayer,
  getJvClubAffiliations,
  getVarsityClubAffiliations,
} from '../../../store/clubs/clubs';
import { type ClubAffiliation, clubDisplayName } from '../../../domain/clubs/clubs-schema';
import {
  pacificDay,
  type NcvaMatch,
  type NcvaPool,
  type NcvaSeat,
  type NcvaTeam,
} from '../../../domain/club-season/ncva-event-schema';
import { joinClubTeams } from '../../../domain/clubs/club-teams';
import { clubRecruiting } from '../../../store/clubs/club-recruiting';
import { classesOfTeam, recruitingOf, type ClubRecruiting } from '../../../domain/clubs/club-recruiting';
import { leagueRosters } from '../../../store/clubs/league-rosters';
import { rosterOfRows, type LeagueRosters } from '../../../domain/clubs/league-rosters';
import { clubPlayerIndex } from '../../../store/clubs/club-player-index';
import { type ClubPlayerIndex, type ClubPersonView } from '../../../domain/clubs/club-player-index';
import type { ProfilePlatform } from '../../../domain/players/player-profile';
import { nameKey } from '../../../domain/names/name-compare';
import { nicknameInQuotes } from '../../../domain/names/nickname-quotes';
import { getEnrichedTeamRoster } from '../../../store/players/rosters';
import { dateWithYear, longDate, monthDay, timeOfDayPT, toLocalTimestamp } from '../../../core/dates';
import { gradeWord } from '../../words/grade-word';
import {
  ageGroupPath,
  ageGroupTitle,
  bracketColumns,
  dayPath,
  leagueOf,
  matchNumber,
  ordinal,
  pointsWords,
  poolTable,
  scoreWords,
  seatSourceWords,
  setsWords,
  standingsHavePoints,
  teamPath,
  teamSeason,
  teamTitleAmong,
  type LeagueAgeGroup,
  type LeagueIndex,
  type LeaguePool,
  type LeagueRound,
} from '../../../domain/club-season/club-season';
import { ncvaEventFile, ncvaEvents } from '../../../store/club-season/ncva';
import { type NcvaEventEntry } from '../../../domain/club-season/ncva-event-files';
import { HAS_CLUB_LEAGUE } from '../../../catalog/sports/features';
import { aliasesOf, followEntry } from './follow/follow-script';
import { numbered, schoolName } from '../../words/source-hosts';
import { sourceLabel } from '../../shared/clubs/source-words';
import { statusWords } from '../../shared/clubs/tie-words';
import { playerAnchors, rowPositionWords } from '../../shared/players/player-anchors';
import { profileLinks, type RosterProfileLink } from '../../shared/players/profile-links';
import { playerCommitLine, type RosterCommitLine } from '../../shared/players/commit-line';

// ---------------------------------------------------------------- entries and params

/** The build's league files: every registered NCVA event's, in the volleyball build at build time; [] anywhere else. */
export function leagueEntries(): readonly NcvaEventEntry[] {
  return HAS_CLUB_LEAGUE ? ncvaEvents() : [];
}

export function entryOf(season: string, key: string): NcvaEventEntry | undefined {
  return HAS_CLUB_LEAGUE ? ncvaEventFile(key, season) : undefined;
}

/** Whether a club slug has a record in the clubs file: the check every team address passes (`teamPath`, DESIGN §41.1). */
export function clubHasRecord(clubSlug: string): boolean {
  return getClub(clubSlug) !== undefined;
}

/** Every age group page: `{ season, key, ageGroup }`. */
export function ageGroupParams(): { season: string; key: string; ageGroup: string }[] {
  return leagueEntries().flatMap((e) => leagueOf(e.file).ageGroups.map((a) => ({ season: e.season, key: e.info.key, ageGroup: a.slug })));
}

/** Every round page with its results shown: `{ season, key, ageGroup, round }`. A hidden round has no page. */
export function roundParams(): { season: string; key: string; ageGroup: string; round: string }[] {
  return leagueEntries().flatMap((e) =>
    leagueOf(e.file).ageGroups.flatMap((a) =>
      a.rounds.filter((r) => r.shown).map((r) => ({ season: e.season, key: e.info.key, ageGroup: a.slug, round: r.slug })),
    ),
  );
}

/**
 * Every team season page: `{ slug, season, team }` for each team with a club record (`clubHasRecord`), once a season: a
 * team (its code) in two events of one season is one team with one page (`buildTeamView` shows each event).
 */
export function teamParams(): { slug: string; season: string; team: string }[] {
  const seen = new Set<string>();
  return leagueEntries().flatMap((e) =>
    e.file.teams
      .filter((t) => teamPath(e.season, t, clubHasRecord) !== null)
      .map((t) => ({ slug: t.clubSlug!, season: e.season, team: t.slug }))
      .filter((p) => {
        const k = `${p.slug}/${p.season}/${p.team}`;
        return seen.has(k) ? false : (seen.add(k), true);
      }),
  );
}

/**
 * Every team with a page (`teamPath` with `clubHasRecord`: a `clubSlug` with no record in the clubs file has none), once a
 * season and club whatever events hold it, with its events, in the registry's order.
 */
export function seasonTeams(entries: readonly NcvaEventEntry[]): { season: string; found: { entry: NcvaEventEntry; team: NcvaTeam }[] }[] {
  const seen = new Set<string>();
  const out: { season: string; found: { entry: NcvaEventEntry; team: NcvaTeam }[] }[] = [];
  for (const entry of entries) {
    for (const team of entry.file.teams) {
      if (team.clubSlug === null || teamPath(entry.season, team, clubHasRecord) === null) continue;
      const key = `${entry.season}/${team.clubSlug}/${team.slug}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ season: entry.season, found: teamInSeason(team.clubSlug, entry.season, team.slug, entries) });
    }
  }
  return out;
}

/** The events of a season a team is in, each with its record of the team, in the registry's order. */
export function teamInSeason(
  clubSlug: string,
  season: string,
  teamSlug: string,
  entries: readonly NcvaEventEntry[] = leagueEntries(),
): { entry: NcvaEventEntry; team: NcvaTeam }[] {
  return entries.flatMap((entry) => {
    if (entry.season !== season) return [];
    const team = entry.file.teams.find((t) => t.slug === teamSlug);
    return team && team.clubSlug === clubSlug ? [{ entry, team }] : [];
  });
}

// ---------------------------------------------------------------- shared words

/** 'Dec 11, 2026, 11:12 PM PT': when the file was read. */
export function readStamp(fetchedAt: string): string {
  const local = toLocalTimestamp(fetchedAt);
  return `${dateWithYear(local)}, ${timeOfDayPT(local)}`;
}

/** The line every league page carries: 'Scores as of Dec 11, 2026, 11:12 PM PT, from the NCVA’s results on TM2Sign'. */
export function stampLine(fetchedAt: string): string {
  return `Scores as of ${readStamp(fetchedAt)}, from the NCVA’s results on TM2Sign`;
}

/** 'NCVA Girls Power League 2025-26': the event as a page names it. */
export function eventWords(entry: NcvaEventEntry): string {
  return `NCVA ${entry.info.title} ${entry.season}`;
}

/** A team as a page prints it: the row's own name (a team's name can differ between its rows), its club, its page. */
export interface TeamRef {
  name: string;
  club: string | null;
  /** Its season page, or null: a team without a club record is plain text. */
  href: string | null;
  /** Its follow entry (`<season>/<slug>`, what a follow list stores) when it has a season page, else null. */
  follow: string | null;
}

export function teamRef(league: LeagueIndex, season: string, row: number): TeamRef {
  const t = league.teamOfRow.get(row)!;
  const href = teamPath(season, t.team, clubHasRecord);
  return { name: t.row.name, club: t.row.club, href, follow: href === null ? null : followEntry(season, t.team.slug) };
}

/** A pool's or bracket's anchor on its round page: its label in lower case ('16r1g1p1'). */
export function poolAnchor(pool: Pick<NcvaPool, 'label'>): string {
  return pool.label.toLowerCase();
}

export function roundPath(season: string, key: string, ageGroup: LeagueAgeGroup, round: LeagueRound): string {
  return `${ageGroupPath(season, key, ageGroup)}/${round.slug}`;
}

/** '9:00 AM PT' */
export function startTime(start: string): string {
  return timeOfDayPT(toLocalTimestamp(start));
}

/** 'Saturday, January 31, 2026' for a Pacific day key. */
export function dayHeading(day: string): string {
  return `${longDate(`${day}T12:00:00`)}, ${day.slice(0, 4)}`;
}

// ---------------------------------------------------------------- a match row

export interface MatchSideView {
  /** The team in the seat, or null while it is not filled. */
  team: TeamRef | null;
  /** Where the seat's team comes from, in words ('Winner of match 1'), or null for a seat seeded directly. */
  slot: string | null;
  /** Sets won, or null before a result. */
  sets: number | null;
  result: 'won' | 'lost' | null;
}

export interface MatchView {
  key: string;
  /** 'Match 3', or the bracket's name for a one-match bracket. */
  label: string;
  time: string;
  /** 'Jan 10' when the round is played on more than one day, so a row says which; null in a one-day round. */
  day: string | null;
  /** The start as an ISO instant, for `<time dateTime>`. */
  dateTime: string;
  court: string;
  site: string;
  sides: [MatchSideView, MatchSideView];
  /** Each set's points, position one's first: '25-22, 21-25, 15-12'; null before a result. */
  points: string | null;
  /** 'No result posted' for a match with no result; null otherwise. */
  status: string | null;
}

export function matchLabel(match: NcvaMatch, pool: NcvaPool): string {
  const n = matchNumber(match, pool);
  return n === null ? pool.name : `Match ${n}`;
}

function sideView(league: LeagueIndex, season: string, seat: NcvaSeat, winner: number | null, pool: NcvaPool): MatchSideView {
  return {
    team: seat.team === null ? null : teamRef(league, season, seat.team),
    slot: seat.from === null ? null : seatSourceWords(league, seat.from, pool),
    sets: seat.sets,
    result: winner === null || seat.team === null ? null : winner === seat.team ? 'won' : 'lost',
  };
}

/** 'Jan 10': a match's Pacific day, for a row of a round that is played on more than one. */
export function startDay(start: string): string {
  return monthDay(toLocalTimestamp(start));
}

function matchView(league: LeagueIndex, season: string, match: NcvaMatch, pool: NcvaPool, withDay: boolean): MatchView {
  const { court, site } = courtOf(league, match.courtId);
  return {
    key: String(match.id),
    label: matchLabel(match, pool),
    time: startTime(match.start),
    day: withDay ? startDay(match.start) : null,
    dateTime: match.start,
    court,
    site,
    sides: [sideView(league, season, match.one, match.winner, pool), sideView(league, season, match.two, match.winner, pool)],
    points: match.points.length > 0 ? pointsWords(match.points) : null,
    status: match.one.sets === null ? 'No result posted' : null,
  };
}

const siteCache = new WeakMap<LeagueIndex, Map<number, { court: string; site: string }>>();

export function courtOf(league: LeagueIndex, courtId: number): { court: string; site: string } {
  let map = siteCache.get(league);
  if (!map) {
    const sites = new Map(league.file.sites.map((s) => [s.id, s.name]));
    map = new Map(league.file.courts.map((c) => [c.id, { court: c.name, site: sites.get(c.siteId) ?? '' }]));
    siteCache.set(league, map);
  }
  return map.get(courtId) ?? { court: '', site: '' };
}

// ---------------------------------------------------------------- the age group page

export interface StandingColumn {
  roundId: number;
  /** The round's abbreviation for the eye ('R3') and its name for a screen reader ('League 1'). */
  short: string;
  long: string;
}

export interface StandingRowView {
  key: string;
  place: number | null;
  team: TeamRef;
  /** The total league score as given ('1341.75'), or null. */
  score: string | null;
  /** Per column: the finish and the round's league score, as given, or null where the line has none. */
  cells: ({ finish: number | null; score: string | null } | null)[];
}

export interface RoundLinkView {
  key: string;
  name: string;
  /** The round page, or null for a round whose results are not public. */
  href: string | null;
  /** '3 groups · 12 pools · 4 brackets · 96 matches', or why there is nothing. */
  summary: string;
  standingsRound: boolean;
}

export interface AgeGroupView {
  title: string;
  /** 'NCVA Girls Power League 2025-26' */
  event: string;
  stamp: string;
  /** The age group's days, as the source lists them: 'Jan 31, 2026 to May 3, 2026'. */
  dates: string | null;
  columns: StandingColumn[];
  standings: StandingRowView[];
  /** Whether any line gives a total score: the Score column prints only then. */
  hasScore: boolean;
  /** The note over the table: whose order it is and what the columns hold. */
  orderNote: string;
  /** The table's caption. */
  caption: string;
  /** Why there are no standings, or null when there are. */
  noStandings: string | null;
  rounds: RoundLinkView[];
  teamCount: number;
  /** The matches of its public rounds, played or not. */
  matchCount: number;
  /** Of those, the matches with a result. */
  resultCount: number;
}

const countWords = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Why an age group has no standings, in one wording for its page and its teams' pages: a round still hidden, or none. */
export function noStandingsWords(roundHidden: boolean): string {
  return roundHidden
    ? 'No standings yet: the NCVA publishes an age group’s standings only once every one of its rounds has public results.'
    : 'No standings: the NCVA has not published standings for this age group.';
}

function roundSummary(round: LeagueRound): string {
  if (!round.shown) return 'Results not public: the NCVA has not published this round’s results.';
  const pools = round.groups.reduce((n, g) => n + g.pools.filter((p) => p.pool.kind === 'pool').length, 0);
  const brackets = round.groups.reduce((n, g) => n + g.pools.filter((p) => p.pool.kind === 'bracket').length, 0);
  return [
    countWords(round.groups.length, 'group'),
    pools > 0 ? countWords(pools, 'pool') : null,
    brackets > 0 ? countWords(brackets, 'bracket') : null,
    countWords(round.matchCount, 'match', 'matches'),
  ]
    .filter((p): p is string => p !== null)
    .join(' · ');
}

export function datesWords(dates: readonly string[]): string | null {
  if (dates.length === 0) return null;
  const sorted = [...dates].sort();
  const first = dateWithYear(`${sorted[0]}T12:00:00`);
  const last = dateWithYear(`${sorted.at(-1)!}T12:00:00`);
  return first === last ? first : `${first} to ${last}`;
}

export function findAgeGroup(entry: NcvaEventEntry, slug: string): LeagueAgeGroup | undefined {
  return leagueOf(entry.file).ageGroups.find((a) => a.slug === slug);
}

/**
 * The words over an age group's standings and its caption, by the order of its lines (`LeagueAgeGroup.order`): the
 * NCVA's, by league points; or, where the NCVA gives no points, the site's, by each team's last finish (DESIGN §41.12),
 * naming the round that is for all but the teams that stopped earlier.
 */
export function orderWords(ag: Pick<LeagueAgeGroup, 'order' | 'standings'>, title: string, hasScore: boolean): { orderNote: string; caption: string } {
  const columns = `For each round, the team’s finish${hasScore ? ', then the league points it earned there' : ''}.`;
  if (ag.order.kind === 'points') {
    return {
      orderNote: `The NCVA’s order, with each place, finish and league score as the NCVA gives it. ${columns}`,
      caption: `${title} standings, in the NCVA’s order`,
    };
  }
  const round = ag.order.round;
  const earlier = round === null ? 0 : ag.standings.filter((s) => !s.rounds.some((x) => x.roundId === round.id && x.finish !== null)).length;
  const which =
    round === null ? '' : earlier === 0 ? ` (${round.name} for every team)` : ` (${round.name} for all but ${earlier === 1 ? 'one team' : `${earlier} teams`})`;
  return {
    orderNote:
      `The NCVA gives no league points in this age group, and its own list follows the first round’s pools, so this ` +
      `order is the site’s: by each team’s finish in the last round it played${which}, the best first. Each finish is ` +
      `as the NCVA gives it. ${columns}`,
    caption: `${title} standings, by each team’s finish in the last round it played`,
  };
}

/** An age group's page, or null for an address the build does not have. */
export function buildAgeGroupView(season: string, key: string, slug: string): AgeGroupView | null {
  const entry = entryOf(season, key);
  if (!entry) return null;
  const league = leagueOf(entry.file);
  const ag = findAgeGroup(entry, slug);
  if (!ag) return null;

  const columns: StandingColumn[] = ag.rounds
    .filter((r) => ag.standings.some((s) => s.rounds.some((x) => x.roundId === r.round.id && (x.finish !== null || x.score !== null))))
    .map((r) => ({ roundId: r.round.id, short: r.round.abbreviation || r.round.name, long: r.round.name }));
  const standings = ag.standings.map((s): StandingRowView => {
    const byRound = new Map(s.rounds.map((x) => [x.roundId, x]));
    return {
      key: String(s.team),
      place: s.place,
      team: teamRef(league, season, s.team),
      score: s.score === null ? null : scoreWords(s.score),
      cells: columns.map((c) => {
        const x = byRound.get(c.roundId);
        return x ? { finish: x.finish, score: x.score === null ? null : scoreWords(x.score) } : null;
      }),
    };
  });
  const hidden = ag.rounds.some((r) => !r.shown);
  const hasScore = standingsHavePoints(ag.standings);
  const title = ageGroupTitle(ag.ageGroup);
  const { orderNote, caption } = orderWords(ag, title, hasScore);
  const rows = new Set(entry.file.teams.flatMap((t) => t.rows.filter((r) => r.ageGroupId === ag.ageGroup.id).map((r) => r.id)));
  return {
    title,
    event: eventWords(entry),
    stamp: stampLine(entry.file.fetchedAt),
    dates: datesWords(ag.ageGroup.dates),
    columns,
    standings,
    hasScore,
    orderNote,
    caption,
    noStandings: standings.length > 0 ? null : noStandingsWords(hidden),
    rounds: ag.rounds.map((r) => ({
      key: String(r.round.id),
      name: r.round.name,
      href: r.shown ? roundPath(season, key, ag, r) : null,
      summary: roundSummary(r),
      standingsRound: r.round.standingsRound,
    })),
    teamCount: rows.size,
    matchCount: ag.rounds.filter((r) => r.shown).reduce((n, r) => n + r.matchCount, 0),
    resultCount: ag.rounds
      .filter((r) => r.shown)
      .reduce((n, r) => n + r.groups.reduce((k, g) => k + g.pools.reduce((j, p) => j + p.matches.filter((m) => m.one.sets !== null).length, 0), 0), 0),
  };
}

// ---------------------------------------------------------------- the round page

export interface PoolRowView {
  key: string;
  seed: number | null;
  finish: number | null;
  team: TeamRef;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
}

export interface PoolView {
  kind: 'pool';
  key: string;
  anchor: string;
  name: string;
  /** 'Final order as the NCVA states it' or why there is none. */
  note: string;
  rows: PoolRowView[];
  hasFinish: boolean;
  matches: MatchView[];
}

export interface BracketView {
  kind: 'bracket';
  key: string;
  anchor: string;
  name: string;
  /** 'The winner finishes 1st' when the source says what the bracket decides; null otherwise. */
  note: string | null;
  columns: MatchView[][];
}

export interface GroupView {
  key: string;
  anchor: string;
  name: string;
  meta: string;
  pools: (PoolView | BracketView)[];
}

export interface RoundView {
  ageGroup: string;
  ageGroupHref: string;
  round: string;
  event: string;
  stamp: string;
  /** The round's days, each with its day page: 'Saturday, January 31, 2026', or two of them. */
  days: { heading: string; href: string }[];
  groups: GroupView[];
  matchCount: number;
  /** The round before and after it in the age group, with a page. */
  prev: { name: string; href: string } | null;
  next: { name: string; href: string } | null;
}

function poolView(league: LeagueIndex, season: string, p: LeaguePool, withDay: boolean): PoolView | BracketView {
  const { pool } = p;
  if (pool.kind === 'bracket') {
    return {
      kind: 'bracket',
      key: String(pool.id),
      anchor: poolAnchor(pool),
      name: pool.name,
      note: pool.winnerFinishes === null ? null : `The winner finishes ${ordinal(pool.winnerFinishes)}`,
      columns: bracketColumns(p.matches).map((col) => col.map((m) => matchView(league, season, m, pool, withDay))),
    };
  }
  const stated = league.places.get(pool.id);
  const table = poolTable(p.matches, stated, pool.complete, pool.teams);
  const hasFinish = table.some((r) => r.finish !== null);
  return {
    kind: 'pool',
    key: String(pool.id),
    anchor: poolAnchor(pool),
    name: pool.name,
    note: hasFinish
      ? 'Finish as the NCVA’s later seats state it.'
      : pool.complete
        ? stated !== undefined && stated.size > 0
          ? 'Seed order; the NCVA’s later seats state no whole order of finish for this pool.'
          : 'Seed order; the NCVA states no order of finish for this pool.'
        : 'Seed order; the pool is not complete.',
    hasFinish,
    rows: table.map((r) => ({
      key: String(r.row),
      seed: r.seed,
      finish: r.finish,
      team: teamRef(league, season, r.row),
      won: r.won,
      lost: r.lost,
      setsWon: r.setsWon,
      setsLost: r.setsLost,
    })),
    matches: p.matches.map((m) => matchView(league, season, m, pool, withDay)),
  };
}

function daysOf(season: string, matches: readonly NcvaMatch[]): { heading: string; href: string }[] {
  return [...new Set(matches.map((m) => pacificDay(m.start)))].sort().map((d) => ({ heading: dayHeading(d), href: dayPath(season, d) }));
}

/** A round's page, or null for an address the build does not have (a hidden round has none). */
export function buildRoundView(season: string, key: string, ageGroupSlugParam: string, roundSlug: string): RoundView | null {
  const entry = entryOf(season, key);
  if (!entry) return null;
  const league = leagueOf(entry.file);
  const ag = findAgeGroup(entry, ageGroupSlugParam);
  if (!ag) return null;
  const i = ag.rounds.findIndex((r) => r.slug === roundSlug);
  const round = ag.rounds[i];
  if (!round || !round.shown) return null;
  const link = (r: LeagueRound | undefined) => (r && r.shown ? { name: r.round.name, href: roundPath(season, key, ag, r) } : null);
  const all = round.groups.flatMap((g) => g.pools.flatMap((p) => p.matches));
  // A round on two days (114 pools of the 2025-26 league are split over a weekend): each row then says its day.
  const withDay = new Set(all.map((m) => pacificDay(m.start))).size > 1;
  return {
    ageGroup: ageGroupTitle(ag.ageGroup),
    ageGroupHref: ageGroupPath(season, key, ag),
    round: round.round.name,
    event: eventWords(entry),
    stamp: stampLine(entry.file.fetchedAt),
    days: daysOf(season, all),
    groups: round.groups.map((g) => {
      const n = g.pools.reduce((k, p) => k + p.matches.length, 0);
      return {
        key: String(g.group.id),
        anchor: `group-${g.group.abbreviation.toLowerCase() || g.group.id}`,
        name: g.group.name,
        meta: countWords(n, 'match', 'matches'),
        pools: g.pools.map((p) => poolView(league, season, p, withDay)),
      };
    }),
    matchCount: round.matchCount,
    prev: link(ag.rounds.slice(0, i).reverse().find((r) => r.shown)),
    next: link(ag.rounds.slice(i + 1).find((r) => r.shown)),
  };
}

// ---------------------------------------------------------------- the team page

export interface TeamMatchView {
  key: string;
  time: string;
  dateTime: string;
  court: string;
  site: string;
  /** 'League 1 · Seeds 1-12 · Pool 1', linking the pool or bracket on its round page. */
  where: string;
  whereHref: string;
  /** The age group, when the team plays in two. */
  ageGroup: string | null;
  opponent: TeamRef | null;
  /** Where the opponent's seat comes from, while it is not filled. */
  opponentSlot: string | null;
  /** 'Won', 'Lost', or null (a split match prints its sets and no word; a match with no result says so in `status`). */
  result: 'Won' | 'Lost' | null;
  /** '2-1', from the team's side. */
  sets: string | null;
  /** '25-22, 21-25, 15-12', from the team's side. */
  points: string | null;
  status: string | null;
}

export interface TeamDayView {
  day: string;
  heading: string;
  /** The day of play's page, which lists the local teams' matches of the day. */
  href: string;
  matches: TeamMatchView[];
}

export interface TeamStandingView {
  key: string;
  ageGroup: string;
  ageGroupHref: string;
  /** The name it is entered under in that age group. */
  name: string;
  /** 'Place 3 of 128 · 1341.75 points', or why there is none. */
  line: string;
  rounds: { key: string; name: string; finish: string | null; score: string | null }[];
}

export interface TeamPlayerView {
  key: string;
  name: string;
  school: { name: string; href: string; slug: string };
  facts: string[];
  status: string;
  sources: { label: string; url: string }[];
}

/** A college commitment on a roster line. */
export interface TeamCommitView {
  /** 'Committed' or 'Signed'. */
  label: string;
  /** What a screen reader hears before the college ("college commitment"). */
  srLabel: string;
  /** The college; `href` is a tracked player's row on /commits, null for a player of no tracked roster (plain text). */
  college: { name: string; href: string | null };
  /** Another sport than this build's, in words; null otherwise. */
  sport: string | null;
}

/** One line of a team's roster: a player the league roster names, or a tracked player whose club link cites the team. */
export interface TeamRosterRowView {
  key: string;
  /**
   * A tracked player's name as the site shows it everywhere (her high school roster's, with the nickname most
   * sources use: MergedPlayer.shownName); any other player's as the league roster spells it, a nickname in quotes.
   */
  name: string;
  /**
   * Her jersey number on the league roster ('7'); null where the copy has none for her, and for a tracked player the
   * roster does not list. A tracked player's is the club roster's number, never her high school's.
   */
  number: string | null;
  /** Her row on this site (school, grade, school position) when a club link ties her to the team; null for any other player. */
  player: TeamPlayerView | null;
  /** Her college commitment, where a public page gives one (DESIGN §43.6); null for most rows. */
  commitment: TeamCommitView | null;
  /** Her own recruiting pages, in the school rosters' order and words ("NCSA profile", "SportsRecruits profile"); [] for most rows. */
  profiles: RosterProfileLink[];
  /**
   * The high school a club person's own recruiting pages say she attends (DESIGN §47); null for a tracked player (her
   * school is `player`'s) and for a player whose pages name none.
   */
  school: TeamRowSchoolView | null;
}

/** A club person's high school as her own pages name it (DESIGN §47). */
export interface TeamRowSchoolView {
  /** A school this site covers by its name here; any other as her pages name it. */
  name: string;
  /** The school's page on this site, when it covers it; null for any other. */
  href: string | null;
  /** The covered school's slug (its monogram); null for any other. */
  slug: string | null;
  /** 'Pleasanton, CA', as her pages give it, for a school this site does not cover; null where they give none, and for a covered one. */
  place: string | null;
  /**
   * Her class (graduation year) as her pages give it, null where they give none: shown with the school, since no
   * school roster of this site lists her to give her grade (the owner's ask of 2026-12-14).
   */
  classOf: number | null;
}

/** A team's roster for its season page (DESIGN §43). */
export interface TeamRosterView {
  /** Every player, by jersey number: the league roster's rows and the tracked players whose links cite the team. */
  rows: TeamRosterRowView[];
  /** How many rows carry a school: a tracked player's. */
  withSchool: number;
  /** How many rows carry a high school their own recruiting pages give (a club person's, DESIGN §47). */
  withPageSchool: number;
  /** Whether any row shows a recruiting page or a commitment: the note says where they are from only then. */
  recruiting: boolean;
  /** The longest jersey number on the list, in characters; 0 when no row has one, and the column is dropped. */
  numberChars: number;
  /** Whether this site's copy of the league's rosters has one for the team. */
  kept: boolean;
  /** 'Roster as of Dec 12, 2026, from the NCVA’s team roster on TM2Sign.', or what stands in for it; null with no copy. */
  stamp: string | null;
}

/** One event of the team's season: its standing and its matches. */
export interface TeamEventView {
  key: string;
  /** 'NCVA Girls Power League 2025-26' */
  event: string;
  stamp: string;
  ageGroups: { name: string; href: string }[];
  standings: TeamStandingView[];
  days: TeamDayView[];
  /** The matches shown (in rounds whose results are public). */
  matchCount: number;
  /** Why some or all matches are not shown (a round whose results are not public), or null. */
  hiddenNote: string | null;
  /** Why no match is shown, when none is and `hiddenNote` does not already say why; null otherwise. */
  noMatches: string | null;
  /** Whether any of its rows has a line in the NCVA's standings. */
  hasStanding: boolean;
}

export interface TeamView {
  /** The team's name; with its code (or its row id) when another team of its club and season has the same name. */
  name: string;
  club: { name: string; href: string };
  /** Its events' names, joined: 'NCVA Girls Power League 2025-26'. */
  event: string;
  season: string;
  /** The earliest read of its events' files. */
  stamp: string;
  ageGroups: { name: string; href: string }[];
  /** Each event of the season the team is in (one in every committed season). */
  events: TeamEventView[];
  matchCount: number;
  /** Whether any match of the team is held back (a round whose results are not public). */
  anyHidden: boolean;
  hasStanding: boolean;
  /** The tracked players whose club links cite the team: the rows of `roster` with a school, and the club page's list. */
  players: TeamPlayerView[];
  /** The team's roster: every player the league roster names, and `players`. */
  roster: TeamRosterView;
  /** 'varsity rosters and JV lists' */
  rosters: string;
  canonical: string;
  /** The team's slugs, the current one first, then its former ones: what a follow list stores (src/site/features/club-season/follow). */
  aliases: string[];
}

function teamMatchView(league: LeagueIndex, season: string, key: string, sm: ReturnType<typeof teamSeason>['days'][number]['matches'][number], twoAgeGroups: boolean): TeamMatchView {
  const { match, pool, group, round, ageGroup, side } = sm;
  const ag = league.ageGroups.find((a) => a.ageGroup.id === ageGroup.id)!;
  const lr = ag.rounds.find((r) => r.round.id === round.id)!;
  const { court, site } = courtOf(league, match.courtId);
  const n = matchNumber(match, pool);
  return {
    key: String(match.id),
    time: startTime(match.start),
    dateTime: match.start,
    court,
    site,
    where: [round.name, group.name, pool.name, n === null ? null : `match ${n}`].filter((x): x is string => x !== null).join(' · '),
    whereHref: `${roundPath(season, key, ag, lr)}#${poolAnchor(pool)}`,
    ageGroup: twoAgeGroups ? ageGroupTitle(ageGroup) : null,
    opponent: sm.opponent === null ? null : teamRef(league, season, sm.opponent),
    opponentSlot: sm.opponent === null && side.theirs.from !== null ? seatSourceWords(league, side.theirs.from, pool) : null,
    result: side.result === 'won' ? 'Won' : side.result === 'lost' ? 'Lost' : null,
    sets: setsWords(side),
    points: side.points.length > 0 ? pointsWords(side.points) : null,
    status: side.mine.sets === null ? 'No result posted' : null,
  };
}

/** Item 4's order of a tie's status (src/domain/clubs/club-teams.ts `STATUS_RANK`, not exported): the strongest first. */
const STATUS_ORDER: Record<ClubAffiliation['status'], number> = { current: 0, unknown: 1, past: 2 };

let joinCache: { entries: readonly NcvaEventEntry[]; join: ReturnType<typeof joinClubTeams> } | null = null;

/** The varsity and JV ties the pages list, each marked: what /clubs/<slug> names players by. */
function listedTies(): { a: ClubAffiliation; jv: boolean }[] {
  return [...getVarsityClubAffiliations().map((a) => ({ a, jv: false })), ...getJvClubAffiliations().map((a) => ({ a, jv: true }))];
}

function clubTeamJoin(entries: readonly NcvaEventEntry[]) {
  if (joinCache?.entries !== entries) joinCache = { entries, join: joinClubTeams(entries, listedTies().map((t) => t.a)) };
  return joinCache.join;
}

/**
 * The players the team page lists: those `playersOf` gives for the team, each by every listed tie of hers that cites
 * one of the team's rows on a league roster. By last name, then name, then school.
 */
export function teamPlayers(entry: NcvaEventEntry, team: NcvaTeam): TeamPlayerView[] {
  return seasonPlayers([{ entry, team }]);
}

/**
 * The players of a team across the events of its season (`teamInSeason`): the union of `playersOf` over them, each
 * player once a school, by every listed tie citing a row of the team in any of the events.
 */
export function seasonPlayers(events: readonly { entry: NcvaEventEntry; team: NcvaTeam }[]): TeamPlayerView[] {
  return trackedPlayers(events).map((x) => x.row);
}

/**
 * `seasonPlayers`' rows, each with the names the team's league roster may list her under, her place among them by
 * name, and what her school's roster shows of her recruiting: her own pages and her commitment.
 */
function trackedPlayers(
  events: readonly { entry: NcvaEventEntry; team: NcvaTeam }[],
): { row: TeamPlayerView; sort: readonly [string, string, string]; listedAs: string[]; profiles: RosterProfileLink[]; commitment: TeamCommitView | null }[] {
  const join = clubTeamJoin(ncvaEvents());
  const ids = new Set(events.flatMap(({ entry, team }) => join.playersOf(entry.info.key, entry.season, team.slug)));
  if (ids.size === 0) return [];
  const team = events[0].team;
  // A tie cites the team when the join read one of its league-roster sources as this team, in one of these events: by
  // the source's own season, not by the row id alone (a tie whose roster is of a season with no file cites no team).
  const here = new Set(events.map(({ entry, team: t }) => `${entry.info.key}\n${entry.season}\n${t.slug}`));
  const citeKey = (playerId: string, club: string, url: string, sourceDate: string | null) => `${playerId}\n${club}\n${url}\n${sourceDate ?? ''}`;
  const resolved = new Set(
    join.citations
      .filter((c) => c.result.kind === 'team' && here.has(`${c.result.eventKey}\n${c.result.season}\n${c.result.teamSlug}`))
      .map((c) => citeKey(c.playerId, c.tieClub, c.url, c.sourceDate)),
  );
  const citing = (a: ClubAffiliation) =>
    a.sources.filter((s) => s.kind === 'league-roster' && resolved.has(citeKey(a.playerId, a.club, s.url, s.sourceDate ?? null)));
  const cites = (a: ClubAffiliation) => citing(a).length > 0;
  const anchors = new Map<string, ReadonlyMap<string, string>>();
  const anchorOf = (school: ClubAffiliation['teamSlug'], key: string) => {
    if (!anchors.has(school)) anchors.set(school, playerAnchors(getEnrichedTeamRoster(school)?.players ?? []));
    return anchors.get(school)!.get(key);
  };
  // One row a player and school. Of her ties that cite the team (two clubs can both cite it), the row's status and club
  // are the strongest tie's, by item 4's join order (src/domain/clubs/club-teams.ts: current, then unknown, then past; then
  // the smaller club slug); its sources are every such tie's, the strongest tie's first, a URL once, each worded as its
  // own tie's club page words it (`sourceLabel`: a league roster reads "league team roster", with no club's name).
  const groups = new Map<string, { a: ClubAffiliation; jv: boolean }[]>();
  for (const t of listedTies()) {
    if (!ids.has(t.a.playerId) || !cites(t.a)) continue;
    const k = `${t.a.teamSlug}\n${t.a.playerId}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
  }
  return [...groups.values()]
    .map((ties) => {
      const t = [...ties].sort((x, y) => STATUS_ORDER[x.a.status] - STATUS_ORDER[y.a.status] || (x.a.club < y.a.club ? -1 : x.a.club > y.a.club ? 1 : 0))[0];
      const p = getAffiliatedPlayer(t.a);
      const club = getClub(t.a.club)!;
      const anchor = t.jv ? 'jv-roster' : (anchorOf(t.a.teamSlug, p.key) ?? 'roster');
      const urls = new Set<string>();
      const sources = [t, ...ties.filter((x) => x !== t)].flatMap((x) =>
        x.a.sources.filter((s) => (urls.has(s.url) ? false : (urls.add(s.url), true))).map((s) => ({ s, club: getClub(x.a.club)! })),
      );
      return {
        sort: [p.lastName ?? p.fullName, p.fullName, schoolName(t.a.teamSlug)] as const,
        // The name the roster lists her under: the one a citing source gives (`rosterName`), else her row's own.
        listedAs: [...new Set([...ties.flatMap((x) => citing(x.a).map((s) => s.rosterName ?? x.a.fullName)), p.fullName])],
        // What her school's roster shows under her name (src/site/shared/players/profile-links.ts), by the same two calls.
        profiles: profileLinks(p.profiles),
        commitment: commitView(playerCommitLine(t.a.teamSlug, t.a.playerId)),
        row: {
          key: `${t.jv ? 'jv-' : ''}${t.a.teamSlug}-${t.a.playerId}`,
          name: p.shownName,
          school: { name: schoolName(t.a.teamSlug), href: `/teams/${t.a.teamSlug}#${anchor}`, slug: t.a.teamSlug },
          facts: [
            t.jv ? 'JV' : null,
            p.grade !== null ? gradeWord(p.grade) : null,
            // Her position on her high school roster, in the words the school's team page gives it (DESIGN §43.5).
            rowPositionWords(p),
            t.a.club !== team.clubSlug ? `Listed with ${clubDisplayName(club)}` : null,
          ].filter((f): f is string => f !== null),
          status: statusWords(t.a, club),
          sources: numbered(sources.map(({ s, club: c }) => ({ label: sourceLabel(s, c), url: s.url }))),
        },
      };
    })
    .sort(bySortKeys);
}

function commitView(line: RosterCommitLine | null): TeamCommitView | null {
  return line === null ? null : { label: line.label, srLabel: line.srLabel, college: { name: line.college.name, href: line.college.href }, sport: line.sport };
}

const bySortKeys = (x: { sort: readonly [string, string, string] }, y: { sort: readonly [string, string, string] }): number =>
  x.sort[0].localeCompare(y.sort[0]) || x.sort[1].localeCompare(y.sort[1]) || x.sort[2].localeCompare(y.sort[2]);

/** 'Dec 12, 2026': a calendar day (YYYY-MM-DD) or an instant's Pacific day. */
function rosterDay(at: string): string {
  return dateWithYear(/^\d{4}-\d{2}-\d{2}$/.test(at) ? at : toLocalTimestamp(at));
}

/**
 * A team's roster for its season page (DESIGN §43): the players the league roster of any of its rows names
 * (`rosterOfRows`, over the events of its season), and the tracked players whose club links cite the team
 * (`seasonPlayers`). A tracked player takes the place of the roster row that is hers: the first row, not yet taken, of
 * a name her link says the roster lists her under (by `nameKey`); one the roster does not list under any such name
 * (the roster changed since the link was made; the weekly roster check reports it) is listed all the same, her link
 * standing until a person moves it.
 *
 * By jersey number, as a school's roster is (§43.6): the smaller number first, a row with none after every numbered
 * one; then by last name and name, a tracked player by her high school row's.
 */
export function seasonRoster(
  events: readonly { entry: NcvaEventEntry; team: NcvaTeam }[],
  rosters: LeagueRosters = leagueRosters(),
  recruiting: ClubRecruiting = clubRecruiting(),
  people: ClubPlayerIndex = clubPlayerIndex(),
): TeamRosterView {
  const tracked = trackedPlayers(events);
  const season = events[0].entry.season;
  const team = events[0].team;
  const roster = rosterOfRows(rosters, season, [...new Set(events.flatMap(({ team: t }) => t.rows.map((r) => r.id)))]);
  const taken = new Set<number>();
  // Each tracked player's roster row, where she has one: its number is hers on this page.
  const rowOf = tracked.map((t) => {
    const keys = new Set(t.listedAs.map(nameKey).filter((k) => k !== ''));
    const at = roster.players.findIndex((p, i) => !taken.has(i) && keys.has(nameKey(p.name)));
    if (at >= 0) taken.add(at);
    return at;
  });
  // A player of no tracked roster: her own recruiting page and commitment, where her club's public player list gives
  // them under the roster's name (src/domain/clubs/club-recruiting.ts); a name of a tracked player's is never looked up.
  // Since DESIGN §47 she is also a club person of the registry: what her own pages give (her high school, her pages, her
  // commitment) is found by her roster and name in the club people's index (src/store/clubs/club-player-index.ts), first.
  const ages = events.flatMap(({ entry, team: t }) => t.rows.flatMap((r) => entry.file.ageGroups.find((a) => a.id === r.ageGroupId)?.ages ?? []));
  const found = recruitingOf(recruiting, team.clubSlug, classesOfTeam(season, ages), roster.players.map((p) => p.name));
  const rows = [
    ...tracked.map((t, i) => ({
      sort: t.sort,
      number: rowOf[i] >= 0 ? roster.players[rowOf[i]].number : null,
      row: { key: t.row.key, name: t.row.name, player: t.row, commitment: t.commitment, profiles: t.profiles, school: null },
    })),
    ...roster.players.flatMap((p, i) => {
      if (taken.has(i)) return [];
      const hers = found.get(nameKey(p.name));
      // The club person the row is (DESIGN §47): her school, commitment and pages as her own pages give them.
      const person = p.urls.map((url) => people.of(url, p.name)).find((x) => x !== null) ?? null;
      const college = person?.commitment ?? hers?.commitment ?? null;
      const pages = [
        ...(person?.accounts ?? []),
        ...(hers && !(person?.accounts ?? []).some((a) => a.url === hers.url) ? [{ platform: 'sportsrecruits', url: hers.url }] : []),
      ];
      return [
        {
          sort: [p.lastName || p.name, p.name, ''] as const,
          number: p.number,
          row: {
            key: `roster-${i}`,
            // A nickname the roster types in quotes, in the site's parentheses (src/domain/names/nickname-quotes.ts).
            name: nicknameInQuotes(p.name),
            player: null,
            commitment: college === null ? null : { label: 'Committed', srLabel: 'college commitment', college: { name: college, href: null }, sport: null },
            profiles: profileLinks(pages.map((a) => ({ platform: a.platform as ProfilePlatform, url: a.url, classOf: null, note: null }))),
            school: pageSchool(person),
          },
        },
      ];
    }),
  ]
    .sort((x, y) => (x.number ?? Number.POSITIVE_INFINITY) - (y.number ?? Number.POSITIVE_INFINITY) || bySortKeys(x, y))
    .map((x): TeamRosterRowView => ({ ...x.row, number: x.number === null ? null : String(x.number) }));
  const source = 'the NCVA’s team roster on TM2Sign';
  return {
    rows,
    withSchool: tracked.length,
    withPageSchool: rows.filter((r) => r.school !== null).length,
    recruiting: rows.some((r) => r.commitment !== null || r.profiles.length > 0),
    numberChars: Math.max(0, ...rows.map((r) => r.number?.length ?? 0)),
    kept: roster.kept,
    stamp:
      !roster.kept || rosters.fetchedAt === null
        ? null
        : roster.lastListed !== null
          ? `Roster as ${source} last listed it, on ${rosterDay(roster.lastListed)}; on ${rosterDay(rosters.fetchedAt)} it listed no player.`
          : `Roster as of ${rosterDay(rosters.fetchedAt)}, from ${source}.`,
  };
}

/** A club person's school as her row shows it: a covered school by its page, any other by name and place. */
function pageSchool(person: ClubPersonView | null): TeamRowSchoolView | null {
  const school = person?.school ?? null;
  if (school === null) return null;
  const classOf = person?.classOf ?? null;
  if (school.team !== null) return { name: schoolName(school.team), href: `/teams/${school.team}`, slug: school.team, place: null, classOf };
  const place = [school.city, school.state].filter((x) => x !== null).join(', ');
  return { name: school.name, href: null, slug: null, place: place === '' ? null : place, classOf };
}

/** The players a team season page lists, by its address. */
export function teamSeasonPlayers(clubSlug: string, season: string, teamSlug: string): TeamPlayerView[] {
  const events = teamInSeason(clubSlug, season, teamSlug);
  return events.length === 0 ? [] : seasonPlayers(events);
}

/**
 * The team's name as its page heads it: with its code, or its row id, when a club-mate of the season shares it, in any
 * event of the season (not only the events this team is in: two teams of one name under two codes in two events are
 * two pages).
 */
export function teamTitle(
  events: readonly { entry: NcvaEventEntry; team: NcvaTeam }[],
  season: string,
  entries: readonly NcvaEventEntry[] = leagueEntries(),
): string {
  return teamTitleAmong(entries, season, events[0].team);
}

/** A team's season page, or null for an address the build does not have (a team without a club record has none). */
export function buildTeamView(clubSlug: string, season: string, teamSlug: string, rosters: string): TeamView | null {
  const found = teamInSeason(clubSlug, season, teamSlug);
  if (found.length === 0) return null;
  const club = getClub(clubSlug);
  if (!club) return null;
  const events = found.map(({ entry, team }) => teamEventView(entry, team, season));
  const ageGroups = events.flatMap((e) => e.ageGroups).filter((a, i, all) => all.findIndex((b) => b.href === a.href) === i);
  return {
    name: teamTitle(found, season),
    club: { name: clubDisplayName(club), href: `/clubs/${club.slug}` },
    event: events.map((e) => e.event).join(' and '),
    season,
    stamp: stampLine([...found.map((f) => f.entry.file.fetchedAt)].sort()[0]),
    ageGroups,
    events,
    matchCount: events.reduce((n, e) => n + e.matchCount, 0),
    anyHidden: events.some((e) => e.hiddenNote !== null),
    hasStanding: events.some((e) => e.hasStanding),
    players: seasonPlayers(found),
    roster: seasonRoster(found),
    rosters,
    canonical: teamPath(season, found[0].team, clubHasRecord)!,
    aliases: [...new Set(found.flatMap((f) => aliasesOf(season, f.team)))],
  };
}

function teamEventView(entry: NcvaEventEntry, team: NcvaTeam, season: string): TeamEventView {
  const league = leagueOf(entry.file);
  const key = entry.info.key;
  const s = teamSeason(league, team);
  const ageGroupIds = [...new Set(team.rows.map((r) => r.ageGroupId))];
  const two = ageGroupIds.length > 1;
  const agOf = (id: number) => league.ageGroups.find((a) => a.ageGroup.id === id)!;
  const matchCount = s.days.reduce((n, d) => n + d.matches.length, 0);
  const allHidden = s.hiddenRounds.length > 0 && matchCount === 0;
  const eventOff = !entry.file.event.resultsPublic;
  return {
    key: `${key}-${entry.season}`,
    event: eventWords(entry),
    stamp: stampLine(entry.file.fetchedAt),
    ageGroups: ageGroupIds.map((id) => ({ name: ageGroupTitle(agOf(id).ageGroup), href: ageGroupPath(season, key, agOf(id)) })),
    standings: s.rows.map(({ row, ageGroup, standing }) => {
      const ag = agOf(ageGroup.id);
      const total = ag.standings.length;
      const line =
        standing === null
          ? ag.standings.length === 0
            ? noStandingsWords(ag.rounds.some((r) => !r.shown))
            : 'Not in the NCVA’s standings.'
          : [
              standing.place === null
                ? 'No place given'
                : `Place ${standing.place} of ${total}${ag.order.kind === 'last-finish' ? ', by finish in the last round played' : ''}`,
              standing.score !== null && (standing.score !== 0 || standing.rounds.some((x) => x.score !== null)) ? `${scoreWords(standing.score)} points` : null,
            ]
              .filter((x): x is string => x !== null)
              .join(' · ');
      const roundName = new Map(ag.rounds.map((r) => [r.round.id, r.round.name]));
      return {
        key: String(row.id),
        ageGroup: ageGroupTitle(ageGroup),
        ageGroupHref: ageGroupPath(season, key, ag),
        name: row.name,
        line,
        rounds: (standing?.rounds ?? []).map((x) => ({
          key: String(x.roundId),
          name: roundName.get(x.roundId) ?? '',
          finish: x.finish === null ? null : ordinal(x.finish),
          score: x.score === null ? null : scoreWords(x.score),
        })),
      };
    }),
    days: s.days.map((d) => ({
      day: d.day,
      heading: dayHeading(d.day),
      href: dayPath(season, d.day),
      matches: d.matches.map((m) => teamMatchView(league, season, key, m, two)),
    })),
    matchCount,
    hiddenNote:
      eventOff
        ? 'Not shown: the team’s matches, standing and schedule, because the NCVA has not made this event’s results public.'
        : s.hiddenRounds.length === 0
          ? null
          : allHidden
            ? `Not shown: the team’s matches, in ${s.hiddenRounds.map((r) => r.name).join(', ')}, whose results the NCVA has not made public.`
            : `Not shown: the matches of ${s.hiddenRounds.map((r) => r.name).join(', ')}, whose results the NCVA has not made public.`,
    noMatches:
      matchCount > 0 || s.hiddenRounds.length > 0 || eventOff
        ? null
        : 'On the NCVA’s team list for this event, with no match in it.',
    hasStanding: s.rows.some((r) => r.standing !== null),
  };
}
