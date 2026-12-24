/**
 * src/catalog/schools/other-sport-slugs.ts, the table a team page's links to the same school on the other sport sites are
 * read from (src/catalog/schools/other-sports.ts): it is exactly what scripts/season/build-other-sport-slugs.ts writes from every
 * sport's registry, and no module of the rendered site reaches src/catalog/teams/all-sports-seeds.ts, which would bundle every
 * sport's registry into every sport's Worker (scripts/bundler/fold-by-sport.ts keeps each build's own to its sport).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { SPORT_IDS } from '../../src/catalog/sports/current';
import { OUT, otherSportSlugsSource } from '../../scripts/season/build-other-sport-slugs';
import { REPO as ROOT } from '../support/helpers';
import { bannedChain, repoPath, resolveFile, SITE_ROOTS, modulesUnder, mustExist, specifierBase, type Target } from '../support/import-graph';

const [SPORT_SEEDS] = mustExist(['src/catalog/teams/all-sports-seeds']);

function resolve(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  if (repoPath(base, ROOT).replace(/\.(ts|tsx)$/, '') === SPORT_SEEDS) return { kind: 'banned', name: SPORT_SEEDS };
  const file = resolveFile(base);
  return file ? { kind: 'file', file } : { kind: 'external' };
}

const SITE_MODULES = [...modulesUnder(SITE_ROOTS), path.join(ROOT, 'proxy.ts')];

describe('src/catalog/schools/other-sport-slugs.ts', () => {
  it('is what scripts/season/build-other-sport-slugs.ts writes (run it after a registry change)', () => {
    expect(readFileSync(OUT, 'utf8')).toBe(otherSportSlugsSource());
  });

  it('is the only way the site reads another sport’s registry: no site module reaches src/catalog/teams/all-sports-seeds.ts', () => {
    const chains = SITE_MODULES.map((entry) => bannedChain(entry, ROOT, resolve)).filter((c) => c !== null);
    expect(chains.map((c) => c!.join(' → '))).toEqual([]);
  });

  it('the boundary sees an import of src/catalog/teams/all-sports-seeds.ts', () => {
    expect(resolve('../teams/all-sports-seeds', path.join(ROOT, 'src/catalog/schools/x.ts'))).toEqual({ kind: 'banned', name: SPORT_SEEDS });
  });
});

/**
 * src/catalog/teams/all-sports-seeds.ts restates src/catalog/teams/teams.ts' choice of registry for every sport at once (src/catalog/teams/teams.ts chooses
 * with `bySport`, which a build folds to its own sport). Each sport's build must find the same teams in both, or the
 * slugs written from sport-seeds would not be that sport's site's.
 */
describe('src/catalog/teams/all-sports-seeds.ts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  for (const sport of SPORT_IDS) {
    it(`holds the ${sport} build's TEAMS, in order`, async () => {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { TEAMS } = await import('../../src/catalog/teams/teams');
      const { SEEDS_BY_SPORT } = await import('../../src/catalog/teams/all-sports-seeds');
      expect(TEAMS.map((t) => t.id)).toEqual(SEEDS_BY_SPORT[sport].map((s) => s.id));
    });
  }
});
