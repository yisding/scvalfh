/**
 * The archive's editions, from their files: which address each finished event has, what its series is called, and who
 * runs it (DESIGN §58). A series the registry does not list (the Cal Cup, a Regional Club Championship's region) takes
 * its name and organizer from its own editions. Where a file is the same edition as one of the registry's (this
 * season's NITQ sites, which the rating also captures: 'nitq-brighton-2027'), the registry's edition wins and the file
 * has no page of its own.
 *
 * src/store/tournaments/archive.ts reads the files.
 */

import type { TournamentEdition, TournamentSeries } from './editions';
import { TOURNAMENT_SERIES, archiveAddress, editionByParams, editionYears } from './editions';
import { nitqSiteName } from './nitq-season';
import type { PastDivision, PastEdition } from './past-results-schema';

/** Which folder an archive edition is from: past-results ('past') or ranking-results ('ranking'). */
export type ArchiveSet = 'past' | 'ranking';

export interface ArchiveEdition extends TournamentEdition {
  state: 'archive';
  kind: 'event';
  set: ArchiveSet;
  /** As a series page and the index list it: '2026', '2026 (U14)', '2025–26'. */
  label: string;
  file: PastEdition;
}

/** The old address of a past-results edition, before DESIGN §58 (next.config.ts redirects it). */
export const CLUB_RESULTS_LEGACY = '/club-results';

/**
 * '2026', or the year with the age groups the file's name gives in parentheses: '2026 (U14)', '2026 (U14 and
 * U19)'. A region's championship was one tournament per age group in some years and one in others.
 */
export function archiveEditionLabel(file: Pick<PastEdition, 'id' | 'series' | 'name' | 'start'>): string {
  const at = archiveAddress(file);
  const year = /(\d{4})$/.exec(file.id)?.[1] ?? file.start.slice(0, 4);
  const ages = /\(([^)]+)\)\s*$/.exec(file.name)?.[1]?.replaceAll('U-', 'U');
  return ages ? `${year} (${ages})` : editionYears(at.series, /^\d{4}-\d{2}-\d{2}$/.test(at.edition) ? at.edition : year);
}

/**
 * Every archive edition, oldest first, at its address: a registry edition at the same address wins. Throws when two
 * files share one.
 */
export function archiveEditionsOf(past: readonly PastEdition[], ranking: readonly PastEdition[]): ArchiveEdition[] {
  const out: ArchiveEdition[] = [];
  const taken = new Map<string, string>();
  const files = [...past.map((file) => ({ file, set: 'past' as const })), ...ranking.map((file) => ({ file, set: 'ranking' as const }))];
  for (const { file, set } of files) {
    const at = archiveAddress(file);
    if (editionByParams(at.series, at.edition)) continue;
    const other = taken.get(at.path);
    if (other) throw new Error(`tournaments: ${other} and ${file.id} are both ${at.path}`);
    taken.set(at.path, file.id);
    out.push({
      series: at.series,
      edition: at.edition,
      path: at.path,
      kind: 'event',
      state: 'archive',
      festivalKey: null,
      upcomingId: null,
      archiveId: file.id,
      calendarId: file.calendarId,
      shortPath: null,
      legacyPath: set === 'past' ? `${CLUB_RESULTS_LEGACY}/${file.id}` : null,
      parentPath: null,
      set,
      label: archiveEditionLabel(file),
      file,
    });
  }
  return out.sort((a, b) => a.file.start.localeCompare(b.file.start) || a.archiveId.localeCompare(b.archiveId));
}

/**
 * The names of archive-only series where an edition's own name, without its year, reads badly: a name that changed
 * from year to year, or one that names the edition's divisions rather than the event.
 */
const SERIES_NAMES: Readonly<Record<string, string>> = {
  // Each playing day is a tournament of its own, named for its date.
  'premier-sticks-winter-series': 'Premier Sticks Indoor Winter Series',
  'premier-sticks-campus-series': 'Premier Sticks Indoor Campus Series',
  'nook-winter-series': 'Nook Sports Winter Field Hockey Series',
  // Five a winter, numbered.
  'htc-winter-hardcourt': 'HTC Winter Hardcourt Tournaments',
  'nit-richmond': 'National Indoor Tournament, Richmond',
  'nit-u14': 'National Indoor Tournament, U14',
  'nit-u16': 'National Indoor Tournament, U16',
  nif: 'National Indoor Festival, Virginia Beach',
};

