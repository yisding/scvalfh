/**
 * Who loads the season's snapshot. src/store/season/snapshot.ts reads and validates it the moment it is imported, and
 * joins two other files to it, so a module that imports any of src/store/season/ carries all of that with it.
 *
 * src/domain cannot (architecture.config.mjs): its functions take the games, standings or pairings they work on as
 * parameters, so they run on any input. This holds the store's other datasets to the same: each reads its own file,
 * and the ones that must know the season's games as well are the list below. A module may leave the list, never join it.
 *
 * Runtime imports only: a type-only import vanishes at compile time.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../support/helpers';
import { modulesUnder, mustExist, repoPath, resolveFile, runtimeImports, specifierBase } from '../support/import-graph';

const [SEASON] = mustExist(['src/store/season']);

const inSeason = (rel: string): boolean => rel.startsWith(`${SEASON}/`);

const LOADS_THE_SNAPSHOT = [
  'src/store/levels/jv.ts',
  'src/store/players/player-stats.ts',
];

function importsSeason(file: string): boolean {
  return runtimeImports(readFileSync(file, 'utf8')).some((spec) => {
    const base = specifierBase(spec, file, ROOT);
    const target = base === null ? null : resolveFile(base);
    return target !== null && inSeason(repoPath(target, ROOT));
  });
}

describe('the datasets that load the snapshot', () => {
  const others = modulesUnder(['src/store']).filter((f) => !inSeason(repoPath(f, ROOT)));

  it('finds the other datasets', () => {
    expect(others.length).toBeGreaterThan(20);
  });

  it('are exactly the frozen list', () => {
    expect(others.filter(importsSeason).map((f) => repoPath(f, ROOT)).sort()).toEqual(LOADS_THE_SNAPSHOT);
  });
});
