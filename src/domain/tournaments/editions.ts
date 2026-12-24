/**
 * The tournaments this site has pages for, and their one family of addresses (DESIGN §57): a tournament is a SERIES
 * (the National Hockey Festival, the Winter Escape Showcase, one NITQ site) held in EDITIONS (2026, 2027), and an
 * edition's pages are at /tournaments/<series>/<edition>.
 *
 * This is the one place that maps the keys the rest of the site uses to an address and back:
 *
 * - a live-family event's `FestivalKey` (src/domain/tournaments/event-keys.ts): 'festival', 'shootingstar',
 *   'winterescape', and each NITQ site's 'nitq/<site>';
 * - an upcoming event's id (src/domain/tournaments/upcoming-events.ts): 'sunshine';
 * - the NITQ season hub (src/domain/tournaments/nitq-season.ts);
 * - an archive edition's id (data/field-hockey/past-results and ranking-results: `<series>-<edition>`), whose
 *   series is the URL series except where `archiveSeries` says otherwise (the festival's files are
 *   'national-hockey-festival-2025'; its URL series is 'festival'): `archiveAddress`. The archive's own editions
 *   are src/store/tournaments/archive.ts' (DESIGN §58);
 * - a club-calendar entry (data/field-hockey/club-events.json `id`) the edition is.
 *
 * Each edition also carries the addresses it had before /tournaments (`legacyPath`, src/domain/tournaments/redirects.ts
 * makes them permanent redirects) and its series' short address while it is the series' current edition (`shortPath`: a
 * temporary redirect, so next year's edition can take the name).
 *
 * Pure, and imports only src/core and src/domain/tournaments/nitq-season.ts, like
 * src/domain/tournaments/live-events.ts, which takes its `base` from here: next.config.ts, the scripts, the gates and
 * the pages all read the same addresses. Which editions have pages in a build (an NITQ site has none until its schedule
 * is posted) is src/store/tournaments/tournaments.ts' question, which reads the files.
 */

import { dateWithYear } from '../../core/dates';
import { EN_DASH } from '../../core/words';
import { NITQ_SEASON, nitqSiteName } from './nitq-season';

/** The tournaments index. */
export const TOURNAMENTS_PATH = '/tournaments';

export interface TournamentSeries {
  /** Its URL segment: 'festival', 'winter-escape', 'nitq-brighton'. */
  slug: string;
  /** As its pages name it: 'National Hockey Festival'. */
  name: string;
  /** Who runs it. */
  organizer: string;
  /** Its id in the archive files, when that differs from `slug` ('national-hockey-festival'). */
  archiveSeries: string;
  /** The series an NITQ site belongs to the season of: the season hub's series ('nitq'). */
  parent: string | null;
}

/**
 * Where an edition stands: 'announced', before its schedule is posted (a pre-event page, DESIGN §38); 'live', the
 * festival family's pages from its file (DESIGN §35, §37), during the event and after it; 'archive', a finished
 * edition of data/field-hockey/past-results or ranking-results, its results as the source printed them (DESIGN §44,
 * §58). Archive editions are not listed here: they are the files', and src/store/tournaments/archive.ts makes them, at
 * the addresses `archiveAddress` below gives.
 */
export type EditionState = 'announced' | 'live' | 'archive';

/** What an edition's page is: one event's ('event'), or a season of events' hub ('season', the NITQ's). */
export type EditionKind = 'event' | 'season';

export interface TournamentEdition {
  series: string;
  /** Its URL segment: '2026', '2026-27', 'u14-2026'. */
  edition: string;
  /** /tournaments/<series>/<edition>. */
  path: string;
  kind: EditionKind;
  state: EditionState;
  /** A live-family edition's key in src/store/tournaments/live-event-files.ts: 'festival', 'nitq/brighton'. */
  festivalKey: string | null;
  /** An announced edition's id in src/domain/tournaments/upcoming-events.ts: 'sunshine'. */
  upcomingId: string | null;
  /** Its id as the archive files spell it: 'national-hockey-festival-2026', 'nitq-brighton-2027'. */
  archiveId: string;
  /** The club calendar's entry it is (data/field-hockey/club-events.json), when it has one. */
  calendarId: string | null;
  /**
   * The series' short address while this is its current edition ('/festival'): a temporary redirect here. At most one
   * edition of a series holds it.
   */
  shortPath: string | null;
  /** Its pages' base before /tournaments ('/festival', '/nitq/brighton'): permanent redirects here. */
  legacyPath: string | null;
  /** The season edition an NITQ site's edition is part of: '/tournaments/nitq/2026-27'. */
  parentPath: string | null;
}

