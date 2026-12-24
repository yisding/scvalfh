/**
 * The NCVA league's pages (DESIGN §41), volleyball's: which there must be, and what each must hold.
 */

import { fromSide } from '../../../../src/domain/club-season/team-season';
import { leagueOf, resultsShown } from '../../../../src/domain/club-season/league-index';
import { pointsWords } from '../../../../src/site/features/club-season/league/league-words';
import { teamPath } from '../../../../src/domain/club-season/addresses';
import type { NcvaEventEntry } from '../../../../src/domain/club-season/ncva-event-files';
import { pacificDay } from '../../../../src/domain/club-season/ncva-event-schema';
import { getClub } from '../../../../src/store/clubs/clubs';
import type { ExpectedFamilies } from './expected-families';
import { sample } from './name-lists';

/**
 * The club check every team address passes (src/site/features/club-season/league/entries.ts `clubHasRecord`): a record
 * in the clubs file.
 */
const clubHasRecord = (slug: string): boolean => getClub(slug) !== undefined;

/**
 * The league pages' expected paths, straight from the event files: the file's age groups and its public rounds (by the
 * index's address words), and its teams whose club has a record, once a season (a team in two events of a season has
 * one page).
 */
export function leagueFamilies(entries: readonly NcvaEventEntry[]): Pick<ExpectedFamilies, 'leagueAgeGroups' | 'leagueRounds' | 'leagueTeams' | 'leagueDays'> {
  const ageGroups: string[] = [];
  const rounds: string[] = [];
  const teams = new Set<string>();
  const days = new Set<string>();
  for (const { season, info, file } of entries) {
    // From the file's own matches, not from the code the pages use.
    for (const m of file.matches.filter(shownMatches(file))) days.add(`club-season/${season}/day/${pacificDay(m.start)}`);
    for (const a of leagueOf(file).ageGroups) {
      const base = `club-season/${season}/${info.key}/${a.slug}`;
      ageGroups.push(base);
      for (const r of a.rounds) if (r.shown) rounds.push(`${base}/${r.slug}`);
    }
    for (const t of file.teams) {
      const page = teamPath(season, t, clubHasRecord);
      if (page !== null) teams.add(page.slice(1));
    }
  }
  return { leagueAgeGroups: ageGroups, leagueRounds: rounds, leagueTeams: [...teams], leagueDays: [...days].sort() };
}

/** The line every results page carries, with the read's time after it. */
const STAMP = 'Scores as of ';
const matchCount = (n: number): string => `${n} ${n === 1 ? 'match' : 'matches'}`;

/**
 * One page's check: its HTML, or null when it is missing (the family check reports that); `short` takes what it lacks.
 */
interface PageCheck {
  read: (page: string) => string | null;
  short: string[];
}

/** Whether a match's round shows its results, for every match of a file. */
function shownMatches(file: NcvaEventEntry['file']): (m: NcvaEventEntry['file']['matches'][number]) => boolean {
  const roundOfGroup = new Map(file.groups.map((g) => [g.id, g.roundId]));
  const roundOfPool = new Map(file.pools.map((p) => [p.id, roundOfGroup.get(p.groupId)!]));
  const shown = new Set(file.rounds.filter((r) => resultsShown(file, r)).map((r) => r.id));
  return (m) => shown.has(roundOfPool.get(m.poolId)!);
}

/**
 * Every age group page the stamp line and its standings rows; every round page the set points of its first scored
 * match.
 */
function checkAgeGroupPages({ season, info, file }: NcvaEventEntry, { read, short }: PageCheck): number {
  let checked = 0;
  for (const ag of leagueOf(file).ageGroups) {
    const base = `club-season/${season}/${info.key}/${ag.slug}`;
    const html = read(base);
    if (html !== null) {
      checked += 1;
      if (!html.includes(STAMP)) short.push(`${base} (no stamp line)`);
      const standingRows = (html.match(/<tr>/g) ?? []).length - 1;
      if (ag.standings.length > 0 && standingRows < ag.standings.length) short.push(`${base} (${standingRows} standings rows of ${ag.standings.length})`);
    }
    for (const r of ag.rounds) {
      if (!r.shown) continue;
      const page = `${base}/${r.slug}`;
      const h = read(page);
      if (h === null) continue;
      checked += 1;
      const first = r.groups.flatMap((g) => g.pools.flatMap((p) => p.matches)).find((m) => m.points.length > 0);
      if (first && !h.includes(pointsWords(first.points))) short.push(`${page} (no ${pointsWords(first.points)}, match ${first.id})`);
    }
  }
  return checked;
}

/**
 * Every team page, for each event the team is in: its match count, and the set points of its first scored match from
 * its side. Where no match is shown because the results are held back (the event's flag off, or every match of the team
 * in a hidden round), the page prints a "Not shown:" note in place of the count. `pages` takes the pages read: a team
 * in two events of a season has one.
 */
