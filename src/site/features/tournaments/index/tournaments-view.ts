import { compareNames } from '../../../../core/name-order';
import { dateWithYear, monthDay } from '../../../../core/dates';
import { listWords, plural } from '../../../../core/words';
import type { TournamentEdition, TournamentSeries } from '../../../../domain/tournaments/editions';
import { TOURNAMENT_SERIES, editionYears, seriesPath } from '../../../../domain/tournaments/editions';
import { NITQ_SEASON, nitqSeasonSpan } from '../../../../domain/tournaments/nitq-season';
import { UPCOMING_EVENTS } from '../../../../domain/tournaments/upcoming-events';
import type { UpcomingEventId } from '../../../../domain/tournaments/upcoming-events';
import type { ArchiveEdition } from '../../../../domain/tournaments/archive-editions';
import { isArchiveEdition } from '../../../../domain/tournaments/archive-editions';
import type { FestivalKey } from '../../../../domain/tournaments/event-keys';
import type { PastEdition, PastMissingEvent } from '../../../../domain/tournaments/past-results-schema';
import { getClubEvents, getClubEventsFile } from '../../../../store/clubs/club-events';
import { archivedTeamClubPage } from '../../../../store/tournaments/club-pages';
import { tournamentDataDay } from '../../../../store/tournaments/data-day';
import { nitqSites, type NitqSiteData } from '../../../../store/tournaments/live-event-files';
import { getPastMissing } from '../../../../store/tournaments/past-results';
import { builtEditions, builtSeries, builtSeriesOf, registryEditions, seriesName } from '../../../../store/tournaments/tournaments';
import { datesWithYear } from '../../../words/date-spans';
import { eventPlace } from '../../../words/event-place';
import { divisionWords } from '../archive/division-words';
import { playedGames } from '../archive/edition-view';
import { teamCount } from '../archive/team-results';
import { underWay } from '../archive/under-way';
import { calendarTournaments } from '../clubs/club-next';
import { statusLine } from '../event/event-hub-view';
import { eventModel } from '../event/model/build-model';

/**
 * The tournaments index (/tournaments) and a series' page (/tournaments/<series>), DESIGN §57.2, §58, §74.6: what is on,
 * what is coming, and every tournament with results here as one line, its years the links.
 *
 * Where an edition stands is read from its file's game statuses, as the hub's status line is (../event/
 * event-hub-view.ts statusLine), never from a clock: every page is prerendered, and a refresh's commit rebuilds them.
 * An edition with a game played and one not is under way; one whose every game is final has been played; one with no
 * game played, or no schedule yet, is coming. The NITQ season is under way from its first site's first game to its last
 * site's last; its sites are listed on its own page, not here.
 */

export type EditionPhase = 'underway' | 'played' | 'coming';

export interface EditionSummary {
  path: string;
  /** As a series page lists it: '2026', '2026–27', '2026 (U-14)'. */
  label: string;
  /** 'National Hockey Festival'. */
  name: string;
  /** 'Nov 26–28, 2026'. */
  dates: string;
  /** 'Naples, Fla.'; for the NITQ season, its number of sites. */
  place: string;
  /**
   * 'Final results', 'Day 2 of 3 · 40 of 120 games final', 'Schedule not posted yet', 'Weekend 2 of 6 · 3 of 14 sites
   * played'.
   */
  status: string;
  phase: EditionPhase;
  /** The first day, for ordering. */
  startDate: string;
  /** An archived edition's champions, one per division whose source names one; [] for any other. */
  champions: Array<{ division: string; team: string }>;
}

/** An event still to come: its page here, or its entry on the club calendar. */
export interface ComingRow {
  key: string;
  name: string;
  href: string;
  when: string;
  place: string | null;
  /** 'Starts Fri Jan 15, 8:00 AM ET', 'Schedule not posted yet', 'Dates tentative'. */
  note: string | null;
}