/** The pages under a live-family edition's address; a division slug must never be one of them. */
export const EDITION_STATIC_SEGMENTS = ['schedule', 'clubs', 'teams'] as const;

/** Every NITQ site of the 2026-27 season is the 2027 edition of its own series (the archive's 'nitq-brighton-2027'). */
export const NITQ_SITE_EDITION = '2027';
/** The season hub's edition. */
export const NITQ_SEASON_EDITION = '2026-27';

/** The address of an edition. */
export const editionPath = (series: string, edition: string): string => `${TOURNAMENTS_PATH}/${series}/${edition}`;
/** The address of a series. */
export const seriesPath = (series: string): string => `${TOURNAMENTS_PATH}/${series}`;
/**
 * The year or years an edition is known by: '2026', of 'u14-2026' too; an indoor qualifier's season, '2025–26' for the one that sent its
 * teams to the 2026 tournament, most of whose sites play in December; 'Dec 19, 2026' for one known by its day.
 */
export function editionYears(series: string, edition: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(edition)) return dateWithYear(edition);
  const year = /\d{4}$/.exec(edition)?.[0];
  if (year === undefined) return edition.replace(/^(\d{4})-(\d{2})$/, `$1${EN_DASH}$2`);
  return /^nitq-/.test(series) ? `${Number(year) - 1}${EN_DASH}${year.slice(2)}` : year;
}

/**
 * An edition's title: its series' name and its years, 'National Club Championship 2026', 'NIT Qualifier, Brighton,
 * 2025–26'. The organizer's own title for it is on its page's About section.
 */
export const editionTitle = (seriesName: string, years: string): string => `${seriesName}${seriesName.includes(',') || !/^\d/.test(years) ? ',' : ''} ${years}`;

/** An edition's anchor on a club's page, from its address: '/tournaments/ncc/2026' is 'ncc-2026' (DESIGN §74.1). */
export const editionAnchor = (path: string): string => path.slice(TOURNAMENTS_PATH.length + 1).replace('/', '-');

const nitqSeasonPath = editionPath('nitq', NITQ_SEASON_EDITION);

export const TOURNAMENT_SERIES: readonly TournamentSeries[] = [
  { slug: 'festival', name: 'National Hockey Festival', organizer: 'USA Field Hockey', archiveSeries: 'national-hockey-festival', parent: null },
  { slug: 'shootingstar', name: 'Shooting Star Thanksgiving', organizer: 'Performance Sport Events', archiveSeries: 'shootingstar', parent: null },
  { slug: 'winter-escape', name: 'NFHCA Winter Escape Showcase', organizer: 'the NFHCA, with Performance Sport Events', archiveSeries: 'winter-escape', parent: null },
  { slug: 'sunshine-showcase', name: 'Sunshine Showcase', organizer: 'USA Field Hockey', archiveSeries: 'sunshine-showcase', parent: null },
  { slug: 'nitq', name: NITQ_SEASON.title, organizer: 'USA Field Hockey', archiveSeries: 'nitq', parent: null },
  ...NITQ_SEASON.sites.map(
    (s): TournamentSeries => ({
      slug: `nitq-${s.slug}`,
      name: nitqSiteName(s.city),
      organizer: 'USA Field Hockey',
      archiveSeries: `nitq-${s.slug}`,
      parent: 'nitq',
    }),
  ),
];

function edition(
  series: string,
  slug: string,
  rest: Pick<TournamentEdition, 'kind' | 'state'> & Partial<Omit<TournamentEdition, 'series' | 'edition' | 'path' | 'archiveId'>>,
): TournamentEdition {
  const s = TOURNAMENT_SERIES.find((x) => x.slug === series);
  if (!s) throw new Error(`tournaments: no series ${series}`);
  return {
    series,
    edition: slug,
    path: editionPath(series, slug),
    festivalKey: null,
    upcomingId: null,
    archiveId: `${s.archiveSeries}-${slug}`,
    calendarId: null,
    shortPath: null,
    legacyPath: null,
    parentPath: null,
    ...rest,
  };
}

/**
 * Every edition with pages of its own, in the order the site lists them: the events in date order, the NITQ season,
 * then its sites in the host table's order. Adding an event is one entry here (DESIGN §57.5).
 */
