/**
 * The archive's side of the tournaments family (DESIGN §58): every finished edition of data/field-hockey/past-results
 * (`set: 'past'`, last season's results with club ties, DESIGN §44) and data/field-hockey/ranking-results (`set:
 * 'ranking'`, kept as inputs to the national club rating, DESIGN §50) is an edition at /tournaments/<series>/<edition>,
 * where src/domain/tournaments/editions.ts `archiveAddress` puts it. A series the registry does not list (the Cal Cup, a
 * Regional Club Championship's region) takes its name and organizer from its own editions, below.
 *
 * Where an archive file is the same edition as one of the registry's (this season's NITQ sites, which the rating also
 * captures: 'nitq-brighton-2027'), the registry's edition wins and the file has no page of its own.
 *
 * Server-only, and build-time only: it reads the files through src/store/tournaments/past-results.ts and
 * ranking-results.ts, which read them with node:fs on the first call and are [] on the Worker and in another sport's
 * build. Call it inside a render, `generateStaticParams`, `generateMetadata` or the sitemap. The builders that take the
 * files (`archiveEditionsOf`, `archiveSeriesOf`) are pure, for the gates and tests, which read the files from the
 * repository rather than the working directory.
 */

import { getPastEditions } from './past-results';
import { getRankingEditions } from './ranking-results';
import type { PastEdition } from '../../domain/tournaments/past-results-schema';
import { HAS_CLUB_RESULTS } from '../../catalog/sports/features';
import { TOURNAMENT_SERIES, archiveAddress, editionByParams, type TournamentEdition, type TournamentSeries } from '../../domain/tournaments/editions';

/** Which folder an archive edition is from: past-results ('past') or ranking-results ('ranking'). */
export type ArchiveSet = 'past' | 'ranking';

export interface ArchiveEdition extends TournamentEdition {
  state: 'archive';
  kind: 'event';
  set: ArchiveSet;
  /** As a series page and the index list it: '2026', '2026 (U-14)'. */
  label: string;
  file: PastEdition;
}

/** The old address of a past-results edition, before DESIGN §58 (next.config.ts redirects it). */
export const CLUB_RESULTS_LEGACY = '/club-results';

/**
 * '2026', or the year with the age groups the file's name gives in parentheses: '2026 (U-14)', '2026 (U-14 and
 * U-19)'. A region's championship was one tournament per age group in some years and one in others.
 */
export function archiveEditionLabel(file: Pick<PastEdition, 'id' | 'name' | 'start'>): string {
  const year = /(\d{4})$/.exec(file.id)?.[1] ?? file.start.slice(0, 4);
  const ages = /\(([^)]+)\)\s*$/.exec(file.name)?.[1];
  return ages ? `${year} (${ages})` : year;
}

/** Every archive edition, oldest first, at its address: a registry edition at the same address wins. Throws when two files share one. */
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
  'nit-richmond': 'National Indoor Tournament, Richmond',
  'nit-u14': 'U-14 National Indoor Tournament',
  'nit-u16': 'U-16 National Indoor Tournament',
  nif: 'National Indoor Festival, Virginia Beach',
};

/** An edition's name without its year or its age groups: '2026 Cal Cup' is 'Cal Cup', 'USA Gold Cup 2026' 'USA Gold Cup'. */
export function seriesNameOf(name: string): string {
  return name
    .replace(/^\d{4}\s+/, '')
    .replace(/,?\s+\d{4}$/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

/**
 * The series an archive-only edition list makes, in name order: each series the registry does not list, its name the
 * hand table's, else an NITQ site's in the registry's style ('Indoor Qualifier: Lock Haven'), else its newest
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
      const name = SERIES_NAMES[slug] ?? (nitqCity ? `Indoor Qualifier: ${nitqCity}` : seriesNameOf(newest.file.name));
      return { slug, name, organizer: newest.file.organizer, archiveSeries: newest.file.series, parent: slug.startsWith('nitq-') ? 'nitq' : null };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

let cached: ArchiveEdition[] | null = null;

/** Every archive edition of this build, oldest first: field hockey's alone, [] on the Worker (the files are not there). */
export function archiveEditions(): ArchiveEdition[] {
  if (!HAS_CLUB_RESULTS) return [];
  const past = getPastEditions();
  const ranking = getRankingEditions();
  if (past.length === 0 && ranking.length === 0) return [];
  cached ??= archiveEditionsOf(past, ranking);
  return cached;
}

/** The archive edition at these route params, or undefined. */
export function archiveEditionAt(series: string, edition: string): ArchiveEdition | undefined {
  return archiveEditions().find((e) => e.series === series && e.edition === edition);
}

/** The archive edition of a file id ('cal-cup-2026'), or undefined (none, or the registry's edition won). */
export function archiveEditionOfId(id: string): ArchiveEdition | undefined {
  return archiveEditions().find((e) => e.archiveId === id);
}

/** Whether an edition is one of the archive's. */
export function isArchiveEdition(e: TournamentEdition): e is ArchiveEdition {
  return e.state === 'archive';
}

/** The params of every archive edition's division pages. */
export function archiveDivisionParams(editions: readonly ArchiveEdition[] = archiveEditions()): Array<{ series: string; edition: string; division: string }> {
  return editions.flatMap((e) => e.file.divisions.map((d) => ({ series: e.series, edition: e.edition, division: d.slug })));
}
