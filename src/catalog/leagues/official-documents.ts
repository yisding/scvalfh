/**
 * Which divisions publish a schedule document, and where it is: `DivisionConfig.official`, read by division and by
 * league. Reading the document itself is src/ingest/official/.
 */

import type { DivisionId, LeagueId } from '../../model/ids';
import type { DivisionConfig } from './config/shape';
import { getDivision, getLeague } from './leagues';

/** A division's own schedule document: the 'live-pdf' and 'bundled' arm of `DivisionConfig.official`. */
export type OfficialDocumentConfig = Extract<DivisionConfig['official'], { mode: 'live-pdf' | 'bundled' }>;

/** A division whose league publishes a schedule document (every division but a mode-'none' one: EAL). */
export type DocumentDivision = DivisionConfig & { official: OfficialDocumentConfig };

/** True when the division has a schedule document; false for official mode 'none' (no fixtures exist). */
export function hasOfficialDocument(d: DivisionConfig): d is DocumentDivision {
  return d.official.mode !== 'none';
}

/** A division's schedule document; throws for a division whose league publishes none (mode 'none'). */
export function officialDocumentOf(division: DivisionId): OfficialDocumentConfig {
  const d = getDivision(division);
  if (!hasOfficialDocument(d)) throw new Error(`src/catalog/leagues/official-documents.ts: ${division} publishes no official schedule`);
  return d.official;
}

/** The bundled divisions of a league, config order. */
export function bundledDivisions(leagueId: LeagueId): DocumentDivision[] {
  return getLeague(leagueId).divisions.filter((d): d is DocumentDivision => d.official.mode === 'bundled');
}

/** The one bundle file a league's bundled divisions share (repo-relative), or null when it has none. */
export function bundleFileOf(leagueId: LeagueId): string | null {
  const files = [...new Set(bundledDivisions(leagueId).map((d) => d.official.bundledFile))];
  if (files.length === 0) return null;
  if (files.length > 1 || files[0] === null) {
    throw new Error(`src/catalog/leagues/official-documents.ts: ${leagueId} bundled divisions do not share one bundledFile`);
  }
  return files[0];
}

/**
 * True where the division's league publishes no schedule document at all (official mode 'none' with no
 * `scheduleUrl`: the EAL, the Sunset, the San Diego leagues, the LA independents). False for a division with a
 * transcribed schedule, and for one whose league publishes a schedule this site does not copy (soccer's WCAL and
 * WBAL), so no copy says such a league "publishes no schedule".
 */
export function publishesNoSchedule(d: DivisionConfig): boolean {
  return d.official.mode === 'none' && d.official.scheduleUrl === undefined;
}
