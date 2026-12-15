/**
 * lib/schools/other-sport-slugs.ts, the table a team page's links to the same school on the other sport sites are
 * read from (lib/schools/other-sports.ts): it is exactly what scripts/build-other-sport-slugs.ts writes from every
 * sport's registry, and no module of the rendered site reaches lib/schools/sport-seeds.ts, which would bundle every
 * sport's registry into every sport's Worker (scripts/lib/fold-by-sport.ts keeps each build's own to its sport).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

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
