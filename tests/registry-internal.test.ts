/**
 * The player registry is internal: nothing the site renders loads its modules or names its files. A scan of the
 * source tree, apart from tests/players-registry.test.ts (which a data refresh runs on the rebuilt registry).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from './helpers';
import { bannedChain, repoPath, resolveFile, sourceFiles, specifierBase, type Target } from './import-graph';

describe('the registry is internal', () => {
  /** The registry's own modules: nothing the site renders may load them. */
  const INTERNAL = [
    'lib/players/registry-build',
    'lib/players/overlay-join',
    'lib/players/registry-file',
    'lib/players/registry-sources',
    'lib/players/registry-schema',
    'lib/players/prior-players-schema',
    // The published rosters' builder and the raw captures it reads: the site reads only what they publish.
    'lib/players/team-rosters-build',
    'lib/players/roster-captures',
  ];

  function resolve(spec: string, fromFile: string): Target {
    const base = specifierBase(spec, fromFile, ROOT);
    if (base === null) return { kind: 'external' };
    const rel = repoPath(base, ROOT).replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
    if (INTERNAL.includes(rel)) return { kind: 'banned', name: rel };
    const file = resolveFile(base);
    return file ? { kind: 'file', file } : { kind: 'external' };
  }

  it('no module under app/ or components/ reaches the registry, and none names its file', () => {
    const site = [...sourceFiles(path.join(ROOT, 'app')), ...sourceFiles(path.join(ROOT, 'components'))].sort();
    for (const file of site) {
      expect(bannedChain(file, ROOT, resolve), repoPath(file, ROOT)).toBeNull();
      const text = readFileSync(file, 'utf8');
      expect(/players\.json|player-identity\.json|prior-players\.json/.test(text), repoPath(file, ROOT)).toBe(false);
    }
  });

  it('no other module under lib/ loads the registry\'s files, by any means', () => {
    const OWN = new Set(INTERNAL.map((m) => `${m}.ts`));
    const FILES = /players\.json|player-identity\.json|prior-players\.json/;
    const LOADS = /\b(import|require|readFile|readFileSync|createReadStream|fetch|join|resolve)\b/;
    for (const file of sourceFiles(path.join(ROOT, 'lib'))) {
      const rel = repoPath(file, ROOT);
      if (OWN.has(rel)) continue;
      const text = readFileSync(file, 'utf8');
      // A comment may name the file; a line that names it and loads something may not.
      const loading = text.split('\n').filter((line) => FILES.test(line) && LOADS.test(line.replace(/^\s*(\*|\/\/).*$/, '')));
      expect(loading, rel).toEqual([]);
      // …and the one module that knows where the files are is the registry's own.
      expect(/registry-file['"]/.test(text), rel).toBe(false);
    }
  });
});
