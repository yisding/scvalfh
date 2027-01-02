/**
 * The client boundary: no `'use client'` module may reach, through its imports, a server-only module: the snapshot, the
 * registry, the league config, the engines, the pipeline, zod or any Node built-in. Those would ship the whole data
 * layer (and every league's config) to every phone, or fail outright in the browser.
 *
 * What a client module may reach outside src/site/ is CLIENT_SAFE below; every other module of src/, and any file of
 * data/, is banned. A client module that needs a fact of the build gets it as a prop, as NavLink and MoreMenu get
 * `exact`.
 *
 * One `it` per module whose first statement is `'use client'`, named by its path, so a filter like
 * `-t 'src/site/(shell|shared/search)/'` runs some of them. Each walks the import graph (tests/support/import-graph.ts
 * says which imports count) and fails with the chain that reached a banned module.
 */
import { readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../support/helpers';
import {
  bannedChain,
  repoPath,
  resolveFile,
  runtimeImports,
  modulesUnder,
  mustExist,
  SITE_ROOTS,
  specifierBase,
  stripComments,
  type Target,
} from '../support/import-graph';

/**
 * The only modules outside src/site/ a client module may reach (repo-relative, no extension). An allowlist, so a module
 * added or moved is server-only until someone decides otherwise here.
 */
const CLIENT_SAFE = new Set(mustExist([
  'src/model/game',
  'src/model/ids',
  'src/model/run-report',
  'src/model/season',
  'src/model/standings',
  'src/model/team',
  'src/core/time-zone',
  'src/core/dates',
  'src/core/name-order',
  'src/core/words',
  'src/catalog/leagues/shootout-phrases',
  'src/catalog/sports/deciders',
  'src/domain/college-rating/divisions',
  'src/domain/games/game-order',
  'src/domain/games/record-words',
  'src/domain/games/score',
  'src/domain/games/game-id',
  'src/domain/games/game-slug',
  'src/catalog/teams/team-search',
  'src/catalog/schools/mascots',
  'src/catalog/sports/shape',
]));
const NODE_BUILTINS = new Set(builtinModules);

function isUseClient(src: string): boolean {
  return /^\s*['"]use client['"]/.test(stripComments(src));
}

function resolve(spec: string, fromFile: string): Target {
  if (spec === 'zod' || spec.startsWith('zod/')) return { kind: 'banned', name: spec };
  if (spec.startsWith('node:') || NODE_BUILTINS.has(spec.split('/')[0])) return { kind: 'banned', name: spec };
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  const relPath = repoPath(base, ROOT);
  // Anything under data/ (the snapshot, the official fixtures, the history) is server-only.
  if (relPath === 'data' || relPath.startsWith('data/')) return { kind: 'banned', name: relPath };
  const rel = relPath.replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
  if (rel.startsWith('src/') && !rel.startsWith('src/site/') && !CLIENT_SAFE.has(rel)) return { kind: 'banned', name: rel };
  const file = resolveFile(base);
  return file ? { kind: 'file', file } : { kind: 'external' };
}

const CLIENT_MODULES = modulesUnder(SITE_ROOTS).filter((f) => isUseClient(readFileSync(f, 'utf8')));

describe('client boundary: no "use client" module reaches a server-only module', () => {
  it('finds the client modules', () => {
    expect(CLIENT_MODULES.length).toBeGreaterThan(25);
  });

  it('a module of CLIENT_SAFE reaches no banned one itself', () => {
    const chains = [...CLIENT_SAFE].map((m) => bannedChain(resolveFile(path.join(ROOT, m))!, ROOT, resolve)?.join(' → ') ?? null);
    expect(chains.filter((c) => c !== null)).toEqual([]);
  });

  it('the import scanner skips type-only imports and keeps runtime ones', () => {
    expect(
      runtimeImports(
        [
          "import type { A } from '../../store/season/snapshot';",
          "import { type B, type C } from '../../catalog/teams/teams';",
          "export type { D } from '../../catalog/leagues/leagues';",
          "import { x, type Y } from './keep';",
          "import './side-effect';",
          "export { z } from '@/src/core/words';",
        ].join('\n'),
      ),
    ).toEqual(['./keep', './side-effect', '@/src/core/words']);
  });

  it('the import scanner collects dynamic import() and require() specifiers', () => {
    expect(
      runtimeImports(
        [
          "const g = await import('../store/season/snapshot');",
          "const h = import ( \"@/src/catalog/teams/teams\" );",
          "const j = require('./dates');",
        ].join('\n'),
      ),
    ).toEqual(['../store/season/snapshot', '@/src/catalog/teams/teams', './dates']);
  });

  it('a specifier that resolves under data/ is banned (the snapshot never ships to the client)', () => {
    const from = path.join(ROOT, 'src/site/features/Leak.tsx');
    expect(resolve('../../../data/field-hockey/snapshot.json', from)).toEqual({ kind: 'banned', name: 'data/field-hockey/snapshot.json' });
    expect(resolve('@/data/field-hockey/snapshot.json', from)).toEqual({ kind: 'banned', name: 'data/field-hockey/snapshot.json' });
    expect(resolve('../../store/season/snapshot', from)).toEqual({ kind: 'banned', name: 'src/store/season/snapshot' });
  });

  for (const file of CLIENT_MODULES) {
    it(repoPath(file, ROOT), () => {
      const chain = bannedChain(file, ROOT, resolve);
      expect(chain, chain ? `client boundary crossed: ${chain.join(' → ')}` : '').toBeNull();
    });
  }
});
