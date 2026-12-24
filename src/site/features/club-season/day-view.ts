/**
 * A day of play's page as words and links (`/club-season/<season>/day/<date>`; DESIGN §41.7; docs/MULTI-SPORT.md, "Ready
 * to build", item 5b): the matches of the local clubs' teams on one Pacific day, by event, age group and site, with the
 * counting in src/domain/club-season/club-day.ts. This module chooses every word the page prints and every link it carries, so
 * tests/ui/club-day.test.ts can read them over the real file.
 *
 * One page covers every event of the season played that day: today the Power League alone, later a league day and a
 * tournament on one date. The page is read at build time through src/store/club-season/ncva.ts, only inside a render,
 * `generateStaticParams` or `generateMetadata`; outside the volleyball build and on the Worker the entries are [], so the
 * params are [] and the view null (the route 404s).
 *
 * What it shows and what it does not. A day holds 600 matches or more in the 2026 file, which is past what a page may
 * weigh (docs/MULTI-SPORT.md, "Requirements", Gates), so a day's page lists the matches with a team that has a page on
 * this site (a club record: `clubHasRecord`, the check of every team address) and says so, with the count it leaves out and the age groups' pages that hold every match.
 * Teams only: no player, coach, official or work assignment, and a team's name is a link wherever it has a page.
 */
import { ageGroupPath, ageGroupTitle, dayPath, leagueOf, matchNumber, pointsWords, seatSourceWords } from '../../../domain/club-season/club-season';
import { dayIndex, dayTeams, groupDay, type DayMatch } from '../../../domain/club-season/club-day';
import type { NcvaTeam } from '../../../domain/club-season/ncva-event-schema';
import type { NcvaEventEntry } from '../../../domain/club-season/ncva-event-files';
import { aliasesOf, followEntry } from './follow/follow-script';
import type { ClubFollowTeam } from './follow/follow-css';
import {
  clubHasRecord,
  courtOf,
  dayHeading,
  eventWords,
  leagueEntries,
  poolAnchor,
  roundPath,
  startTime,
  stampLine,
  teamInSeason,
  teamRef,
  teamTitle,
  type MatchSideView,
} from './league-view';

// ---------------------------------------------------------------- addresses

/** The entries of a season, in registry order. */
function seasonEntries(season: string): NcvaEventEntry[] {
  return leagueEntries().filter((e) => e.season === season);
}

/** The days of a season's events that have a page: any event's day with a shown match, sorted. */
export function playDaysOf(entries: readonly NcvaEventEntry[]): string[] {
  return [...new Set(entries.flatMap((e) => dayIndex(leagueOf(e.file), clubHasRecord).playDays))].sort();
}

/** The days of a season that have a page. */
export function seasonPlayDays(season: string): string[] {
  return playDaysOf(seasonEntries(season));
}

/** Every day page: `{ season, date }`, one per season and day. */
export function dayParams(): { season: string; date: string }[] {
  const seasons = [...new Set(leagueEntries().map((e) => e.season))];
  return seasons.flatMap((season) => seasonPlayDays(season).map((date) => ({ season, date })));
}

// ---------------------------------------------------------------- the view

export interface DayMatchRow {
  key: string;
  /** An id for the row when it is a followed team's first match of the day: the jump list's target. */
  anchor: string | null;
  time: string;
  dateTime: string;
  court: string;
  /** 'Qualifier Round 1 · Pool 3 · match 2', linking the pool or bracket on its round page. */
  where: string;
  whereHref: string;
  sides: [MatchSideView, MatchSideView];
  /** Each set's points, position one's first; null before a result. */
  points: string | null;
  status: string | null;
}

export interface DaySiteView {
  key: string;
  name: string;
  matches: DayMatchRow[];
}

export interface DayAgeGroupView {
  key: string;
  title: string;
  /** The age group's page: where every match of the age group is. */
  href: string;
  count: number;
  sites: DaySiteView[];
}

export interface DayEventView {
  key: string;
  /** 'NCVA Girls Power League 2025-26' */
  title: string;
  /** '535 of 593 matches' */
  counts: string;
  /** Why the others are not here, and where they are: the sentence every event section carries. */
  note: string;
  ageGroups: DayAgeGroupView[];
  /** The age groups' pages for the age groups that played that day, linked in the note. */
  ageGroupLinks: { name: string; href: string }[];
}

