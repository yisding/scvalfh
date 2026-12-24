/**
 * The claims boundary (docs/DATA-SOURCES.md §4.2): the claims are the pipeline's own working state, written beside
 * the snapshot, and the site never reads them. No module of the rendered site (app/, src/site/, src/store/) nor the
 * snapshot loader (src/domain/snapshot/snapshot-load.ts, snapshot-migrate.ts) reaches src/ingest/claims/ through its
 * runtime imports, no site module names the claims file, and src/ingest/claims/ never loads the site's data loader.
 *
 * Walks the same import graph as tests/architecture/build-only-boundary.test.ts (tests/support/import-graph.ts); each rule is one test
 * that lists every module breaking it, with the chain. A type-only import vanishes at compile time and is allowed.
 *
 * And the ledger boundary (docs/DATA-SOURCES.md §4.1): the pipeline is to read the fixture ledger only as the editor's
 * claims (src/ingest/claims/editor.ts), never LEDGER_VIEW, EXCLUSIONS or LEDGER themselves. The pipeline-side modules that still
 * import one of them are a frozen list, in tests/architecture/data-boundary.test.ts's style: a module may leave it (shrink the
 * list), never join it. All but src/ingest/claims/editor.ts keep the import as a default parameter for their other callers.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../../support/helpers';
import { SITE_ROOTS, bannedChain, modulesUnder, repoPath, resolveFile, runtimeImports, specifierBase, stripComments, type Target } from '../../support/import-graph';

/** The chain from each of `files` that reaches a banned module, as `a → b → banned`; empty when none does. */
function chainsFrom(files: readonly string[], resolve: (spec: string, fromFile: string) => Target): string[] {
  return files.flatMap((file) => {
    const chain = bannedChain(file, ROOT, resolve);
    return chain ? [chain.join(' → ')] : [];
  });
}

/** A specifier that lands in src/ingest/claims/ is banned; the rest of the repo is walked. */
function toClaims(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  const rel = repoPath(base, ROOT).replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
  if (rel.startsWith('src/ingest/claims/')) return { kind: 'banned', name: rel };
  const file = resolveFile(base);
  return file ? { kind: 'file', file } : { kind: 'external' };
}

/** A specifier that lands on src/store/season/ is banned; nothing outside src/ingest/claims/ is walked. */
function toSiteData(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  const rel = repoPath(base, ROOT).replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
  if (rel.startsWith('src/store/season/')) return { kind: 'banned', name: rel };
  const file = resolveFile(base);
  return file && repoPath(file, ROOT).startsWith('src/ingest/claims/') ? { kind: 'file', file } : { kind: 'external' };
}

const SITE_MODULES = [...modulesUnder(SITE_ROOTS), ...modulesUnder(['src/store'])].sort();
const LOADER_MODULES = ['src/domain/snapshot/snapshot-load.ts', 'src/domain/snapshot/snapshot-migrate.ts'].map((f) => path.join(ROOT, f));
const CLAIMS_MODULES = modulesUnder(['src/ingest/claims']);