/** A tournament with results here, as one line. */
export interface SeriesRow {
  series: string;
  name: string;
  /** The series' page; null for a row of several. */
  href: string | null;
  /** Newest first. */
  editions: SeriesLink[];
  /** The newest edition's champions, when three divisions or fewer name one: '2026: WC Eagles won U14, U16 and U19'. */
  won: string | null;
}

export interface SeriesLink {
  /** The edition's file id, an anchor old links to the archive's hub use ('cal-cup-2026'). */
  id: string | null;
  href: string;
  label: string;
}

export interface SeriesGroup {
  id: string;
  heading: string;
  rows: SeriesRow[];
}

export interface TournamentsIndexView {
  /** Under way or just played, the latest first. */
  current: EditionSummary[];
  /** Coming, the soonest first. */
  coming: ComingRow[];
  /** The day the calendar's dates were read. */
  datesRead: string;
  /** Every other series with results here: California's, the national events, then clubs' own and the leagues. */
  groups: SeriesGroup[];
  missing: { checkedOn: string; events: PastMissingEvent[] };
}

export interface SeriesView {
  series: TournamentSeries;
  /** Newest first. */
  editions: EditionSummary[];
  /** The NITQ's: its sites' past seasons, by site. */
  sites: SeriesRow[];
  /** The season an NITQ site's series is part of. */
  parent: { name: string; href: string } | null;
}

function phaseOf(statuses: readonly string[]): EditionPhase {
  if (statuses.length > 0 && statuses.every((s) => s === 'final')) return 'played';
  return statuses.some((s) => s !== 'scheduled') ? 'underway' : 'coming';
}

function liveSummary(e: TournamentEdition, key: FestivalKey): EditionSummary {
  const m = eventModel(key);
  const { tournament, games } = m.file;
  return {
    path: e.path,
    label: editionYears(e.series, e.edition),
    name: seriesName(e.series),
    dates: datesWithYear(tournament.startDate, tournament.endDate),
    place: eventPlace(tournament),
    status: statusLine(m).text,
    phase: phaseOf(games.map((g) => g.status)),
    startDate: tournament.startDate,
    champions: [],
  };
}

/**
 * The NITQ season's line. Its next sites are the earliest that no game has begun at and whose first day is not before
 * `day`: a site whose schedule is never posted has no game to begin, and is not next once its dates pass.
 */
export function seasonSummary(e: TournamentEdition, sites: readonly NitqSiteData[] = nitqSites(), day: string = tournamentDataDay()): EditionSummary {
  const span = nitqSeasonSpan();
  const played = sites.filter((s) => s.file.games.length > 0 && s.file.games.every((g) => g.status === 'final')).length;
  const begun = new Set(sites.filter((s) => s.file.games.some((g) => g.status !== 'scheduled')).map((s) => s.site.slug as string));
  const ahead = NITQ_SEASON.sites.filter((s) => !begun.has(s.slug) && s.startDate >= day).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const next = ahead.filter((s) => s.startDate === ahead[0]!.startDate);
  const statuses = sites.flatMap((s) => s.file.games.map((g) => g.status));
  // The season is played only when every site of the host table is.
  const phase = played === NITQ_SEASON.sites.length ? 'played' : statuses.some((s) => s !== 'scheduled') ? 'underway' : 'coming';
  return {
    path: e.path,
    label: editionYears(e.series, e.edition),
    name: `${NITQ_SEASON.title}, ${NITQ_SEASON.season}`,
    dates: datesWithYear(span.startDate, span.endDate),
    place: plural(NITQ_SEASON.sites.length, 'site'),
    status: [`${played} of ${plural(NITQ_SEASON.sites.length, 'site')} played`, next.length > 0 ? `Next: ${listWords(next.map((s) => s.city))}, ${monthDay(next[0]!.startDate)}` : null].filter(Boolean).join(' · '),
    phase,
    startDate: span.startDate,
    champions: [],
  };
}

function announcedSummary(e: TournamentEdition): EditionSummary {
  const u = UPCOMING_EVENTS[e.upcomingId as UpcomingEventId];
  return {
    path: e.path,
    label: editionYears(e.series, e.edition),
    name: seriesName(e.series),
    dates: datesWithYear(u.startDate, u.endDate),
    place: u.place,
    status: 'Schedule not posted yet',
    phase: 'coming',
    startDate: u.startDate,
    champions: [],
  };
}