function checkTeamPages({ season, info, file }: NcvaEventEntry, { read, short }: PageCheck, pages: Set<string>): void {
  const isShown = shownMatches(file);
  for (const team of file.teams) {
    const path = teamPath(season, team, clubHasRecord);
    if (path === null) continue;
    const page = path.slice(1);
    const h = read(page);
    if (h === null) continue;
    pages.add(page);
    const rows = new Set(team.rows.map((r) => r.id));
    const all = file.matches.filter((m) => rows.has(m.one.team ?? -1) || rows.has(m.two.team ?? -1));
    const mine = all.filter(isShown);
    const heldBack = !file.event.resultsPublic || mine.length < all.length;
    if (mine.length === 0 && heldBack) {
      if (!h.includes('Not shown: ')) short.push(`${page} (no “Not shown:” note, ${info.key})`);
    } else {
      const n = matchCount(mine.length);
      if (!h.includes(n)) short.push(`${page} (no “${n}”)`);
    }
    const first = mine.find((m) => m.points.length > 0);
    if (first) {
      const row = rows.has(first.one.team ?? -1) ? first.one.team! : first.two.team!;
      const words = pointsWords(fromSide(first, row).points);
      if (!h.includes(words)) short.push(`${page} (no ${words}, match ${first.id})`);
    }
  }
}

/**
 * A club's page is its one home in the league (DESIGN §17.7): the stamp, and a link to the
 * season page of each of its teams in any file.
 */
function checkClubPages(entries: readonly NcvaEventEntry[], { read, short }: PageCheck): number {
  let checked = 0;
  const clubTeams = new Map<string, string[]>();
  for (const { season, file } of entries) {
    for (const t of file.teams) if (t.clubSlug !== null) clubTeams.set(t.clubSlug, [...(clubTeams.get(t.clubSlug) ?? []), `/clubs/${t.clubSlug}/${season}/${t.slug}`]);
  }
  for (const [club, paths] of clubTeams) {
    const h = read(`clubs/${club}`);
    if (h === null) continue;
    checked += 1;
    if (!h.includes(STAMP)) short.push(`clubs/${club} (no stamp line)`);
    const missing = paths.filter((p) => !h.includes(`href="${p}"`));
    if (missing.length > 0) short.push(`clubs/${club} (no link to ${missing.length} of its ${paths.length} teams, first ${missing[0]})`);
  }
  return checked;
}

/**
 * A day's page (DESIGN §41.7): the stamp, the count of the local teams' matches of the day and the set points of its
 * first scored one, worked out here from the matches themselves. A local team is one with a page (`teamPath` with the
 * club check), so a `clubSlug` with no record is not one.
 */
function checkDayPages(season: string, entries: readonly NcvaEventEntry[], { read, short }: PageCheck): number {
  let checked = 0;
  const byDay = new Map<string, { n: number; points: string | null }>();
  for (const { file } of entries) {
    const local = new Set(file.teams.filter((t) => teamPath(season, t, clubHasRecord) !== null).flatMap((t) => t.rows.map((r) => r.id)));
    for (const m of file.matches.filter(shownMatches(file))) {
      const day = pacificDay(m.start);
      const rec = byDay.get(day) ?? byDay.set(day, { n: 0, points: null }).get(day)!;
      if (![m.one.team, m.two.team].some((r) => r !== null && local.has(r))) continue;
      rec.n += 1;
      if (rec.points === null && m.points.length > 0) rec.points = pointsWords(m.points);
    }
  }
  for (const [day, rec] of byDay) {
    const page = `club-season/${season}/day/${day}`;
    const h = read(page);
    if (h === null) continue;
    checked += 1;
    const n = `${matchCount(rec.n)} of local clubs’ teams`;
    if (!h.includes(STAMP)) short.push(`${page} (no stamp line)`);
    if (!h.includes(n)) short.push(`${page} (no “${n}”)`);
    if (rec.points !== null && !h.includes(rec.points)) short.push(`${page} (no ${rec.points})`);
  }
  return checked;
}

/**
 * What each league page must hold, so one rendered from an empty or unread file fails the gate rather than shipping
 * (DESIGN §41.5). `read` gives a page's HTML by its path without `.html`. Returns how many pages were read.
 */
export function checkLeaguePages(entries: readonly NcvaEventEntry[], read: (page: string) => string | null, fail: (msg: string) => void): number {
  const check: PageCheck = { read, short: [] };
  const teamPages = new Set<string>();
  let checked = 0;
  for (const entry of entries) {
    checked += checkAgeGroupPages(entry, check);
    checkTeamPages(entry, check, teamPages);
  }
  checked += teamPages.size + checkClubPages(entries, check);
  for (const season of new Set(entries.map((e) => e.season))) {
    checked += checkDayPages(season, entries.filter((e) => e.season === season), check);
  }
  if (check.short.length) fail(`league pages without their data: ${sample(check.short)}`);
  return checked;
}