describe('the site and the snapshot loader never reach src/ingest/claims/', () => {
  it('finds the modules', () => {
    expect(SITE_MODULES.length).toBeGreaterThan(300);
    expect(CLAIMS_MODULES.map((f) => repoPath(f, ROOT))).toContain('src/ingest/claims/store.ts');
  });

  it('a specifier into src/ingest/claims/ is banned, relative or @/', () => {
    const from = path.join(ROOT, 'src/site/features/Leak.tsx');
    expect(toClaims('../../ingest/claims/store', from)).toEqual({ kind: 'banned', name: 'src/ingest/claims/store' });
    expect(toClaims('@/src/ingest/claims/types', from)).toEqual({ kind: 'banned', name: 'src/ingest/claims/types' });
    expect(toClaims('react', from)).toEqual({ kind: 'external' });
  });

  it('the walk follows the pipeline’s modules into src/ingest/claims/, which it does reach', () => {
    const chain = bannedChain(path.join(ROOT, 'src', 'ingest', 'pipeline', 'run.ts'), ROOT, toClaims);
    expect(chain?.[0]).toBe('src/ingest/pipeline/run.ts');
    expect(chain?.at(-1)).toMatch(/^src\/ingest\/claims\//);
  });

  it('no site or loader module does', () => {
    expect(chainsFrom([...SITE_MODULES, ...LOADER_MODULES], toClaims)).toEqual([]);
  });
});

describe('no site or loader module names the claims file', () => {
  // A path built for readFileSync is invisible to the import graph; the file's name is not. The scan looks, outside
  // comments, for the name whole or as a string of its own ('claims' + '.json', path.join(dir, 'claims', ...)); the
  // word in a sentence a page shows ("claims the title") is not the file.
  const NAMING = [...SITE_MODULES, ...LOADER_MODULES, path.join(ROOT, 'src', 'store', 'data-file.ts')];
  const naming = (src: string) => /claims\.json|(['"`])claims\1/.test(stripComments(src));

  it('the scan sees a whole name, a name in parts, and a path join, and ignores a comment and a sentence', () => {
    expect(naming("readFileSync(join(dir, 'claims.json'))")).toBe(true);
    expect(naming("const f = 'claims' + '.json';")).toBe(true);
    expect(naming('path.join(dir, "claims", name)')).toBe(true);
    expect(naming('// the claims file is not read here\nconst a = 1;')).toBe(false);
    expect(naming('/* claims.json */ const a = 1;')).toBe(false);
    expect(naming("const headline = 'Los Gatos claims the title';")).toBe(false);
  });

  it('no module does', () => {
    expect(NAMING.filter((file) => naming(readFileSync(file, 'utf8'))).map((file) => repoPath(file, ROOT))).toEqual([]);
  });
});

describe('src/ingest/claims/ never loads src/store/season/', () => {
  it('no module of it does', () => {
    expect(chainsFrom(CLAIMS_MODULES, toSiteData)).toEqual([]);
  });
});

/** The pipeline-side folders: what the cron runs to build the snapshot. */
const PIPELINE_DIRS = ['src/ingest', 'src/domain/corrections', 'src/domain/results', 'src/domain/postseason'];
/**
 * The modules among them that import LEDGER_VIEW, EXCLUSIONS or LEDGER at runtime. src/ingest/claims/editor.ts reads the
 * ledger for the run; every other one imports LEDGER_VIEW only as a default parameter, which the pipeline never
 * leaves to its default (it passes the editor's slices; tests/ingest/claims/empty-editor.test.ts checks a run with an empty
 * ledger shows none of the ledger's facts), and which the loader, the site, the JV script and the tests rely on.
 */
const LEDGER_READERS = [
  'src/domain/corrections/host-correction.ts',
  'src/domain/results/added-games.ts',
  'src/domain/results/fixture-games.ts',
  'src/domain/results/result-correction.ts',
  'src/ingest/claims/editor.ts',
  'src/ingest/crosscheck/backfill/fixture-moves.ts',
  'src/ingest/sources/maxpreps/games.ts',
];
/** ledger.ts, and the module it takes LEDGER from. */
const LEDGER_FILES = ['ledger.ts', 'sport-ledger.ts'].map((name) => path.join(ROOT, 'src', 'domain', 'corrections', name));

/** Whether `file` imports one of the ledger's values from one of LEDGER_FILES (not a type, not a helper). */
function readsLedger(file: string): boolean {
  const src = readFileSync(file, 'utf8');
  const importsLedger = runtimeImports(src).some((spec) => {
    const base = specifierBase(spec, file, ROOT);
    const target = base === null ? null : resolveFile(base);
    return target !== null && LEDGER_FILES.includes(target);
  });
  if (!importsLedger) return false;
  const clauses = [...stripComments(src).matchAll(/import\s+\{([^}]*)\}\s*from\s*['"][^'"]*\/(?:sport-)?ledger['"]/g)].map((m) => m[1]);
  return clauses.some((c) => c.split(',').map((n) => n.trim()).some((n) => ['LEDGER_VIEW', 'EXCLUSIONS', 'LEDGER'].includes(n)));
}

describe('the ledger boundary: no new pipeline module reads LEDGER_VIEW, EXCLUSIONS or LEDGER', () => {
  it('the modules that read them are exactly the frozen list', () => {
    const readers = modulesUnder(PIPELINE_DIRS)
      .filter((f) => !LEDGER_FILES.includes(f))
      .filter(readsLedger)
      .map((f) => repoPath(f, ROOT))
      .sort();
    expect(readers).toEqual(LEDGER_READERS);
  });
});
