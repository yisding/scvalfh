/**
 * Every spelling a team is found by, across all sources: its id, slug, name and aliases, and its acronym while no other
 * team has the same one. Two teams that share any other spelling stop this module from loading, so a source's name never
 * resolves to the wrong school. Internal to this folder: ask src/catalog/teams/resolve-team.ts.
 *
 * `shortName` is display only and never a key. It is whole words of `name` or already an alias, and a bare word of a
 * name can be a statewide namesake left out of the aliases on purpose ('University' is San Francisco's here and Irvine's
 * on si.com), so choosing a short name never adds a matching spelling.
 */

import { ConfigError } from '../../core/config-error';
import type { Team } from '../../model/team';
import { TEAM_TABLE } from './table';
import { normalizeTeamKey } from './team-keys';

/** Normalized acronyms carried by two or more teams. */
function collidingAcronymKeys(): Set<string> {
  const counts = new Map<string, number>();
  for (const t of TEAM_TABLE) {
    const key = normalizeTeamKey(t.acronym);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, n]) => n > 1).map(([key]) => key));
}

const COLLIDING_ACRONYM_KEYS = collidingAcronymKeys();

/** Acronyms two or more teams share: display only, never keys. Sorted. */
export const ACRONYM_COLLISIONS: readonly string[] = [
  ...new Set(TEAM_TABLE.filter((t) => COLLIDING_ACRONYM_KEYS.has(normalizeTeamKey(t.acronym))).map((t) => t.acronym)),
].sort();

function buildAliasIndex(): ReadonlyMap<string, Team> {
  const index = new Map<string, Team>();
  for (const t of TEAM_TABLE) {
    const spellings = [t.id, t.slug, t.name, ...t.aliases];
    if (!COLLIDING_ACRONYM_KEYS.has(normalizeTeamKey(t.acronym))) spellings.push(t.acronym);
    for (const raw of spellings) {
      const key = normalizeTeamKey(raw);
      if (!key) continue;
      const prior = index.get(key);
      if (prior && prior.id !== t.id) {
        throw new ConfigError(`src/catalog/teams/teams.ts: alias "${raw}" (${key}) maps to both ${prior.slug} and ${t.slug}`);
      }
      index.set(key, t);
    }
  }
  return index;
}

/** The team of each `normalizeTeamKey` spelling. */
export const TEAM_BY_KEY = buildAliasIndex();
