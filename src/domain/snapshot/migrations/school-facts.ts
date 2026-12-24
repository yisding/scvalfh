/**
 * Upgrade "school corrected". A stored team's `mascot` and `city` are copies of its school's row
 * (src/catalog/schools/table/), so a correction there reaches a file no refresh writes again until the next season.
 * Only these two: a team's name and division are repeated in the file's games and standings rows, which a refresh
 * writes together.
 */

import { getTeamById } from '../../../catalog/teams/teams';
import type { Team } from '../../../model/team';
import { isObject } from './shape';
import type { Json } from './shape';

/** The registry's team for a stored row whose mascot or city is not the registry's; undefined for any other row. */
function correctedTeam(row: unknown): Team | undefined {
  if (!isObject(row) || typeof row.id !== 'string') return undefined;
  const team = getTeamById(row.id);
  return team && (row.mascot !== team.mascot || row.city !== team.city) ? team : undefined;
}

/** A v2 snapshot with a team whose mascot or city is not its school's. */
export function hasOldSchoolFacts(raw: unknown): boolean {
  return isObject(raw) && raw.schemaVersion === 2 && Array.isArray(raw.teams) && raw.teams.some((t) => correctedTeam(t) !== undefined);
}

/** The same file with those teams' mascot and city as the registry has them, in the keys' own places. */
export function applySchoolFacts(raw: unknown): unknown {
  if (!hasOldSchoolFacts(raw)) throw new Error('src/domain/snapshot/migrations/school-facts.ts: every team has its school’s mascot and city');
  const doc = raw as Json;
  const teams = (doc.teams as unknown[]).map((row) => {
    const team = correctedTeam(row);
    return team ? { ...(row as Json), mascot: team.mascot, city: team.city } : row;
  });
  return { ...doc, teams };
}
