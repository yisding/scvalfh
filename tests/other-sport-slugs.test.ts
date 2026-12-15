/**
 * lib/schools/other-sport-slugs.ts, the table a team page's links to the same school on the other sport sites are
 * read from (lib/schools/other-sports.ts): it is exactly what scripts/build-other-sport-slugs.ts writes from every
 * sport's registry, and no module of the rendered site reaches lib/schools/sport-seeds.ts, which would bundle every
 * sport's registry into every sport's Worker (scripts/lib/fold-by-sport.ts keeps each build's own to its sport).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { SPORT_IDS } from '../lib/sports/current';
import { OUT, otherSportSlugsSource } from '../scripts/build-other-sport-slugs';
import { REPO as ROOT } from './helpers';
import { bannedChain, repoPath, resolveFile, sourceFiles, specifierBase, type Target } from './import-graph';

const SPORT_SEEDS = 'lib/schools/sport-seeds';

function resolve(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  if (repoPath(base, ROOT).replace(/\.(ts|tsx)$/, '') === SPORT_SEEDS) return { kind: 'banned', name: SPORT_SEEDS };
  const file = resolveFile(base);
  return file ? { kind: 'file', file } : { kind: 'external' };
}

const SITE_MODULES = [
  ...sourceFiles(path.join(ROOT, 'app')),
  ...sourceFiles(path.join(ROOT, 'components')),
  path.join(ROOT, 'proxy.ts'),
].sort();

describe('lib/schools/other-sport-slugs.ts', () => {
  it('is what scripts/build-other-sport-slugs.ts writes (run it after a registry change)', () => {
    expect(readFileSync(OUT, 'utf8')).toBe(otherSportSlugsSource());
  });

  it('is the only way the site reads another sport’s registry: no site module reaches lib/schools/sport-seeds.ts', () => {
    const chains = SITE_MODULES.map((entry) => bannedChain(entry, ROOT, resolve)).filter((c) => c !== null);
    expect(chains.map((c) => c!.join(' → '))).toEqual([]);
  });

  it('the boundary sees an import of lib/schools/sport-seeds.ts', () => {
    expect(resolve('../schools/sport-seeds', path.join(ROOT, 'lib', 'teams', 'x.ts'))).toEqual({ kind: 'banned', name: SPORT_SEEDS });
  });
});

/**
 * lib/schools/sport-seeds.ts restates lib/teams.ts' choice of registry for every sport at once (lib/teams.ts chooses
 * with `bySport`, which a build folds to its own sport). Each sport's build must find the same teams in both, or the
 * slugs written from sport-seeds would not be that sport's site's.
 */
describe('lib/schools/sport-seeds.ts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  for (const sport of SPORT_IDS) {
    it(`holds the ${sport} build's TEAMS, in order`, async () => {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { TEAMS } = await import('../lib/teams');
      const { SEEDS_BY_SPORT } = await import('../lib/schools/sport-seeds');
      expect(TEAMS.map((t) => t.id)).toEqual(SEEDS_BY_SPORT[sport].map((s) => s.id));
    });
  }
});
