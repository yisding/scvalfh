/**
 * A day of play as data (DESIGN §41.7; docs/design/club-season-plan.md, item 5b): which days an event file has
 * matches on, the matches of the local clubs' teams on one day grouped as the day page prints them, and where a league
 * stands against the day its file was read (the hub's league block). Pure: every function takes the file or its index
 * as a parameter and reads nothing, so tests/domain/club-season/ncva-club-day.test.ts feeds files built in memory and
 * tests/data/ncva-club-day-data.test.ts the committed one.
 *
 * Days. A match belongs to the Pacific day of its start (`pacificDay`), so a match at 11:30 PM on a Saturday is
 * Saturday's whatever UTC says, and a day's matches are ordered by the instant (`Date.parse`), never by a clock reading:
 * on the day daylight saving starts (Mar 14, 2027, 23 hours long) and the day it ends the order is the order played.
 * A match of a round whose results are not public is not shown anywhere (the age group's page lists the round with a
 * note, a team's page leaves the match out), so it is not on the day page either; a day with no shown match has no
 * page (`playDays`).
 *
 * Local teams. "Local" is a team that has a page on this site: a `clubSlug` that names a record of
 * data/volleyball/clubs.json, the check every team address passes (`teamPath`'s `ClubCheck`, given by the caller, as
 * `teamPath` is given it; the event file's `clubSlug` alone is not enough, since the two files can drift). A day page
 * lists the matches with at least one local team in them; the age groups' pages hold every match. The count of the
 * others is kept (`DayRecord.shown`) so the page can say how many it leaves to them.
 *
 * Where a league stands (`leagueState`) is measured against the day the file was READ (`fetchedAt`, Pacific), never
 * the build's clock or the reader's, as the calendar is (DESIGN §34.2): the pages are static, and "Scores as of …" says
 * what they know. No state is "live" (DESIGN §39).
 */

import type { ClubCheck } from './addresses';
import type { LeagueIndex } from './league-index';
import { compareLabels, resultsShown } from './league-index';
import { teamPath } from './addresses';
import type { NcvaAgeGroup, NcvaGroup, NcvaMatch, NcvaPool, NcvaRound, NcvaTeam } from './ncva-event-schema';
import { pacificDay } from './ncva-event-schema';

// ---------------------------------------------------------------- one match, placed

/** A match with where it sits in the league and whether a local team plays in it. */
export interface DayMatch {
  match: NcvaMatch;
  pool: NcvaPool;
  group: NcvaGroup;
  round: NcvaRound;
  ageGroup: NcvaAgeGroup;
  /** The site the match's court is at. */
  siteId: number;
  /** The local teams in it (a team with a page: a club record), one or two. */
  locals: NcvaTeam[];
}

/** Matches in the order played: by the instant, then court, then label ('…M2' before '…M10'). */
export function byInstant(a: NcvaMatch, b: NcvaMatch): number {
  return Date.parse(a.start) - Date.parse(b.start) || a.courtId - b.courtId || compareLabels(a.label, b.label);
}

/** One day of an event file. */
export interface DayRecord {
  /** The Pacific day, 'YYYY-MM-DD'. */
  day: string;
  /** Every match of a shown round on the day, in the order played. */
  shown: DayMatch[];
  /** Those with a local team in them, in the order played. */
  local: DayMatch[];
  /** Matches of rounds whose results are not public that day: not shown. */
  hidden: number;
}

export interface DayIndex {
  /** Every Pacific day any match is on, in order (a day with only hidden matches has a record and no page). */
  days: ReadonlyMap<string, DayRecord>;
  /** The days with at least one shown match, in order: the days that have a page. */
  playDays: readonly string[];
}

const cache = new WeakMap<LeagueIndex, Map<ClubCheck, DayIndex>>();

/**
 * The file's days, built on the first call for that index and club check and kept for the process. `isClub` says which
 * teams are local (`teamPath`'s check: src/site/features/club-season/league/entries.ts `clubHasRecord` on the pages).
 */
export function dayIndex(league: LeagueIndex, isClub: ClubCheck): DayIndex {
  const byCheck = cache.get(league) ?? cache.set(league, new Map()).get(league)!;
  let index = byCheck.get(isClub);
  if (!index) {
    index = buildDayIndex(league, isClub);
    byCheck.set(isClub, index);
  }
  return index;
}

