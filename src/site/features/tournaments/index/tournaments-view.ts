import { HAS_CLUB_RESULTS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import type { TournamentEdition, TournamentSeries } from '../../../../domain/tournaments/editions';
import { seriesPath } from '../../../../domain/tournaments/editions';
import { NITQ_SEASON, nitqSeasonSpan } from '../../../../domain/tournaments/nitq-season';
import { UPCOMING_EVENTS } from '../../../../domain/tournaments/upcoming-events';
import type { UpcomingEventId } from '../../../../domain/tournaments/upcoming-events';
import type { ArchiveEdition } from '../../../../domain/tournaments/archive-editions';
import { isArchiveEdition } from '../../../../domain/tournaments/archive-editions';
import { archiveEditions } from '../../../../store/tournaments/archive';
import type { FestivalKey } from '../../../../domain/tournaments/event-keys';
import { nitqSites } from '../../../../store/tournaments/live-event-files';
import { getPastEditions, getPastMissing } from '../../../../store/tournaments/past-results';
import { builtEditions, builtSeriesOf, registryEditions, seriesName } from '../../../../store/tournaments/tournaments';
import type { HubView } from '../archive/past-results-view';
import { buildHubView, editionCard, playedGames, underWay } from '../archive/past-results-view';
import { eventDates, eventPlace, statusLine } from '../event/event-hub-view';
import { festivalModel } from '../event/event-model';

/**
 * The tournaments index (/tournaments) and a series' page (/tournaments/<series>), DESIGN §57.2, §58: each edition with
 * pages, its dates, place and where it stands; on the index, last season's results (DESIGN §44: what /club-results
 * showed) and the other archived editions, by series.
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
  /** As a series page lists it: '2026', '2026-27', '2026 (U-14)'. */
  label: string;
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
  /** An archived edition's champions, one per division whose source names one; [] for any other. */
  champions: Array<{ division: string; team: string }>;
}

/** A series of archived editions on the index's compact list: its name, its page and each edition's label. */
export interface ArchiveSeriesGroup {
  series: string;
  name: string;
  href: string;
  editions: Array<{ path: string; label: string }>;
}

export interface TournamentsIndexView {
  /** Under way or just played, the latest first. */
  current: EditionSummary[];
  /** Coming, the soonest first. */
  coming: EditionSummary[];
  /** Last season's results (data/field-hockey/past-results, DESIGN §44), when this build has them. */
  lastSeason: HubView | null;
  /** The ranking-results editions (DESIGN §50, §58), by series in name order, each series' newest first. */
  more: ArchiveSeriesGroup[];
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
    label: e.edition,
    name: seriesName(e.series),
    dates: datesWithYear(tournament.startDate, tournament.endDate),
    place: eventPlace(tournament),
    status: statusLine(m).text,
    phase: phaseOf(games.map((g) => g.status)),
    startDate: tournament.startDate,
    champions: [],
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
    label: e.edition,
    name: `${NITQ_SEASON.title}, ${NITQ_SEASON.season}`,
    dates: datesWithYear(span.startDate, span.endDate),
    place: plural(NITQ_SEASON.sites.length, 'site'),
    status: `${played} of ${plural(NITQ_SEASON.sites.length, 'site')} played`,
    phase,
    startDate: span.startDate,
    champions: [],
  };
}

function announcedSummary(e: TournamentEdition): EditionSummary {
  const u = UPCOMING_EVENTS[e.upcomingId as UpcomingEventId];
  return {
    path: e.path,
    series: e.series,
    edition: e.edition,
    label: e.edition,
    name: seriesName(e.series),
    dates: datesWithYear(u.startDate, u.endDate),
    place: u.place,
    status: 'Schedule not posted yet',
    phase: 'coming',
    startDate: u.startDate,
    champions: [],
  };
}

function archiveSummary(e: ArchiveEdition): EditionSummary {
  const card = editionCard(e.file);
  return {
    path: e.path,
    series: e.series,
    edition: e.edition,
    label: e.label,
    name: e.file.name,
    dates: datesWithYear(e.file.start, e.file.end ?? e.file.start),
    place: e.file.place ?? '',
    status: underWay(e.file) ? `Under way · ${playedGames(e.file)} of ${plural(e.file.divisions.reduce((n, d) => n + d.games.length, 0), 'game')} played` : card.counts,
    phase: underWay(e.file) ? 'underway' : 'played',
    startDate: e.file.start,
    champions: card.champions,
  };
}

/** One edition's summary. */
export function editionSummary(e: TournamentEdition): EditionSummary {
  if (isArchiveEdition(e)) return archiveSummary(e);
  if (e.kind === 'season') return seasonSummary(e);
  if (e.state === 'announced') return announcedSummary(e);
  return liveSummary(e, e.festivalKey as FestivalKey);
}

/**
 * /tournaments: every registry edition with pages but the NITQ's sites (its season page lists them), then last
 * season's results and the other archived editions by series.
 */
export function buildTournamentsIndex(): TournamentsIndexView {
  const all = registryEditions()
    .filter((e) => e.parentPath === null)
    .map(editionSummary);
  const ranking = archiveEditions().filter((e) => e.set === 'ranking');
  const groups = new Map<string, ArchiveEdition[]>();
  for (const e of ranking) groups.set(e.series, [...(groups.get(e.series) ?? []), e]);
  return {
    current: all.filter((s) => s.phase !== 'coming').sort((a, b) => b.startDate.localeCompare(a.startDate)),
    coming: all.filter((s) => s.phase === 'coming').sort((a, b) => a.startDate.localeCompare(b.startDate)),
    lastSeason: HAS_CLUB_RESULTS && getPastEditions().length > 0 ? buildHubView(getPastEditions(), getPastMissing().events) : null,
    more: [...groups.entries()]
      .map(([series, list]) => ({
        series,
        name: seriesName(series),
        href: seriesPath(series),
        editions: [...list].sort((a, b) => b.file.start.localeCompare(a.file.start)).map((e) => ({ path: e.path, label: e.label })),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    calendarPath: '/club-calendar',
  };
}

/** /tournaments/<series>, or undefined for a series without pages: every edition, the archive's too, newest first. */
export function buildSeriesView(slug: string): SeriesView | undefined {
  const series = builtSeriesOf(slug);
  if (!series) return undefined;
  const editions = builtEditions()
    .filter((e) => e.series === slug)
    .map(editionSummary)
    .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.label.localeCompare(a.label));
  const parentEdition = series.parent ? registryEditions().find((e) => e.series === series.parent) : undefined;
  return {
    series,
    editions,
    parent: parentEdition ? { name: seriesName(parentEdition.series), href: parentEdition.path } : null,
  };
}

/** The other editions of an edition's series, newest first. */
export function otherEditions(e: Pick<TournamentEdition, 'series' | 'path'>): EditionSummary[] {
  return (buildSeriesView(e.series)?.editions ?? []).filter((x) => x.path !== e.path);
}
