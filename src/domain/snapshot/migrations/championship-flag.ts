/**
 * Upgrade "championship flag renamed". A section's `holdsChampionship` was once written as
 * `holdsFieldHockeyChampionship`, by soccer's and basketball's builds too. A file with the old key gets it renamed and
 * nothing else moves.
 */

import { isObject } from './shape';
import type { Json } from './shape';

const LEGACY_CHAMPIONSHIP_FLAG = 'holdsFieldHockeyChampionship';

/** A v2 snapshot with a section still under the flag's old name (written before 2026-12-06). */
export function hasLegacyChampionshipFlag(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2) return false;
  const season = raw.season;
  if (!isObject(season) || !Array.isArray(season.sections)) return false;
  return season.sections.some((s) => isObject(s) && LEGACY_CHAMPIONSHIP_FLAG in s);
}

/**
 * The same file with each section's `holdsFieldHockeyChampionship` as `holdsChampionship`, in the key's own place
 * (so the file's key order changes in the name alone). A section that somehow holds both keeps the new one.
 */
export function renameChampionshipFlag(raw: unknown): unknown {
  if (!hasLegacyChampionshipFlag(raw)) throw new Error('src/domain/snapshot/migrations/championship-flag.ts: no section under the old championship flag');
  const doc = raw as Json;
  const season = doc.season as Json;
  const sections = (season.sections as unknown[]).map((s) => {
    if (!isObject(s) || !(LEGACY_CHAMPIONSHIP_FLAG in s)) return s;
    if ('holdsChampionship' in s) return Object.fromEntries(Object.entries(s).filter(([k]) => k !== LEGACY_CHAMPIONSHIP_FLAG));
    return Object.fromEntries(Object.entries(s).map(([k, v]) => [k === LEGACY_CHAMPIONSHIP_FLAG ? 'holdsChampionship' : k, v]));
  });
  return { ...doc, season: { ...season, sections } };
}
