/**
 * /club-calendar and a club page's section of the same events (DESIGN §34), derived from
 * src/store/clubs/club-events.ts. Pure, so tests/site/features/clubs/club-calendar-view.test.ts can assert it over the
 * real file; every word the calendar prints about an event is chosen here.
 *
 * What the page promises, and this module enforces:
 *   - the split between "under way", "coming up" and "earlier" is the day the file was checked (`capturedAt`),
 *     never the build's clock: the site is rebuilt only in the high school season, so a build-time
 *     split would go stale through the club season. The page says which day it is;
 *   - an event whose next dates are not posted is never given dates: it reads "Not announced yet",
 *     with when it usually runs and when it was last held;
 *   - a quote is never in a view type (it is for maintainers);
 *   - every link label comes from what the link is ("Event page", "Fixtures and results",
 *     "Register"), never from its URL path.
 */

import { listWords } from '../../../core/words';
import { dateWithYear, monthDay } from '../../../core/dates';
import { getClub } from '../../../store/clubs/clubs';
import { clubDisplayName } from '../../../domain/clubs/clubs-schema';
import { getClubEvents, getClubEventsFile, getClubEventsFor } from '../../../store/clubs/club-events';
import { lastDay } from '../../../domain/clubs/club-events-schema';
import type { ClubEvent, ClubEventKind } from '../../../domain/clubs/club-events-schema';
import { pastEditionForCalendarEvent } from '../../../store/tournaments/past-results';
import { editionOfCalendarId } from '../../../domain/tournaments/editions';
import { editionHasPages } from '../../../store/tournaments/tournaments';
import { calendarDays, calendarSpan } from '../../words/date-spans';
import { MONTHS_LONG } from '../../words/month-names';
import { editionHref } from '../tournaments/archive/archive-links';

/** The label each row prints for its kind. */
export const KIND_LABELS: Record<ClubEventKind, string> = {
  tournament: 'Tournament',
  'indoor-tournament': 'Indoor tournament',
  'play-day': 'Play day',
  league: 'League',
  'indoor-league': 'Indoor league',
  pickup: 'Pickup sessions',
  showcase: 'Showcase',
  pathway: 'Player pathway',
  'national-event': 'National event',
};

const LEVEL_WORDS = { youth: 'Youth', adult: 'Adults', open: 'Youth and adults' } as const;

export interface CalendarLink {
  label: string;
  href: string;
}

export interface CalendarClubLink {
  name: string;
  href: string;
}

export interface CalendarEventRow {
  /** The anchor: `/club-calendar#<id>`. */
  id: string;
  name: string;
  kind: string;
  /** "Sat Dec 5 – Sun Dec 6, 2026", or "Not announced yet" for an expected event. */
  when: string;
  /** A machine-readable first day for `<time>`, when there is one. */
  dateTime: string | null;
  /** "Dates tentative", "Usually Memorial Day weekend · last held May 23–25, 2026". */
  dateNote: string | null;
  /** "League days: Apr 12, Apr 19, Apr 26 and May 10, 2026". */
  sessions: string | null;
  /** "Stanford Varsity Field Hockey Turf, Stanford, CA". */
  where: string | null;
  /** "Youth · U12, U14, U16, U19". */
  who: string;
  organizer: string;
  host: CalendarClubLink | null;
  clubs: CalendarClubLink[];
  summary: string | null;
  links: CalendarLink[];
  /**
   * Results on this site (DESIGN §44): the archived edition this entry is ("Results"), or the last edition of the
   * event this entry is the next one of ("Last year’s results"); null when the archive has neither.
   */
  results: CalendarLink | null;
  /**
   * The entry's own pages on this site (DESIGN §57): the tournament edition it is (src/domain/tournaments/editions.ts
   * `calendarId`), when this build has its pages; null otherwise.
   */
  page: CalendarLink | null;
  /** The other pages the row was read from, each URL once, labelled by what it is. */
  sources: CalendarLink[];
}

export interface CalendarMonth {
  /** `2026-12` → the anchor `month-2026-12`. */
  id: string;
  heading: string;
  events: CalendarEventRow[];
}

export interface CalendarResourceRow {
  id: string;
  name: string;
  organizer: string;
  what: string;
  href: string;
  feed: string | null;
}

export interface ClubCalendarView {
  /** "Nov 13, 2026": the day the list was read. */
  checkedOn: string;
  /** Begun before that day and not over: a league part-way through its season. */
  underway: CalendarEventRow[];
  /** Coming up after that day, by the month each starts in. */
  months: CalendarMonth[];
  /** Recurring events whose next dates were not posted that day. */
  undated: CalendarEventRow[];
  /** Over before that day, latest first, and with no results on this site: those are on its tournaments pages. */
  earlier: CalendarEventRow[];
  resources: CalendarResourceRow[];
  upcomingCount: number;
}

function clubLink(slug: string): CalendarClubLink {
  const club = getClub(slug);
  if (!club) throw new Error(`calendar-view: no club ${slug}`);
  return { name: clubDisplayName(club), href: `/clubs/${slug}` };
}

function sessionWords(e: ClubEvent): string | null {
  if (e.sessions.length === 0) return null;
  const years = new Set(e.sessions.map((d) => d.slice(0, 4)));
  const days = e.sessions.map((d) => monthDay(d));
  const tail = years.size === 1 ? `, ${[...years][0]}` : '';
  return `${e.kind === 'league' || e.kind === 'indoor-league' ? 'League days' : 'Days'}: ${listWords(days)}${tail}`;
}