export const TOURNAMENT_EDITIONS: readonly TournamentEdition[] = [
  edition('festival', '2026', {
    kind: 'event',
    state: 'live',
    festivalKey: 'festival',
    calendarId: 'national-hockey-festival-2026',
    shortPath: '/festival',
    legacyPath: '/festival',
  }),
  edition('shootingstar', '2026', { kind: 'event', state: 'live', festivalKey: 'shootingstar', shortPath: '/shootingstar', legacyPath: '/shootingstar' }),
  edition('winter-escape', '2027', {
    kind: 'event',
    state: 'live',
    festivalKey: 'winterescape',
    calendarId: 'winter-escape-2027',
    shortPath: '/winterescape',
    legacyPath: '/winterescape',
  }),
  edition('sunshine-showcase', '2027', {
    kind: 'event',
    state: 'announced',
    upcomingId: 'sunshine',
    calendarId: 'sunshine-showcase-2027',
    shortPath: '/sunshine',
    legacyPath: '/sunshine',
  }),
  edition('nitq', NITQ_SEASON_EDITION, { kind: 'season', state: 'live', calendarId: 'nitq-2026-27', shortPath: '/nitq', legacyPath: '/nitq' }),
  ...NITQ_SEASON.sites.map((s) =>
    edition(`nitq-${s.slug}`, NITQ_SITE_EDITION, {
      kind: 'event',
      state: 'live',
      festivalKey: `nitq/${s.slug}`,
      legacyPath: `/nitq/${s.slug}`,
      parentPath: nitqSeasonPath,
    }),
  ),
];

/** The series of a slug, or undefined. */
export function tournamentSeries(slug: string): TournamentSeries | undefined {
  return TOURNAMENT_SERIES.find((s) => s.slug === slug);
}

/** The edition at /tournaments/<series>/<edition>, or undefined. */
export function editionByParams(series: string, edition: string): TournamentEdition | undefined {
  return TOURNAMENT_EDITIONS.find((e) => e.series === series && e.edition === edition);
}

/** A series' editions, newest first. */
export function seriesEditions(series: string): TournamentEdition[] {
  return TOURNAMENT_EDITIONS.filter((e) => e.series === series).sort((a, b) => b.edition.localeCompare(a.edition));
}

/** The edition a live-family key's pages are, or a thrown error: every key has one. */
export function editionOfFestivalKey(key: string): TournamentEdition {
  const found = TOURNAMENT_EDITIONS.find((e) => e.festivalKey === key);
  if (!found) throw new Error(`tournaments: no edition for festival key ${key}`);
  return found;
}

/** The edition an upcoming event's page is, or a thrown error. */
export function editionOfUpcoming(id: string): TournamentEdition {
  const found = TOURNAMENT_EDITIONS.find((e) => e.upcomingId === id);
  if (!found) throw new Error(`tournaments: no edition for upcoming event ${id}`);
  return found;
}

/** The NITQ season hub's edition. */
export function nitqSeasonEdition(): TournamentEdition {
  return TOURNAMENT_EDITIONS.find((e) => e.kind === 'season')!;
}

/** The edition a club-calendar entry is, when this site has pages for it. */
export function editionOfCalendarId(id: string): TournamentEdition | undefined {
  return TOURNAMENT_EDITIONS.find((e) => e.calendarId === id);
}

/** The edition an archive id names ('national-hockey-festival-2026'), when it is one here. */
export function editionOfArchiveId(id: string): TournamentEdition | undefined {
  return TOURNAMENT_EDITIONS.find((e) => e.archiveId === id);
}

/** The edition a short address ('/festival') stands for now, when it is one. */
export function editionOfShortPath(path: string): TournamentEdition | undefined {
  return TOURNAMENT_EDITIONS.find((e) => e.shortPath === path);
}

/** The URL series of an archive series ('national-hockey-festival' is 'festival'); any other is its own. */
export function seriesOfArchiveSeries(archiveSeries: string): string {
  return TOURNAMENT_SERIES.find((s) => s.archiveSeries === archiveSeries)?.slug ?? archiveSeries;
}

/**
 * Where an archive file's edition is (DESIGN §58.1): its series' URL segment, and the file's id without its
 * '<series>-' prefix ('rcc-region-3-u14-2026' is 'rcc-region-3' / 'u14-2026'; 'national-hockey-festival-2025' is
 * 'festival' / '2025'). Pure, for next.config.ts' redirects as well as the pages. Throws on an id that does not start
 * with its series.
 */
export function archiveAddress(file: { id: string; series: string }): { series: string; edition: string; path: string } {
  if (!file.id.startsWith(`${file.series}-`) || file.id.length <= file.series.length + 1) {
    throw new Error(`tournaments: archive edition ${file.id} does not start with its series ${file.series}`);
  }
  const series = seriesOfArchiveSeries(file.series);
  const edition = file.id.slice(file.series.length + 1);
  return { series, edition, path: editionPath(series, edition) };
}