export interface DayTeamCard {
  slug: string;
  /** Its follow entry (`<season>/<slug>`): the card's `data-club-card` and key. */
  entry: string;
  name: string;
  /** The jump target: the team's first match of the day. */
  href: string;
  /** '16s', or '17 Championship and 18/17 League'. */
  ageGroups: string;
  /** '8:30 AM, 10:00 AM PT' */
  times: string;
}

export interface DayView {
  day: string;
  heading: string;
  title: string;
  description: string;
  /** The oldest read among the events on the page: every score is as recent as this. */
  stamp: string;
  events: DayEventView[];
  /** The local teams playing that day, one card each: shown for a followed team (src/site/features/club-season/follow). */
  teams: DayTeamCard[];
  follow: ClubFollowTeam[];
  /** Local matches on the page, across events. */
  matchCount: number;
  prev: { heading: string; href: string } | null;
  next: { heading: string; href: string } | null;
  canonical: string;
}

const countWords = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function rowView(entry: NcvaEventEntry, ei: number, dm: DayMatch, anchors: ReadonlySet<number>): DayMatchRow {
  const league = leagueOf(entry.file);
  const { match, pool, round } = dm;
  const ag = league.ageGroups.find((a) => a.ageGroup.id === dm.ageGroup.id)!;
  const lr = ag.rounds.find((r) => r.round.id === round.id)!;
  const n = matchNumber(match, pool);
  const side = (seat: typeof match.one): MatchSideView => ({
    team: seat.team === null ? null : teamRef(league, entry.season, seat.team),
    slot: seat.from === null ? null : seatSourceWords(league, seat.from, pool),
    sets: seat.sets,
    result: match.winner === null || seat.team === null ? null : match.winner === seat.team ? 'won' : 'lost',
  });
  return {
    key: String(match.id),
    anchor: anchors.has(match.id) ? `m${ei}-${match.id}` : null,
    time: startTime(match.start),
    dateTime: match.start,
    court: courtOf(league, match.courtId).court,
    where: [round.name, pool.name, n === null ? null : `match ${n}`].filter((x): x is string => x !== null).join(' · '),
    whereHref: `${roundPath(entry.season, entry.info.key, ag, lr)}#${poolAnchor(pool)}`,
    sides: [side(match.one), side(match.two)],
    points: match.points.length > 0 ? pointsWords(match.points) : null,
    status: match.one.sets === null ? 'No result posted' : null,
  };
}

/** A day's page, or null for an address the build does not have (no event of the season has a shown match that day). */
export function buildDayView(season: string, day: string): DayView | null {
  return dayViewOf(seasonEntries(season), season, day);
}