function resultsLink(id: string): CalendarLink | null {
  const found = pastEditionForCalendarEvent(id);
  if (!found) return null;
  return { label: found.relation === 'this' ? 'Results' : 'Last year’s results', href: editionHref(found.edition) };
}

function pageLink(id: string): CalendarLink | null {
  const edition = editionOfCalendarId(id);
  return edition && editionHasPages(edition) ? { label: 'Tournament page on this site', href: edition.path } : null;
}

export function eventRow(e: ClubEvent): CalendarEventRow {
  const links: CalendarLink[] = [{ label: 'Event page', href: e.url }];
  if (e.fixturesUrl && e.fixturesUrl !== e.url) links.push({ label: 'Fixtures and results', href: e.fixturesUrl });
  if (e.registrationUrl && e.registrationUrl !== e.url && e.registrationUrl !== e.fixturesUrl) {
    links.push({ label: 'Register', href: e.registrationUrl });
  }
  const linked = new Set(links.map((l) => l.href));
  const sources: CalendarLink[] = [];
  for (const s of e.sources) {
    if (linked.has(s.url)) continue;
    linked.add(s.url);
    sources.push({ label: s.what, href: s.url });
  }

  let when: string;
  let dateNote: string | null = null;
  if (e.start === null) {
    when = 'Dates not announced yet';
    const parts = [e.expectedWhen ? `Usually ${e.expectedWhen}` : null, e.lastHeld ? `last held ${calendarSpan(e.lastHeld.start, e.lastHeld.end)}` : null];
    dateNote = parts.filter(Boolean).join(' · ') || null;
  } else {
    when = calendarDays(e.start, e.end);
    if (e.dateStatus === 'tentative') dateNote = 'Dates tentative';
  }

  return {
    id: e.id,
    name: e.name,
    kind: KIND_LABELS[e.kind],
    when,
    dateTime: e.start,
    dateNote,
    sessions: sessionWords(e),
    where: [e.venue, e.place].filter(Boolean).join(', ') || null,
    who: [LEVEL_WORDS[e.level], e.divisions].filter(Boolean).join(' · '),
    organizer: e.organizer,
    host: e.hostClub ? clubLink(e.hostClub) : null,
    clubs: e.clubs.map(clubLink),
    summary: e.summary,
    links,
    results: resultsLink(e.id),
    page: pageLink(e.id),
    sources,
  };
}

export function buildClubCalendarView(): ClubCalendarView {
  const file = getClubEventsFile();
  const today = file.capturedAt;
  const months = new Map<string, CalendarMonth>();
  const undated: CalendarEventRow[] = [];
  const underway: CalendarEventRow[] = [];
  const earlier: ClubEvent[] = [];
  let upcomingCount = 0;
  for (const e of getClubEvents()) {
    const last = lastDay(e);
    if (e.start === null || last === null) {
      undated.push(eventRow(e));
      continue;
    }
    if (last < today) {
      if (pastEditionForCalendarEvent(e.id)?.relation !== 'this') earlier.push(e);
      continue;
    }
    if (e.start < today) {
      underway.push(eventRow(e));
      upcomingCount += 1;
      continue;
    }
    const key = e.start.slice(0, 7);
    let month = months.get(key);
    if (!month) {
      month = { id: key, heading: `${MONTHS_LONG[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`, events: [] };
      months.set(key, month);
    }
    month.events.push(eventRow(e));
    upcomingCount += 1;
  }
  earlier.sort((a, b) => (lastDay(b) ?? '').localeCompare(lastDay(a) ?? '') || a.name.localeCompare(b.name));
  return {
    checkedOn: dateWithYear(today),
    underway,
    months: [...months.values()],
    undated,
    earlier: earlier.map(eventRow),
    resources: file.resources.map((r) => ({
      id: r.id,
      name: r.name,
      organizer: r.organizer,
      what: r.what,
      href: r.url,
      feed: r.calendarFeedUrl,
    })),
    upcomingCount,
  };
}

/** A club page's events: the ones it hosts and the ones its pages list, coming up first. */
export interface ClubEventLine {
  id: string;
  name: string;
  href: string;
  /** "Hosts" or "On its schedule"; "Hosted" or "Played" for an event over before the list was read. */
  role: string;
  when: string;
}

/**
 * A club's events in reading order: those under way or coming up on the day the list was read (calendar
 * order), then those whose dates are not posted, then those already over (latest first), each worded
 * in its own tense. `keep` leaves events out.
 */
export function clubEventLines(slug: string, keep: (e: ClubEvent) => boolean = () => true): ClubEventLine[] {
  const today = getClubEventsFile().capturedAt;
  const events = getClubEventsFor(slug).filter(keep);
  const over = (e: ClubEvent) => {
    const last = lastDay(e);
    return last !== null && last < today;
  };
  const ahead = events.filter((e) => e.start !== null && !over(e));
  const undated = events.filter((e) => e.start === null);
  const earlier = events
    .filter(over)
    .sort((a, b) => (lastDay(b) ?? '').localeCompare(lastDay(a) ?? ''));
  return [...ahead, ...undated, ...earlier].map((e) => {
    const hosts = e.hostClub === slug;
    const past = over(e);
    const results = past ? pastEditionForCalendarEvent(e.id) : undefined;
    return {
      id: e.id,
      name: e.name,
      // An event over with results here is on its own page, not on the calendar.
      href: results?.relation === 'this' ? editionHref(results.edition) : `/club-calendar#${e.id}`,
      role: past ? (hosts ? 'Hosted' : 'Played') : hosts ? 'Hosts' : 'On its schedule',
      when: e.start === null ? 'Dates not announced yet' : calendarSpan(e.start, e.end),
    };
  });
}
