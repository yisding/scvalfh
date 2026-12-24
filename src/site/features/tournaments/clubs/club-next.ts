/**
 * What a club's page lists as Next (DESIGN §74.3), soonest first:
 *
 * - each live event with a game of the club's still to play: the soonest one's schedule, a line per team for the rest;
 * - the National Indoor Tournament its teams have qualified for, from the qualifiers' results
 *   (../event/qualify-view.ts), never from a club's own plan to enter;
 * - the dated tournaments and showcases the club calendar says it enters (data/field-hockey/club-events.json), for a
 *   club with a page at /clubs. A league, a play day, a pickup session or a pathway camp is not a tournament.
 *
 * Whether an event is over is the files' question: every game final, or the club's own with none to come, or its last day
 * before the newest day anything here was read (src/store/tournaments/data-day.ts). Never the clock's.
 */
import { TOURNAMENT_KINDS, lastDay, type ClubEvent } from '../../../../domain/clubs/club-events-schema';
import type { NationalTeam } from '../../../../domain/club-rating/national-club-teams';
import type { LiveEdition } from '../../../../domain/tournaments/event-keys';
import type { FestivalEventId } from '../../../../domain/tournaments/live-events';
import { NITQ_SEASON, type NitqAge } from '../../../../domain/tournaments/nitq-season';
import { editionAnchor, editionOfCalendarId } from '../../../../domain/tournaments/editions';
import { getClubEventsFor } from '../../../../store/clubs/club-events';
import { getFestival } from '../../../../store/tournaments/live-event-files';
import { editionHasPages, seriesName } from '../../../../store/tournaments/tournaments';
import { dateWithYear } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import { datesWithYear } from '../../../words/date-spans';
import { eventPlace, placeWords } from '../../../words/event-place';
import { divisionWords } from '../archive/division-words';
import { aheadWords } from '../event/ahead-words';
import { buildChrome, statusLine } from '../event/event-hub-view';
import { eventModel } from '../event/model/build-model';
import { byDayAndSlot, type DayModel } from '../event/model/game-rows';
import { opponentWords, playingTeamIds } from '../event/model/sides';
import { teamGame, type TeamGameModel } from '../event/model/team-games';
import { cardOf, qualifyOf } from '../event/qualify-view';
import { liveWindowsOf } from '../event/live-windows-of';
import { ageBeside, type ClubTeamRow } from '../event/team-row';

interface NextHead {
  key: string;
  name: string;
  href: string;
  /** 'Dec 27, 2026'. */
  when: string;
  place: string | null;
  start: string;
}

export interface NextTeam {
  key: string;
  name: string;
  href: string;
  /** Null where its name says it. */
  age: string | null;
  /** 'Fri Jan 15, 5:00 PM ET v NJ GRIT, Field 3'; where it qualified, at the NIT. */
  words: string;
  slug: string;
}

/** An event with a posted schedule. */
export interface NextLive extends NextHead {
  kind: 'live';
  event: FestivalEventId;
  /** The event's anchor here: 'nitq-downingtown-2027'. */
  anchor: string;
  /** 'Starts Sun Dec 27, 8:00 AM ET'. */
  status: string;
  slugs: string[];
  teams: NextTeam[];
  games: number;
  /** The soonest event's games by day and time, the first day with one still to play first; null for a later event. */
  days: Array<DayModel<TeamGameModel>> | null;
  /** How its teams are doing, once one of them has a result (club-page-view.ts fills it). */
  rows: ClubTeamRow[];
  /** The files' stamp for the soonest event's "New scores are in" line, and its live windows. */
  fresh: { stamp: string; url: string; read: string; source: string; windows: string | null } | null;
}

/** An event with dates and no schedule here: the club's plan to enter it, or the NIT its teams qualified for. */
export interface NextDated extends NextHead {
  kind: 'dated';
  notes: string[];
  teams: NextTeam[];
}

export type NextEvent = NextLive | NextDated;

export interface ClubNext {
  events: NextEvent[];
  /** The tournaments it plans to enter whose dates are not posted. */
  undated: Array<{ name: string; href: string }>;
  /** The day the calendar's dates were read ('Dec 12, 2026'), when one is listed. */
  datesRead: string | null;
}

type LiveTeam = Extract<NationalTeam['team'], { kind: 'live' }>;

/** Whether a live event is over for a club's page, `teams` the club's there. */
export function eventOver(e: LiveEdition, teams: readonly Pick<LiveTeam, 'teamId'>[], day: string): boolean {
  const m = eventModel(e.festivalKey);
  if (statusLine(m).complete || getFestival(e.festivalKey).tournament.endDate < day) return true;
  return teams.every((t) => {
    const { last, next, placementAhead, fedAhead } = cardOf(m, t.teamId);
    return last !== null && next === null && !placementAhead && fedAhead === null;
  });
}

