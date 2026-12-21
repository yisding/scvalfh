import { nitqSites, type FestivalKey } from '../../lib/festival/festival';
import { NITQ_SEASON, nitqSeasonSpan } from '../../lib/festival/nitq-season';
import { UPCOMING_EVENTS, type UpcomingEventId } from '../../lib/festival/upcoming-events';
import { plural } from '../../lib/format';
import { TOURNAMENTS_PATH, seriesPath, tournamentSeries, type TournamentEdition, type TournamentSeries } from '../../lib/tournaments/registry';
import { builtEditions, builtSeries } from '../../lib/tournaments/tournaments';
import { festivalModel } from '../festival/festival-model';
import { eventDates, eventPlace, statusLine } from '../festival/hub-view';

/**
 * The tournaments index (/tournaments) and a series' page (/tournaments/<series>), DESIGN §56.2: each edition with
 * pages, its dates, place and where it stands.
 *
 * Where an edition stands is read from its file's game statuses, as the hub's status line is (components/festival/
 * hub-view.ts statusLine), never from a clock: every page is prerendered, and a refresh's commit rebuilds them. An
 * edition with a game played and one not is under way; one whose every game is final has been played; one with no game
 * played, or no schedule yet, is coming. The NITQ season is under way from its first site's first game to its last
 * site's last; its sites are listed on its own page, not here.
 */

export type EditionPhase = 'underway' | 'played' | 'coming';

export interface EditionSummary {
  path: string;
  series: string;
  edition: string;
  /** 'National Hockey Festival'. */
  name: string;
  /** 'Nov 26–28, 2026'. */
  dates: string;
  /** 'Naples, Fla.'; for the NITQ season, its number of sites. */
  place: string;
  /** 'Final results', 'Day 2 of 3 · 40 of 120 games final', 'Schedule not posted yet', 'Weekend 2 of 6 · 3 of 14 sites played'. */
  status: string;
  phase: EditionPhase;
  /** The first day, for ordering. */
  startDate: string;
}

export interface TournamentsIndexView {
  /** Under way or just played, the latest first. */
  current: EditionSummary[];
  /** Coming, the soonest first. */
  coming: EditionSummary[];
  /** The club calendar and last season's results, where this build has them. */
  archivePath: string;
  calendarPath: string;
}

export interface SeriesView {
  series: TournamentSeries;
  /** Newest first. */
  editions: EditionSummary[];
  /** The season an NITQ site's series is part of. */
  parent: { name: string; href: string } | null;
}

/** 'Nov 26–28, 2026'; across a year, 'Dec 12, 2026–Jan 18, 2027'. */
export function datesWithYear(start: string, end: string): string {
  if (start.slice(0, 4) === end.slice(0, 4)) return `${eventDates(start, end)}, ${start.slice(0, 4)}`;
  return `${eventDates(start, start)}, ${start.slice(0, 4)}–${eventDates(end, end)}, ${end.slice(0, 4)}`;
}

function phaseOf(statuses: readonly string[]): EditionPhase {
  if (statuses.length > 0 && statuses.every((s) => s === 'final')) return 'played';
  return statuses.some((s) => s !== 'scheduled') ? 'underway' : 'coming';
}

function liveSummary(e: TournamentEdition, key: FestivalKey): EditionSummary {
  const m = festivalModel(key);
  const { tournament, games } = m.file;
  return {
    path: e.path,
    series: e.series,
    edition: e.edition,
    name: tournamentSeries(e.series)!.name,
    dates: datesWithYear(tournament.startDate, tournament.endDate),
    place: eventPlace(tournament),
    status: statusLine(m).text,
    phase: phaseOf(games.map((g) => g.status)),
    startDate: tournament.startDate,
  };
}

function seasonSummary(e: TournamentEdition): EditionSummary {
  const span = nitqSeasonSpan();
  const sites = nitqSites();
  const played = sites.filter((s) => s.file.games.length > 0 && s.file.games.every((g) => g.status === 'final')).length;
  const statuses = sites.flatMap((s) => s.file.games.map((g) => g.status));
  // The season is played only when every site of the host table is.
  const phase = played === NITQ_SEASON.sites.length ? 'played' : statuses.some((s) => s !== 'scheduled') ? 'underway' : 'coming';
  return {
    path: e.path,
    series: e.series,
    edition: e.edition,
    name: `${NITQ_SEASON.title}, ${NITQ_SEASON.season}`,
    dates: datesWithYear(span.startDate, span.endDate),
    place: plural(NITQ_SEASON.sites.length, 'site'),
    status: `${played} of ${plural(NITQ_SEASON.sites.length, 'site')} played`,
    phase,
    startDate: span.startDate,
  };
}

function announcedSummary(e: TournamentEdition): EditionSummary {
  const u = UPCOMING_EVENTS[e.upcomingId as UpcomingEventId];
  return {
    path: e.path,
    series: e.series,
    edition: e.edition,
    name: tournamentSeries(e.series)!.name,
    dates: datesWithYear(u.startDate, u.endDate),
    place: u.place,
    status: 'Schedule not posted yet',
    phase: 'coming',
    startDate: u.startDate,
  };
}

/** One edition's summary. */
export function editionSummary(e: TournamentEdition): EditionSummary {
  if (e.kind === 'season') return seasonSummary(e);
  if (e.state === 'announced') return announcedSummary(e);
  return liveSummary(e, e.festivalKey as FestivalKey);
}

/** /tournaments: every edition with pages but the NITQ's sites (its season page lists them). */
export function buildTournamentsIndex(): TournamentsIndexView {
  const all = builtEditions()
    .filter((e) => e.parentPath === null)
    .map(editionSummary);
  return {
    current: all.filter((s) => s.phase !== 'coming').sort((a, b) => b.startDate.localeCompare(a.startDate)),
    coming: all.filter((s) => s.phase === 'coming').sort((a, b) => a.startDate.localeCompare(b.startDate)),
    archivePath: '/club-results',
    calendarPath: '/club-calendar',
  };
}

/** /tournaments/<series>, or undefined for a series without pages. */
export function buildSeriesView(slug: string): SeriesView | undefined {
  const series = builtSeries().find((s) => s.slug === slug);
  if (!series) return undefined;
  const editions = builtEditions()
    .filter((e) => e.series === slug)
    .sort((a, b) => b.edition.localeCompare(a.edition))
    .map(editionSummary);
  const parentEdition = series.parent ? builtEditions().find((e) => e.series === series.parent) : undefined;
  return {
    series,
    editions,
    parent: parentEdition ? { name: tournamentSeries(parentEdition.series)!.name, href: parentEdition.path } : null,
  };
}

/** The way up from an edition's pages: the tournaments index, then its series. */
export function editionCrumbs(e: Pick<TournamentEdition, 'series'>): Array<{ label: string; href: string }> {
  return [
    { label: 'Tournaments', href: TOURNAMENTS_PATH },
    { label: tournamentSeries(e.series)!.name, href: seriesPath(e.series) },
  ];
}
