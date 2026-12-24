/**
 * This build's archive of finished tournaments (DESIGN §58): every edition of data/field-hockey/past-results (`set: 'past'`,
 * last season's results with club ties, DESIGN §44) and data/field-hockey/ranking-results (`set: 'ranking'`, kept as inputs
 * to the national club rating, DESIGN §50), each at /tournaments/<series>/<edition>
 * (src/domain/tournaments/archive-editions.ts says how an edition is addressed and named).
 *
 * Server-only, and build-time only: src/store/tournaments/past-results.ts and ranking-results.ts read the files on the first
 * call and are [] on the Worker and in another sport's build. Call it inside a render, `generateStaticParams`,
 * `generateMetadata` or the sitemap. The gates and tests read the files from the repository and pass them to
 * `archiveEditionsOf` themselves.
 */

import { HAS_CLUB_RESULTS } from '../../catalog/sports/features';
import type { ArchiveEdition } from '../../domain/tournaments/archive-editions';
import { archiveEditionsOf } from '../../domain/tournaments/archive-editions';
import { getPastEditions } from './past-results';
import { getRankingEditions } from './ranking-results';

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

/** The archive editions of an edition's series and year: a region's championship can be one per age group. */
export function archiveEditionsOfYear(e: Pick<ArchiveEdition, 'series' | 'edition'>): ArchiveEdition[] {
  const year = e.edition.slice(-4);
  return archiveEditions().filter((x) => x.series === e.series && x.edition.endsWith(year));
}

/** The params of every archive edition's division pages: none for an edition of one division, whose own page has it. */
export function archiveDivisionParams(editions: readonly ArchiveEdition[] = archiveEditions()): Array<{ series: string; edition: string; division: string }> {
  return editions.filter((e) => e.file.divisions.length > 1).flatMap((e) => e.file.divisions.map((d) => ({ series: e.series, edition: e.edition, division: d.slug })));
}
