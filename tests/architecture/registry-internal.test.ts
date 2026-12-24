/**
 * The player registry is internal: nothing the site renders loads its modules or names its files. A scan of the source
 * tree, apart from tests/ingest/player-registry/players-registry.test.ts (which a data refresh runs on the rebuilt
 * registry).
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../support/helpers';
import { SITE_ROOTS, bannedChain, modulesUnder, mustExist, repoPath, resolveFile, specifierBase, type Target } from '../support/import-graph';

describe('the registry is internal', () => {
  /** The registry's own folder: nothing the site renders may load a module of it. */
  const [INTERNAL] = mustExist(['src/ingest/player-registry']);

  function resolve(spec: string, fromFile: string): Target {
    const base = specifierBase(spec, fromFile, ROOT);
    if (base === null) return { kind: 'external' };
    const rel = repoPath(base, ROOT).replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
    if (rel.startsWith(`${INTERNAL}/`)) return { kind: 'banned', name: rel };
    const file = resolveFile(base);
    return file ? { kind: 'file', file } : { kind: 'external' };
  }

  it('no module of the site reaches the registry, and none names its file', () => {
    const site = modulesUnder(SITE_ROOTS);
    expect(site.length).toBeGreaterThan(540);
    for (const file of site) {
      expect(bannedChain(file, ROOT, resolve), repoPath(file, ROOT)).toBeNull();
      const text = readFileSync(file, 'utf8');
      expect(/players\.json|player-identity\.json|prior-players\.json/.test(text), repoPath(file, ROOT)).toBe(false);
    }
  });

  it('no other module of src/ loads the registry\'s files, by any means', () => {
    const FILES = /players\.json|player-identity\.json|prior-players\.json/;
    const LOADS = /\b(import|require|readFile|readFileSync|createReadStream|fetch|join|resolve)\b/;
    for (const file of modulesUnder(['src'])) {
      const rel = repoPath(file, ROOT);
      if (rel.startsWith(`${INTERNAL}/`)) continue;
      const text = readFileSync(file, 'utf8');
      // A comment may name the file; a line that names it and loads something may not.
      const loading = text.split('\n').filter((line) => FILES.test(line) && LOADS.test(line.replace(/^\s*(\*|\/\/).*$/, '')));
      expect(loading, rel).toEqual([]);
      // …and the one module that knows where the files are is the registry's own.
      expect(/registry-file['"]/.test(text), rel).toBe(false);
    }
  });
});