function buildDayIndex(league: LeagueIndex, isClub: ClubCheck): DayIndex {
  const { file } = league;
  const siteOfCourt = new Map(file.courts.map((c) => [c.id, c.siteId]));
  const days = new Map<string, DayRecord>();
  for (const match of [...file.matches].sort(byInstant)) {
    const day = pacificDay(match.start);
    let record = days.get(day);
    if (!record) days.set(day, (record = { day, shown: [], local: [], hidden: 0 }));
    const pool = league.pool.get(match.poolId)!;
    const group = league.group.get(pool.groupId)!;
    const round = league.round.get(group.roundId)!;
    if (!resultsShown(file, round)) {
      record.hidden += 1;
      continue;
    }
    const locals = [match.one.team, match.two.team]
      .filter((row): row is number => row !== null)
      .map((row) => league.teamOfRow.get(row)!.team)
      .filter((team, i, all) => teamPath(file.season, team, isClub) !== null && all.indexOf(team) === i);
    const placed: DayMatch = { match, pool, group, round, ageGroup: league.ageGroup.get(round.ageGroupId)!, siteId: siteOfCourt.get(match.courtId) ?? 0, locals };
    record.shown.push(placed);
    if (locals.length > 0) record.local.push(placed);
  }
  const sorted = [...days.keys()].sort();
  return {
    days: new Map(sorted.map((d) => [d, days.get(d)!])),
    playDays: sorted.filter((d) => days.get(d)!.shown.length > 0),
  };
}

// ---------------------------------------------------------------- a day's page: age group, site, time

/** One site's matches of an age group on a day, in the order played. */
export interface DaySite {
  siteId: number;
  matches: DayMatch[];
}

/** One age group's local matches on a day, by site. */
export interface DayAgeGroup {
  ageGroup: NcvaAgeGroup;
  sites: DaySite[];
  count: number;
}

/**
 * A day's matches grouped as its page prints them: by age group in the source's order, then by site by name (the same
 * name by id), each site's matches in the order played.
 */
export function groupDay(league: LeagueIndex, matches: readonly DayMatch[]): DayAgeGroup[] {
  const siteName = new Map(league.file.sites.map((s) => [s.id, s.name]));
  const out: DayAgeGroup[] = [];
  for (const ag of league.ageGroups) {
    const mine = matches.filter((m) => m.ageGroup.id === ag.ageGroup.id);
    if (mine.length === 0) continue;
    const bySite = new Map<number, DayMatch[]>();
    for (const m of mine) (bySite.get(m.siteId) ?? bySite.set(m.siteId, []).get(m.siteId)!).push(m);
    const sites = [...bySite.entries()]
      .map(([siteId, list]) => ({ siteId, matches: list.sort((a, b) => byInstant(a.match, b.match)) }))
      .sort((a, b) => (siteName.get(a.siteId) ?? '').localeCompare(siteName.get(b.siteId) ?? '', 'en') || a.siteId - b.siteId);
    out.push({ ageGroup: ag.ageGroup, sites, count: mine.length });
  }
  return out;
}

/** A local team's matches on a day: the day page's "teams you follow" list. */
export interface DayTeam {
  team: NcvaTeam;
  /** Its matches in the order played, across its age groups. */
  matches: DayMatch[];
  /** The age groups it plays in that day, in the source's order. */
  ageGroups: NcvaAgeGroup[];
}

/** The local teams playing in `matches`, one entry each by slug, by age group of their first match then name. */
export function dayTeams(league: LeagueIndex, matches: readonly DayMatch[]): DayTeam[] {
  const bySlug = new Map<string, DayTeam>();
  for (const m of matches) {
    for (const team of m.locals) {
      const entry = bySlug.get(team.slug) ?? bySlug.set(team.slug, { team, matches: [], ageGroups: [] }).get(team.slug)!;
      entry.matches.push(m);
      if (!entry.ageGroups.some((a) => a.id === m.ageGroup.id)) entry.ageGroups.push(m.ageGroup);
    }
  }
  const order = new Map(league.ageGroups.map((a, i) => [a.ageGroup.id, i]));
  const rank = (t: DayTeam) => Math.min(...t.ageGroups.map((a) => order.get(a.id) ?? 0));
  for (const t of bySlug.values()) t.ageGroups.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return [...bySlug.values()].sort((a, b) => rank(a) - rank(b) || a.team.name.localeCompare(b.team.name, 'en') || a.team.slug.localeCompare(b.team.slug));
}

// ---------------------------------------------------------------- where a league stands

export type LeagueStateKind =
  /** No result is public (the event's flag is off, or no round shows a match): the days are only listed. */
  | 'no-results'
  /** Results are public and no day of play has been read yet: the first is ahead. */
  | 'before'
  /** The day the file was read is a day of play. */
  | 'day-of-play'
  /** Some days are past, more are ahead, and the read day is not one. */
  | 'between'
  /** Every day is past. */
  | 'finished'
  /** Every shown day is past but a round's results are not public: neither finished nor anything ahead. */
  | 'partial';