/**
 * An edition's name without its year or its age groups: '2026 Cal Cup' is 'Cal Cup', 'USA Gold Cup 2026' 'USA Gold
 * Cup'.
 */
export function seriesNameOf(name: string): string {
  return name
    .replace(/^\d{4}\s+/, '')
    .replace(/,?\s+\d{4}$/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

/**
 * The series an archive-only edition list makes, in name order: each series the registry does not list, its name the
 * hand table's, else an NITQ site's in the registry's style ('NIT Qualifier, Lock Haven'), else its newest
 * edition's name without its year; its organizer its newest edition's. An NITQ site's series is under the season's.
 */
export function archiveSeriesOf(editions: readonly ArchiveEdition[]): TournamentSeries[] {
  const bySeries = new Map<string, ArchiveEdition[]>();
  for (const e of editions) {
    if (TOURNAMENT_SERIES.some((s) => s.slug === e.series)) continue;
    bySeries.set(e.series, [...(bySeries.get(e.series) ?? []), e]);
  }
  return [...bySeries.entries()]
    .map(([slug, list]): TournamentSeries => {
      const newest = [...list].sort((a, b) => b.file.start.localeCompare(a.file.start))[0];
      const nitqCity = slug.startsWith('nitq-') ? /Qualifier, ([^,]+),/.exec(newest.file.name)?.[1] : undefined;
      const name = SERIES_NAMES[slug] ?? (nitqCity ? nitqSiteName(nitqCity) : seriesNameOf(newest.file.name));
      return { slug, name, organizer: newest.file.organizer, archiveSeries: newest.file.series, parent: slug.startsWith('nitq-') ? 'nitq' : null };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether an edition is one of the archive's. */
export function isArchiveEdition(e: TournamentEdition): e is ArchiveEdition {
  return e.state === 'archive';
}

/** A site of USA Field Hockey's National Indoor Tournament Qualifiers. */
export const isQualifier = (e: Pick<PastEdition, 'series'>): boolean => /^nitq(-|$)/.test(e.series);

/** The events that name each pool's winner and no champion over them (DESIGN §35.5, §37; the indoor festivals' notes). */
const POOL_WINNER_SERIES: ReadonlySet<string> = new Set(['national-hockey-festival', 'shootingstar', 'nif', 'nif-ocean-city']);

/** Whether a pool's winner is a thing the event itself recognizes. */
export const crownsPoolWinners = (e: Pick<PastEdition, 'series'>): boolean => POOL_WINNER_SERIES.has(e.series);

/**
 * Whether an archived edition played for a title. The events that name pool winners do not, nor the Winter Escape, which
 * names nobody (§54), nor a qualifier: a team there has at most one game after its pool, against the team at its place in
 * another pool, so no game is a final and no bracket is drawn, whatever shape four of them happen to make (DESIGN §74.2).
 */
export function playsForTitle(e: Pick<PastEdition, 'series'>): boolean {
  return !crownsPoolWinners(e) && !isQualifier(e) && e.series !== 'winter-escape';
}

/** Whether a division's source gives two teams 1st place, which its note says (Junior Premier Hockey's, jph-results.ts). */
export const sharesFirst = (d: Pick<PastDivision, 'note'>): boolean => /shares places: [^;.]+ 1st[;.]/.test(d.note ?? '');

/**
 * An archived edition's address: /tournaments/<series>/<edition>, where src/domain/tournaments/editions.ts puts its
 * file.
 */
export function archiveEditionPath(e: Pick<PastEdition, 'id' | 'series'>): string {
  return archiveAddress(e).path;
}

/**
 * An archived division's address; a team's row on it is `#t-<team key>`. An edition's only division is on the edition's
 * own page (DESIGN §74.2).
 */
export function archiveDivisionPath(e: Pick<PastEdition, 'id' | 'series' | 'divisions'>, d: Pick<PastDivision, 'slug'>): string {
  return e.divisions.length === 1 ? archiveEditionPath(e) : `${archiveEditionPath(e)}/${d.slug}`;
}
