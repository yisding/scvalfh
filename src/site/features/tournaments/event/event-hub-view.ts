import { plural } from '../../../../core/words';
import type { FestivalClub } from '../../../../domain/tournaments/event-clubs';
import { FESTIVAL_EVENTS } from '../../../../domain/tournaments/live-events';
import { festivalResultsStamp } from '../../../../domain/tournaments/results-stamp';
import { clockET, dayKeyET, dayLabelET, stampWords } from './event-time';
import { cardOf } from './qualify-view';
import { siteClubInfo } from './site-clubs';
import type { SiteClubLookup } from './site-clubs';
import { editionTitle, editionYears } from '../../../../domain/tournaments/editions';
import { datesWithYear } from '../../../words/date-spans';
import { eventPlace } from '../../../words/event-place';
import { byDayAndSlot, finalsOf, gameRow, latestAndNext } from './model/game-rows';
import type { DayModel, GameRowModel, SlotModel } from './model/game-rows';
import { clubHref, divisionHref, teamRef } from './model/event-model';
import type { EventModel, TeamRef } from './model/event-model';
import { poolComplete, poolHasResults, tieAt } from './model/pools';
import type { TeamCardModel } from './model/team-card';
import { firstPlaceFinals, type CrossoverResultModel } from './model/crossover-results';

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
  format: string;
  /** '32 teams · 6 pools · 24 of 80 games final'; '… · 80 games' once they all are. */
  facts: string;
  hasBracket: boolean;
  /** Its finals for 1st place, once played (model/crossover-results.ts firstPlaceFinals). */
  finals: CrossoverResultModel[];
  /** '1st-place finals' between two pools' winners; 'Final, 1st v 2nd' within one pool. */
  finalsLabel: string;
  /**
   * The winners of its pools that feed no final, once each pool is complete, where the event's own rules make a table's
   * first a winner (poolWinners).
   */
  poolWinners: PoolWinnerModel[];
}

export interface PoolWinnerModel {
  /** 'Pool P'. */
  pool: string;
  /** One team, or every team level at the top of the table (DESIGN §35.5). */
  teams: TeamRef[];
}

export interface CaliforniaClubModel {
  slug: string;
  name: string;
  /** Its page (clubHref), or null. */
  href: string | null;
  /** 'San Francisco'. */
  region: string | null;
  teams: TeamCardModel[];
}

export interface CaliforniaGroupModel {
  id: 'norcal' | 'socal';
  heading: 'Northern California' | 'Southern California';
  clubs: CaliforniaClubModel[];
}

