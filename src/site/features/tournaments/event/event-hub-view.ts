import { plural } from '../../../../core/words';
import { type FestivalClub } from '../../../../store/tournaments/live-event-files';
import { FESTIVAL_EVENTS } from '../../../../domain/tournaments/live-events';
import { festivalResultsStamp } from '../../../../domain/tournaments/results-stamp';
import {
  byDayAndSlot,
  finalsOf,
  gameRow,
  latestAndNext,
  type DayModel,
  type GameRowModel,
  type SlotModel,
} from './model/game-rows';
import { clubHref, divisionHref, type EventModel } from './model/event-model';
import { type TeamCardModel } from './model/team-card';
import { clockET, dayKeyET, dayLabelET, stampWords } from './event-time';
import { cardOf } from './qualify-view';
import { siteClubInfo, squadSiteClubs, type SiteClubLookup, type SquadLookup } from './site-clubs';
import type { TeamTie } from '../archive/past-results-view';

/**
 * An event's own page (DESIGN §35 §6): where the event stands, the reader's followed teams, the California teams,
 * the latest results and the next slot, then a way into every division and club. Everything from the file's
 * statuses; nothing from the clock.
 */

export interface DivisionRowModel {
  slug: string;
  href: string;
  /** 'U19'. */
  short: string;
  /** 'U-19 Girls 11v11'. */
  name: string;
  format: string;
  teams: number;
  pools: number;
  finals: number;
  games: number;
  /** '6 pools · 32 teams · 24 of 80 games final'. */
  facts: string;
  hasBracket: boolean;
}

export interface ClubLinkModel {
  slug: string;
  href: string;
  name: string;
  teams: number;
}

export interface CaliforniaClubModel {
  slug: string;
  name: string;
  href: string;
  /** 'San Francisco'. */
  region: string | null;
  /** This site's club page, when the club has one. */
  site: { name: string; href: string } | null;
  /** A joint squad of clubs on this site (DESIGN §59.4): its clubs, each linked; absent for any other club. */
  squad?: TeamTie;
  teams: TeamCardModel[];
}

export interface CaliforniaGroupModel {
  id: 'norcal' | 'socal';
  heading: 'Northern California' | 'Southern California';
  clubs: CaliforniaClubModel[];
}