function liveEvent(e: LiveEdition, teams: readonly LiveTeam[]): NextLive {
  const m = eventModel(e.festivalKey);
  const { tournament } = m.file;
  const ids = new Set(teams.map((t) => t.teamId));
  const games = m.file.games.filter((g) => playingTeamIds(m, g).some((id) => ids.has(id)));
  const cards = teams.map((t) => cardOf(m, t.teamId));
  // A game between two of the club's teams is on the list once, read from the first side's.
  const days = byDayAndSlot(games, (g) => teamGame(m, g, playingTeamIds(m, g).find((id) => ids.has(id))!));
  const open = days.findIndex((d) => d.slots.some((s) => s.rows.some((g) => g.status !== 'final')));
  const chrome = buildChrome(m);
  return {
    kind: 'live',
    key: e.path,
    anchor: editionAnchor(e.path),
    name: seriesName(e.series),
    href: e.path,
    when: datesWithYear(tournament.startDate, tournament.endDate),
    place: eventPlace(tournament),
    start: tournament.startDate,
    event: m.event.id,
    status: statusLine(m).text,
    slugs: cards.map((c) => c.team.slug),
    teams: cards.map((c) => ({
      key: c.team.slug,
      name: c.team.name,
      href: c.team.href,
      age: ageBeside(c.team.name, c.team.divisionShort),
      words: c.next ? `${c.next.when} v ${opponentWords(c.next.opponent)}, ${c.next.field}` : aheadWords(c),
      slug: c.team.slug,
    })),
    games: games.length,
    days: open > 0 ? [days[open]!, ...days.filter((_, i) => i !== open)] : days,
    rows: [],
    fresh: { stamp: chrome.resultsStamp, url: `${m.base}/clubs`, read: chrome.stamp, source: chrome.resultsUrl, windows: liveWindowsOf(e.festivalKey) },
  };
}

/** The NIT the club's teams have qualified for, by age group. */
function indoorTournament(teams: readonly LiveTeam[], day: string): NextDated[] {
  return (Object.keys(NITQ_SEASON.nit) as NitqAge[]).flatMap((age) => {
    const nit = NITQ_SEASON.nit[age];
    if (nit.end < day) return [];
    const through = teams.flatMap((t): NextTeam[] => {
      const m = eventModel(t.edition.festivalKey);
      if (!m.event.qualifying || qualifyOf(m, t.teamId).state !== 'qualified') return [];
      const { team } = cardOf(m, t.teamId);
      if (team.divisionShort.slice(0, 3) !== age) return [];
      return [{ key: `${t.edition.path}/${team.slug}`, name: team.name, href: team.href, age: ageBeside(team.name, age), words: `qualified at ${m.file.tournament.venue.city}`, slug: team.slug }];
    });
    if (through.length === 0) return [];
    return [{
      kind: 'dated' as const,
      key: nit.calendarId,
      name: `National Indoor Tournament, ${age}`,
      href: `/club-calendar#${nit.calendarId}`,
      when: datesWithYear(nit.start, nit.end),
      place: nit.place,
      start: nit.start,
      notes: [],
      teams: through,
    }];
  });
}

const NIT_ENTRIES = new Set(Object.values(NITQ_SEASON.nit).map((n) => n.calendarId));

function calendarEvent(e: ClubEvent & { start: string }): NextDated {
  const edition = editionOfCalendarId(e.id);
  const notes: string[] = [];
  if (edition?.state === 'announced') notes.push('Schedule not posted yet.');
  if (e.dateStatus === 'tentative') notes.push('Dates tentative.');
  return {
    kind: 'dated',
    key: e.id,
    name: divisionWords(e.name),
    href: edition && editionHasPages(edition) ? edition.path : `/club-calendar#${e.id}`,
    when: datesWithYear(e.start, lastDay(e)!),
    place: e.place === null ? null : placeWords(e.place),
    start: e.start,
    notes,
    teams: [],
  };
}

/**
 * The tournaments among the calendar's `events` still to come on `day`. An event with its own schedule here is left to
 * its file, which knows more.
 */
export function calendarTournaments(events: readonly ClubEvent[], day: string): NextDated[] {
  return events.flatMap((e) => {
    if (!TOURNAMENT_KINDS.has(e.kind) || e.start === null || lastDay(e)! < day) return [];
    if (editionOfCalendarId(e.id)?.state === 'live') return [];
    return [calendarEvent({ ...e, start: e.start })];
  });
}

/** The tournaments a /clubs club plans to enter with no dates posted, by name. */
function undatedTournaments(site: string): ClubNext['undated'] {
  return getClubEventsFor(site).flatMap((e) => (TOURNAMENT_KINDS.has(e.kind) && e.start === null ? [{ name: e.name, href: `/club-calendar#${e.id}` }] : []));
}

/** `teams`: the club's teams and its joint squads'; `site`: its /clubs slug. */
export function clubNext(teams: readonly NationalTeam[], site: string | null, day: string, datesRead: string): ClubNext {
  const live = teams.flatMap(({ team }) => (team.kind === 'live' ? [team] : []));
  const byEvent = new Map<string, LiveTeam[]>();
  for (const t of live) byEvent.set(t.edition.path, [...(byEvent.get(t.edition.path) ?? []), t]);
  // The NIT is listed from the results that qualify a team for it, not from a club's plan.
  const dated = site === null ? [] : calendarTournaments(getClubEventsFor(site).filter((e) => !NIT_ENTRIES.has(e.id)), day);
  const events: NextEvent[] = [...[...byEvent.values()].flatMap((list) => (eventOver(list[0]!.edition, list, day) ? [] : [liveEvent(list[0]!.edition, list)])), ...indoorTournament(live, day), ...dated];
  for (const e of dated) if (/^ncc-/.test(e.key)) e.notes.push('If a team qualifies in the spring.');
  events.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  const soonest = events.find((e) => e.kind === 'live');
  for (const e of events) {
    if (e.kind === 'live' && e !== soonest) {
      e.days = null;
      e.fresh = null;
    }
  }
  const undated = site === null ? [] : undatedTournaments(site);
  return { events, undated, datesRead: dated.length + undated.length > 0 ? dateWithYear(datesRead) : null };
}

/** '6 teams · 17 games'. */
export const nextCounts = (e: NextLive): string => `${plural(e.teams.length, 'team')} · ${plural(e.games, 'game')}`;