export interface HubViewModel {
  /** 'National Hockey Festival 2026', 'NIT Qualifier, Brighton, 2026–27'. */
  name: string;
  /** 'Naples, Fla.'. */
  place: string;
  venue: string;
  /** 'Nov 26–28, 2026'. */
  dates: string;
  /**
   * 'Day 2 of 3 · 143 of 295 games final' / 'Final results' / 'Final results · 1 game with no score posted' /
   * 'Starts Thu Nov 26, 8:00 AM ET'.
   */
  status: string;
  /** No game is to come (EventModel.over). */
  complete: boolean;
  resultsUrl: string;
  infoUrl: string;
  /** Every team, for the hidden "Your teams" cards. */
  cards: TeamCardModel[];
  california: CaliforniaGroupModel[];
  latest: SlotModel<GameRowModel> | null;
  next: SlotModel<GameRowModel> | null;
  divisions: DivisionRowModel[];
  teams: number;
  games: number;
  finals: number;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** The event as its pages title it, its edition's name and years (DESIGN §74.2). */
export function eventHeading(m: Pick<EventModel, 'base' | 'event'>): string {
  const [series, edition] = m.base.split('/').slice(-2) as [string, string];
  return editionTitle(m.event.title, editionYears(series, edition));
}

/** The status line, from the data. */
export function statusLine(m: EventModel): { text: string; complete: boolean } {
  const { games, tournament } = m.file;
  const finals = finalsOf(games);
  if (m.over) {
    const unposted = games.length - finals;
    return { text: finals === 0 ? 'No scores posted' : ['Final results', unposted > 0 ? `${plural(unposted, 'game')} with no score posted` : null].filter(Boolean).join(' · '), complete: true };
  }
  const started = games.filter((g) => g.status !== 'scheduled');
  if (started.length === 0) {
    const first = games[0];
    return { text: first ? `Starts ${dayLabelET(first.startUtc)}, ${clockET(first.startUtc)} ET` : 'Schedule not posted yet', complete: false };
  }
  const days = daysBetween(tournament.startDate, tournament.endDate) + 1;
  const day = Math.min(days, Math.max(1, daysBetween(tournament.startDate, dayKeyET(started.at(-1)!.startUtc)) + 1));
  return { text: `Day ${day} of ${days} · ${finals} of ${plural(games.length, 'game')} final`, complete: false };
}

/**
 * Each pool's table winner in a division, where no game ranks the pools' firsts: the festival's Pool Champion medals go
 * to it (DESIGN §35.5), and Shooting Star recognizes it (§37). No other event says so: a qualifier's pool winners are in
 * its own list, and the Winter Escape recognizes none in its Open division (§54).
 */
export function poolWinners(m: EventModel, divisionKey: number): PoolWinnerModel[] {
  if (m.event.id !== 'festival' && m.event.id !== 'shootingstar') return [];
  const fed = new Set((m.placementOfDivision.get(divisionKey) ?? []).flatMap((g) => g.sides.map((s) => s.source?.poolId)));
  return m.divisionByKey.get(divisionKey)!.pools.flatMap((pool) => {
    if (fed.has(pool.id) || !poolComplete(m, pool.id) || !poolHasResults(m, pool.id)) return [];
    return [{ pool: pool.name, teams: pool.teamIds.slice(0, tieAt(m, pool, 1).last).map((id) => teamRef(m, id)) }];
  });
}

export function divisionRows(m: EventModel): DivisionRowModel[] {
  return m.file.divisions.map((d) => {
    const games = m.file.games.filter((g) => g.divisionKey === d.key);
    const teams = m.file.teams.filter((t) => t.divisionKey === d.key).length;
    const finals = finalsOf(games);
    const firsts = firstPlaceFinals(m, d.key).filter((g) => g.status === 'final');
    const onePool = firsts.every((g) => !g.betweenPools);
    return {
      slug: d.slug,
      href: divisionHref(d.slug, m.base),
      short: d.short,
      format: d.format,
      facts: [plural(teams, 'team'), plural(d.pools.length, 'pool'), finals === games.length ? plural(games.length, 'game') : `${finals} of ${plural(games.length, 'game')} final`].join(' · '),
      hasBracket: games.some((g) => g.kind === 'placement'),
      finals: firsts,
      finalsLabel: onePool ? 'Final, 1st v 2nd' : firsts.length === 1 ? '1st-place final' : '1st-place finals',
      poolWinners: poolWinners(m, d.key),
    };
  });
}

/**
 * The California clubs' teams, Northern then Southern: by this site's club region where it has the club, else the
 * curated flag.
 */
export function californiaGroups(m: EventModel, site: SiteClubLookup = siteClubInfo): CaliforniaGroupModel[] {
  const groups: CaliforniaGroupModel[] = [
    { id: 'norcal', heading: 'Northern California', clubs: [] },
    { id: 'socal', heading: 'Southern California', clubs: [] },
  ];
  for (const club of m.clubs.filter((c) => c.california)) {
    const info = club.siteClub ? site(club.siteClub) : null;
    const half = info?.siteRegion ?? (club.norCal ? 'norcal' : 'socal');
    groups.find((g) => g.id === half)!.clubs.push(californiaClub(m, club, info));
  }
  return groups.filter((g) => g.clubs.length > 0);
}

function californiaClub(m: EventModel, club: FestivalClub, info: ReturnType<SiteClubLookup>): CaliforniaClubModel {
  return {
    slug: club.slug,
    name: club.name,
    href: clubHref(club, m.base),
    region: info?.regionLabel ?? club.region,
    teams: club.teamIds.map((id) => cardOf(m, id)),
  };
}

export function buildHubView(m: EventModel, site: SiteClubLookup = siteClubInfo): HubViewModel {
  const { tournament, games, teams } = m.file;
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
    name: eventHeading(m),
    place: eventPlace(tournament),
    venue: (tournament.venues ?? [tournament.venue]).map((v) => v.name).join(' and '),
    dates: datesWithYear(tournament.startDate, tournament.endDate),
    status: text,
    complete,
    resultsUrl: tournament.resultsUrl,
    infoUrl: tournament.infoUrl,
    cards: teams.map((t) => cardOf(m, t.id)),
    california: californiaGroups(m, site),
    latest: slotOf(latest),
    next: m.over ? null : slotOf(next),
    divisions: divisionRows(m),
    teams: teams.length,
    games: games.length,
    finals: finalsOf(games),
  };
}

/** The chrome every page of an event shares: the event's name, where and when, and how fresh its scores are. */
export interface EventChromeModel {
  stamp: string;
  /** A stamp of the results alone (festivalResultsStamp), which the freshness poll compares (freshness-poll.ts); the pages print it as `data-fest-stamp`. */
  resultsStamp: string;
  resultsUrl: string;
  complete: boolean;
  tabs: { id: string; href: string; label: string }[];
  /** The event, its place and its dates, for the head of a page under its own. */
  facts: string[];
}

export function buildChrome(m: EventModel): EventChromeModel {
  const { tournament, fetchedAt } = m.file;
  return {
    stamp: stampWords(fetchedAt),
    resultsStamp: festivalResultsStamp(m.file),
    resultsUrl: tournament.resultsUrl,
    complete: statusLine(m).complete,
    facts: [eventHeading(m), eventPlace(tournament), datesWithYear(tournament.startDate, tournament.endDate)],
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