export interface HubViewModel {
  name: string;
  /** 'Naples, Fla.'. */
  place: string;
  venue: string;
  /** 'Nov 26–28'. */
  dates: string;
  /** 'Day 2 of 3 · 143 of 295 games final' / 'Final results' / 'Starts Thu Nov 26, 8:00 AM ET'. */
  status: string;
  complete: boolean;
  /** 'Thu 3:42 PM ET · 12:42 PM PT'. */
  stamp: string;
  fetchedAt: string;
  resultsUrl: string;
  infoUrl: string;
  /** Every team, for the hidden "Your teams" cards. */
  cards: TeamCardModel[];
  california: CaliforniaGroupModel[];
  latest: SlotModel<GameRowModel> | null;
  next: SlotModel<GameRowModel> | null;
  divisions: DivisionRowModel[];
  clubs: ClubLinkModel[];
  teams: number;
  games: number;
  finals: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Nov 26–28' from two date keys in one month; 'Nov 30–Dec 2' across two. */
export function eventDates(start: string, end: string): string {
  const [, sm, sd] = start.split('-').map(Number);
  const [, em, ed] = end.split('-').map(Number);
  if (start === end) return `${MONTHS[sm - 1]} ${sd}`;
  return sm === em ? `${MONTHS[sm - 1]} ${sd}–${ed}` : `${MONTHS[sm - 1]} ${sd}–${MONTHS[em - 1]} ${ed}`;
}

/** 'Fla.' for the feed's 'FL': the site's AP state style. Only the venues' states are ever needed. */
const AP_STATE: Record<string, string> = { FL: 'Fla.', CA: 'Calif.', VA: 'Va.' };

/**
 * Where the event is played: 'Naples, Fla.'; with more than one complex their towns, one state named once
 * ('Glen Allen and Midlothian, Va.').
 */
export function eventPlace(tournament: EventModel['file']['tournament']): string {
  const venues = tournament.venues ?? [tournament.venue];
  const state = (s: string) => AP_STATE[s] ?? s;
  const states = [...new Set(venues.map((v) => v.state))];
  const towns = [...new Set(venues.map((v) => v.city))];
  if (states.length === 1) return `${towns.join(' and ')}, ${state(states[0]!)}`;
  return venues.map((v) => `${v.city}, ${state(v.state)}`).join(' and ');
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** The status line, from the data. */
export function statusLine(m: EventModel): { text: string; complete: boolean } {
  const { games, tournament } = m.file;
  const finals = finalsOf(games);
  if (games.length > 0 && finals === games.length) return { text: 'Final results', complete: true };
  const started = games.filter((g) => g.status !== 'scheduled');
  if (started.length === 0) {
    const first = games[0];
    return { text: first ? `Starts ${dayLabelET(first.startUtc)}, ${clockET(first.startUtc)} ET` : 'Schedule not posted yet', complete: false };
  }
  const days = daysBetween(tournament.startDate, tournament.endDate) + 1;
  const day = Math.min(days, Math.max(1, daysBetween(tournament.startDate, dayKeyET(started.at(-1)!.startUtc)) + 1));
  return { text: `Day ${day} of ${days} · ${finals} of ${plural(games.length, 'game')} final`, complete: false };
}

export function divisionRows(m: EventModel): DivisionRowModel[] {
  return m.file.divisions.map((d) => {
    const games = m.file.games.filter((g) => g.divisionKey === d.key);
    const teams = m.file.teams.filter((t) => t.divisionKey === d.key).length;
    const finals = finalsOf(games);
    return {
      slug: d.slug,
      href: divisionHref(d.slug, m.base),
      short: d.short,
      name: d.name,
      format: d.format,
      teams,
      pools: d.pools.length,
      finals,
      games: games.length,
      facts: [plural(teams, 'team'), plural(d.pools.length, 'pool'), `${finals} of ${plural(games.length, 'game')} final`].join(' · '),
      hasBracket: games.some((g) => g.kind === 'placement'),
    };
  });
}

/** The California clubs' teams, Northern then Southern: by this site's club region where it has the club, else the curated flag. */
export function californiaGroups(m: EventModel, site: SiteClubLookup = siteClubInfo, squads: SquadLookup = squadSiteClubs): CaliforniaGroupModel[] {
  const groups: CaliforniaGroupModel[] = [
    { id: 'norcal', heading: 'Northern California', clubs: [] },
    { id: 'socal', heading: 'Southern California', clubs: [] },
  ];
  for (const club of m.clubs.filter((c) => c.california)) {
    const info = club.siteClub ? site(club.siteClub) : null;
    const half = info?.siteRegion ?? (club.norCal ? 'norcal' : 'socal');
    groups.find((g) => g.id === half)!.clubs.push(californiaClub(m, club, info, info ? null : squads(club.slug)));
  }
  return groups.filter((g) => g.clubs.length > 0);
}

function californiaClub(m: EventModel, club: FestivalClub, info: ReturnType<SiteClubLookup>, squad: TeamTie | null): CaliforniaClubModel {
  return {
    slug: club.slug,
    name: club.name,
    href: clubHref(club.slug, m.base),
    region: info?.regionLabel ?? club.region,
    site: info ? { name: info.name, href: info.href } : null,
    ...(squad ? { squad } : {}),
    teams: club.teamIds.map((id) => cardOf(m, id)),
  };
}

export function buildHubView(m: EventModel, site: SiteClubLookup = siteClubInfo): HubViewModel {
  const { tournament, games, teams, fetchedAt } = m.file;
  const { text, complete } = statusLine(m);
  const { latest, next } = latestAndNext(m.file);
  const slotOf = (startUtc: string | null): SlotModel<GameRowModel> | null => {
    if (!startUtc) return null;
    const days: DayModel<GameRowModel>[] = byDayAndSlot(
      games.filter((g) => g.startUtc === startUtc),
      (g) => gameRow(m, g),
    );
    return days[0]?.slots[0] ?? null;
  };
  return {
    name: tournament.name,
    place: eventPlace(tournament),
    venue: (tournament.venues ?? [tournament.venue]).map((v) => v.name).join(' and '),
    dates: eventDates(tournament.startDate, tournament.endDate),
    status: text,
    complete,
    stamp: stampWords(fetchedAt),
    fetchedAt,
    resultsUrl: tournament.resultsUrl,
    infoUrl: tournament.infoUrl,
    cards: teams.map((t) => cardOf(m, t.id)),
    california: californiaGroups(m, site),
    latest: slotOf(latest),
    next: slotOf(next),
    divisions: divisionRows(m),
    clubs: m.clubs.map((c) => ({ slug: c.slug, href: clubHref(c.slug, m.base), name: c.name, teams: c.teamIds.length })),
    teams: teams.length,
    games: games.length,
    finals: finalsOf(games),
  };
}

/** The chrome every page of an event shares: the event's name, where and when, and how fresh its scores are. */
export interface EventChromeModel {
  name: string;
  place: string;
  dates: string;
  stamp: string;
  /** The committed file's fetchedAt: when the scores were last checked. */
  fetchedAt: string;
  /** A stamp of the results alone (festivalResultsStamp), printed as `data-fest-stamp` for the freshness poll. */
  resultsStamp: string;
  resultsUrl: string;
  complete: boolean;
  tabs: { id: string; href: string; label: string }[];
}

export function buildChrome(m: EventModel): EventChromeModel {
  const { tournament, fetchedAt } = m.file;
  return {
    name: tournament.name,
    place: eventPlace(tournament),
    dates: eventDates(tournament.startDate, tournament.endDate),
    stamp: stampWords(fetchedAt),
    fetchedAt,
    resultsStamp: festivalResultsStamp(m.file),
    resultsUrl: tournament.resultsUrl,
    complete: statusLine(m).complete,
    tabs: [
      // An NITQ site's pages lead back to the season (DESIGN §49.8).
      ...(m.event.site ? [{ id: 'season', href: FESTIVAL_EVENTS.nitq.base, label: 'All sites' }] : []),
      { id: 'overview', href: m.base, label: 'Overview' },
      { id: 'schedule', href: `${m.base}/schedule`, label: 'Schedule' },
      ...m.file.divisions.map((d) => ({ id: d.slug, href: divisionHref(d.slug, m.base), label: d.short })),
      { id: 'clubs', href: `${m.base}/clubs`, label: 'Clubs' },
    ],
  };
}