/**
 * Why no result is shown, for the 'no-results' state: the flag is off; every round is withheld; some rounds are withheld
 * and the public ones have no match posted; no round is withheld and no match is posted. Said from the rounds' flags and
 * the shown matches alone, never from where a withheld round's matches fall.
 */
export type NoResultsWhy = 'flag' | 'rounds' | 'some-rounds' | 'no-match';

export interface LeagueDayRef {
  day: string;
  /** Whether the day has a page (a day with a shown match). */
  page: boolean;
}

export interface LeagueState {
  kind: LeagueStateKind;
  /** The Pacific day the file was read. */
  readDay: string;
  /** The first day after the read day (or on it, with no page yet when no result is public), or null. */
  next: LeagueDayRef | null;
  /** The last day with a page on or before the read day, or null. */
  latest: LeagueDayRef | null;
  /** Every day with a page, in order. */
  pages: string[];
  /** Days the source lists after the read day that have no page yet, in order. */
  upcoming: string[];
  /** Days the source lists on or before the read day that have no page (no match was posted for them). */
  empty: string[];
  /** Why there is no result, for 'no-results'; null in every other state. */
  why: NoResultsWhy | null;
  /** Whether a round's results are not public while the event's are (`withheld` of the input). */
  withheld: boolean;
}

/**
 * Where an event stands against the day its file was read. `listed` is the source's own days (`event.dates`), `pages`
 * the days with a shown match (`playDays`), `resultsPublic` the event's flag. The read day is Pacific.
 *
 * With no public result the days are listed and the first one from the read day on is the next. Otherwise: a read on a
 * day with a page is a day of play; before the first page it is before the league; after the last page and the last
 * listed day it is finished; anything else is between days. A day listed but with no match posted is `empty` once it is
 * past and `upcoming` while it is not. With `withheld` (a round's results are not public, whatever days its matches are
 * on) a league past its last shown day is 'partial', never 'finished': what the withheld rounds hold is not said, and the
 * state is the same however a withheld round's matches fall over the days.
 */
export function leagueState(input: {
  listed: readonly string[];
  pages: readonly string[];
  resultsPublic: boolean;
  fetchedAt: string;
  /** Whether any round's results are not public while the event's are: round existence is public, its days are not. */
  withheld?: boolean;
  /** Whether every round's results are not public (implies `withheld`). */
  allWithheld?: boolean;
}): LeagueState {
  const readDay = pacificDay(input.fetchedAt);
  const pages = [...new Set(input.pages)].sort();
  const all = [...new Set([...input.listed, ...pages])].sort();
  const hasPage = new Set(pages);
  const ref = (day: string): LeagueDayRef => ({ day, page: hasPage.has(day) });
  const upcoming = all.filter((d) => d > readDay && !hasPage.has(d));
  const empty = all.filter((d) => d <= readDay && !hasPage.has(d));
  const withheld = input.resultsPublic && (input.withheld === true || input.allWithheld === true);
  const base = { readDay, pages, upcoming, empty, why: null, withheld };

  if (!input.resultsPublic || pages.length === 0) {
    const next = all.find((d) => d >= readDay);
    const why: NoResultsWhy = !input.resultsPublic ? 'flag' : input.allWithheld ? 'rounds' : withheld ? 'some-rounds' : 'no-match';
    return { ...base, why, kind: 'no-results', next: next === undefined ? null : ref(next), latest: null, upcoming: all.filter((d) => d >= readDay), empty: all.filter((d) => d < readDay) };
  }
  const latestDay = [...pages].reverse().find((d) => d <= readDay);
  const nextDay = all.find((d) => d > readDay);
  const latest = latestDay === undefined ? null : ref(latestDay);
  const next = nextDay === undefined ? null : ref(nextDay);
  const kind: LeagueStateKind = hasPage.has(readDay)
    ? 'day-of-play'
    : latest === null
      ? 'before'
      : next === null
        ? withheld
          ? 'partial'
          : 'finished'
        : 'between';
  return { ...base, kind, next, latest };
}

/**
 * The top of an age group's standings as the NCVA gives it: the lines whose place is at most `n`, in the file's order
 * (a tie for a place gives more than n lines; nothing is recomputed).
 */
export function standingsTop<T extends { place: number | null }>(standings: readonly T[], n: number): T[] {
  return standings.filter((s) => s.place !== null && s.place <= n);
}