function counts(e: PastEdition): string {
  const teams = e.divisions.reduce((n, d) => n + teamCount(d), 0);
  const games = e.divisions.reduce((n, d) => n + d.games.length, 0);
  return [plural(e.divisions.length, 'division'), teams > 0 ? plural(teams, 'team') : null, games > 0 ? plural(games, 'game') : null].filter(Boolean).join(' · ');
}

function champions(e: PastEdition): Array<{ division: string; team: string; key: string; slug: string }> {
  return e.divisions.flatMap((d) => {
    const champion = d.teams.find((t) => t.key === d.placements.find((p) => p.place === 1)?.team);
    return champion ? [{ division: divisionWords(d.name), team: champion.name, key: champion.key, slug: d.slug }] : [];
  });
}

function archiveSummary(e: ArchiveEdition): EditionSummary {
  return {
    path: e.path,
    label: e.label,
    name: seriesName(e.series),
    dates: datesWithYear(e.file.start, e.file.end ?? e.file.start),
    place: e.file.place ?? '',
    status: underWay(e.file) ? `Under way · ${playedGames(e.file)} of ${plural(e.file.divisions.reduce((n, d) => n + d.games.length, 0), 'game')} played` : counts(e.file),
    phase: underWay(e.file) ? 'underway' : 'played',
    startDate: e.file.start,
    champions: champions(e.file).map(({ division, team }) => ({ division, team })),
  };
}

/** One edition's summary. */
export function editionSummary(e: TournamentEdition): EditionSummary {
  if (isArchiveEdition(e)) return archiveSummary(e);
  if (e.kind === 'season') return seasonSummary(e);
  if (e.state === 'announced') return announcedSummary(e);
  return liveSummary(e, e.festivalKey as FestivalKey);
}

/** 'WC Eagles won U14, U16 and U19', by club: 'Fusion won U14 and WC Eagles won U16'. */
function wonWords(e: ArchiveEdition): string | null {
  const won = new Map<string, string[]>();
  const all = champions(e.file);
  if (all.length === 0 || all.length > 3) return null;
  for (const c of all) {
    const name = archivedTeamClubPage(e.file, c.slug, c.key)?.name ?? c.team;
    won.set(name, [...(won.get(name) ?? []), c.division.replace(/ Girls$/, '')]);
  }
  // A tournament of one division: its age says nothing the name does not.
  if (e.file.divisions.length === 1) return `${all[0]!.team} won`;
  return listWords([...won].map(([name, ages]) => `${name} won ${listWords(ages)}`));
}

function seriesRow(series: string, editions: readonly TournamentEdition[]): SeriesRow {
  const list = [...editions].sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || b.edition.localeCompare(a.edition));
  const newest = list.find((e): e is ArchiveEdition => isArchiveEdition(e) && !underWay(e.file) && champions(e.file).length > 0);
  const won = newest ? wonWords(newest) : null;
  return {
    series,
    name: seriesName(series),
    href: seriesPath(series),
    editions: list.map((e) => ({
      id: isArchiveEdition(e) && e.legacyPath !== null ? e.archiveId : null,
      href: e.path,
      label: isArchiveEdition(e) ? `${e.label}${underWay(e.file) ? ', under way' : ''}` : editionYears(e.series, e.edition),
    })),
    won: won ? `${newest!.label}: ${won}` : null,
  };
}

const dayOf = (e: TournamentEdition): string => (isArchiveEdition(e) ? e.file.start : editionSummary(e).startDate);

const REGIONALS = /^rcc-region-/;
/** Region 11 is California's, in a row of its own. */
const isRegional = (series: string) => REGIONALS.test(series) && series !== 'rcc-region-11';