/** The same from the season's entries as a parameter, so a test can feed files built in memory. */
export function dayViewOf(seasonEvents: readonly NcvaEventEntry[], season: string, day: string): DayView | null {
  const entries = seasonEvents.filter((e) => dayIndex(leagueOf(e.file), clubHasRecord).playDays.includes(day));
  if (entries.length === 0) return null;

  // The local teams across events, merged by slug: a team's slug is its USAV code, one in every event of a season.
  interface Card {
    team: NcvaTeam;
    first: { ei: number; id: number; at: number };
    times: { at: number; text: string }[];
    ageGroups: Map<number, string>;
    /** The first of its age groups in the source's order, for sorting. */
    rank: number;
  }
  const cards = new Map<string, Card>();
  // One card per team and season, whatever events hold it: a team's slug is its code, the one page's address (teamParams).
  const keyOf = (t: NcvaTeam) => `${t.clubSlug}/${t.slug}`;
  const perEvent = entries.map((entry, ei) => {
    const league = leagueOf(entry.file);
    const record = dayIndex(league, clubHasRecord).days.get(day)!;
    const order = new Map(league.ageGroups.map((a, i) => [a.ageGroup.id, i]));
    for (const t of dayTeams(league, record.local)) {
      const first = t.matches[0].match;
      const at = Date.parse(first.start);
      const card = cards.get(keyOf(t.team)) ?? cards.set(keyOf(t.team), { team: t.team, first: { ei, id: first.id, at }, times: [], ageGroups: new Map(), rank: Infinity }).get(keyOf(t.team))!;
      if (at < card.first.at) card.first = { ei, id: first.id, at };
      for (const m of t.matches) card.times.push({ at: Date.parse(m.match.start), text: startTime(m.match.start) });
      for (const a of t.ageGroups) {
        card.ageGroups.set(a.id, ageGroupTitle(a));
        card.rank = Math.min(card.rank, ei * 1000 + (order.get(a.id) ?? 0));
      }
    }
    return { entry, ei, league, record };
  });
  const firstIds = new Set([...cards.values()].map((c) => `${c.first.ei}:${c.first.id}`));

  const events: DayEventView[] = perEvent.map(({ entry, ei, league, record }) => {
    const anchors = new Set(record.local.map((m) => m.match.id).filter((id) => firstIds.has(`${ei}:${id}`)));
    const groups = groupDay(league, record.local);
    // The links lead to every match the page leaves out, so they are of the age groups of the day's shown matches, local
    // or not (`record.shown`: a match of a withheld round is in none of them, so no link depends on where one falls). The
    // first version took them from the local groups alone: an age group with no local team's match got no link though
    // its matches were counted among the others, and a day with no local match got none at all.
    const links = groupDay(league, record.shown).map((g) => ({ name: ageGroupTitle(g.ageGroup), href: ageGroupPath(season, entry.info.key, league.ageGroups.find((a) => a.ageGroup.id === g.ageGroup.id)!) }));
    const rest = record.shown.length - record.local.length;
    return {
      key: `${entry.info.key}-${entry.season}`,
      title: eventWords(entry),
      counts: `${record.local.length} of ${countWords(record.shown.length, 'match', 'matches')}`,
      note:
        record.local.length === 0
          ? 'No match of a team with a page on this site. Every match of an age group is on its page and its rounds’ pages.'
          : `This page lists the matches of the local clubs’ teams, the teams that have a page on this site${rest > 0 ? `; the other ${countWords(rest, 'match', 'matches')} of the day are not listed here` : ''}. Every match of an age group is on its page and its rounds’ pages.`,
      ageGroupLinks: links,
      ageGroups: groups.map((g) => ({
        key: String(g.ageGroup.id),
        title: ageGroupTitle(g.ageGroup),
        href: ageGroupPath(season, entry.info.key, league.ageGroups.find((a) => a.ageGroup.id === g.ageGroup.id)!),
        count: g.count,
        sites: g.sites.map((s) => ({
          key: String(s.siteId),
          name: league.file.sites.find((x) => x.id === s.siteId)?.name ?? '',
          matches: s.matches.map((m) => rowView(entry, ei, m, anchors)),
        })),
      })),
    };
  });

  // Each team's records in every event of the season, those with no match that day included: its title and its aliases.
  const inSeason = new Map([...cards].map(([k, c]) => [k, teamInSeason(c.team.clubSlug!, season, c.team.slug, seasonEvents)]));
  const teams: DayTeamCard[] = [...cards]
    .sort(([, a], [, b]) => a.rank - b.rank || a.team.name.localeCompare(b.team.name, 'en') || a.team.slug.localeCompare(b.team.slug))
    .map(([k, c]) => ({
      slug: c.team.slug,
      entry: followEntry(season, c.team.slug),
      // The page's own title rule (a club-mate of one name is told apart by its code).
      name: teamTitle(inSeason.get(k)!, season, seasonEvents),
      href: `#m${c.first.ei}-${c.first.id}`,
      ageGroups: [...c.ageGroups.values()].join(' and '),
      times: `${c.times.sort((x, y) => x.at - y.at).map((t) => t.text.replace(' PT', '')).join(', ')} PT`,
    }));

  // A team is followed under any slug it had in any event of the season (a former slug can be one event's alone), as on
  // its own page and the followed teams' page; the first version took the aliases of the first event it played that day.
  const follow = [...cards].map(([k, c]) => {
    const entry = followEntry(season, c.team.slug);
    return { entry, aliases: [...new Set([entry, ...inSeason.get(k)!.flatMap((f) => aliasesOf(season, f.team))])] };
  });
  const matchCount = events.reduce((n, e) => n + e.ageGroups.reduce((k, a) => k + a.count, 0), 0);
  const days = playDaysOf(seasonEvents);
  const at = days.indexOf(day);
  const link = (d: string | undefined) => (d === undefined ? null : { heading: dayHeading(d), href: dayPath(season, d) });
  const heading = dayHeading(day);
  const stamp = stampLine(entries.map((e) => e.file.fetchedAt).sort()[0]);
  const names = entries.map(eventWords);
  const title = `${heading}: club volleyball`;
  return {
    day,
    heading,
    title,
    description: `${heading}: ${countWords(matchCount, 'match', 'matches')} of local clubs’ teams in the ${names.join(' and the ')}, by age group and site, with the court, the time and the sets. The age groups’ pages hold every match. Unofficial.`,
    stamp,
    events,
    teams,
    follow,
    matchCount,
    prev: link(days[at - 1]),
    next: link(days[at + 1]),
    canonical: dayPath(season, day),
  };
}