/** The other regions' championships as one row, a link per region: they are nine series of the same thing. */
function regionalRow(series: readonly TournamentSeries[]): SeriesRow {
  const region = (slug: string) => slug.replace(REGIONALS, '').toUpperCase();
  const order = (slug: string) => Number.parseInt(region(slug), 10);
  return {
    series: 'rcc',
    name: 'Regional Club Championships',
    href: null,
    editions: [...series].sort((a, b) => order(a.slug) - order(b.slug) || a.slug.localeCompare(b.slug)).map((s) => ({ id: null, href: seriesPath(s.slug), label: `Region ${region(s.slug)}` })),
    won: null,
  };
}

/** The series with results, by where a reader looks for them, in name order. */
function resultGroups(): SeriesGroup[] {
  const editions = builtEditions().filter((e) => isArchiveEdition(e) || e.kind === 'season' || editionSummary(e).phase !== 'coming');
  const of = (slug: string) => editions.filter((e) => e.series === slug);
  const series = builtSeries().filter((s) => s.parent === null && of(s.slug).length > 0);
  const local = (s: TournamentSeries) => of(s.slug).some((e) => isArchiveEdition(e) && e.file.region !== 'national');
  const national = (s: TournamentSeries) => s.organizer === 'USA Field Hockey' || TOURNAMENT_SERIES.some((x) => x.slug === s.slug);
  const rows = (list: readonly TournamentSeries[]) => list.map((s) => seriesRow(s.slug, of(s.slug)));
  const groups: SeriesGroup[] = [
    { id: 'california', heading: 'California', rows: rows(series.filter(local)) },
    { id: 'national', heading: 'National', rows: [...rows(series.filter((s) => !local(s) && national(s) && !isRegional(s.slug))), regionalRow(series.filter((s) => isRegional(s.slug)))] },
    { id: 'clubs-and-leagues', heading: 'Clubs’ tournaments and leagues', rows: rows(series.filter((s) => !local(s) && !national(s))) },
  ];
  return groups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => r.editions.length > 0).sort((a, b) => compareNames(a.name, b.name)) }))
    .filter((g) => g.rows.length > 0);
}

/** /tournaments: the NITQ's sites are on its season's page, and nowhere here. */
export function buildTournamentsIndex(): TournamentsIndexView {
  const all = registryEditions()
    .filter((e) => e.parentPath === null)
    .map((e) => ({ e, summary: editionSummary(e) }));
  const ahead = all.filter(({ summary }) => summary.phase === 'coming');
  const here = new Set(ahead.flatMap(({ e }) => e.calendarId ?? []));
  const coming = [
    ...ahead.map(({ summary: s }) => ({ start: s.startDate, row: { key: s.path, name: s.name, href: s.path, when: s.dates, place: s.place, note: s.status } })),
    ...calendarTournaments(getClubEvents(), tournamentDataDay())
      .filter((e) => !here.has(e.key))
      .map((e) => ({ start: e.start, row: { key: e.key, name: e.name, href: e.href, when: e.when, place: e.place, note: e.notes.join(' ') || null } })),
  ];
  return {
    current: all
      .map(({ summary }) => summary)
      .filter((s) => s.phase !== 'coming')
      .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    coming: coming.sort((a, b) => a.start.localeCompare(b.start) || a.row.name.localeCompare(b.row.name)).map(({ row }) => row),
    datesRead: dateWithYear(getClubEventsFile().capturedAt),
    groups: resultGroups(),
    missing: { checkedOn: dateWithYear(getPastMissing().checkedOn), events: getPastMissing().events },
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
    sites: builtSeries()
      .filter((x) => x.parent === slug)
      .map((x) => seriesRow(x.slug, builtEditions().filter((e) => e.series === x.slug && isArchiveEdition(e))))
      .filter((x) => x.editions.length > 0)
      .sort((a, b) => compareNames(a.name, b.name)),
    parent: parentEdition ? { name: seriesName(parentEdition.series), href: seriesPath(parentEdition.series) } : null,
  };
}

/** The other editions of an edition's series, newest first. */
export function otherEditions(e: Pick<TournamentEdition, 'series' | 'path'>): EditionSummary[] {
  return (buildSeriesView(e.series)?.editions ?? []).filter((x) => x.path !== e.path);
}
