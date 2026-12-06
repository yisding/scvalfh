/**
 * The build-only boundary: no module of the rendered site (app/, components/ and proxy.ts, the Worker's
 * request-time entry) reaches, through its runtime imports, the code that only the data cron runs — the
 * scrapers and parsers (lib/sources/), the pipeline (lib/pipeline/), the official-schedule tooling
 * (lib/official/) and the si.com and
 * cifsshome.org cross-checks and backfill (lib/crosscheck/). The site renders the
 * committed data files; it never fetches, parses or assembles them, so a page that loads a scraper
 * only means a build that bundles, and type-checks, code the site never calls.
 *
 * A type-only import of those modules is fine (it vanishes at compile time). The one named exception
 * is lib/crosscheck/cifss-notes.ts (SITE_SAFE below), an import-free leaf: /about prints the
 * cifsshome.org notes from it, never from the comparison itself. The usual way back
 * across is one value a site module needs from a scraper module (a URL root, a date helper, a note);
 * the fix is to give that value a leaf home (lib/season.ts, lib/format.ts, a small module beside its
 * writer), not to allow the edge here. No edge is allowed today.
 *
 * One walk over every module under app/ and components/, and proxy.ts, on the import graph tests/ui/client-boundary.test.ts
 * walks too (tests/import-graph.ts); a failure lists each offending module with its chain.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from './helpers';
import { bannedChain, repoPath, resolveFile, sourceFiles, specifierBase, type Target } from './import-graph';

/** The build-only folders under lib/ (repo-relative, trailing slash). */
const BUILD_ONLY = ['lib/sources/', 'lib/pipeline/', 'lib/official/', 'lib/crosscheck/'];
/** Leaf modules inside a build-only folder that the site may load (repo-relative, no extension). */
const SITE_SAFE = new Set(['lib/crosscheck/cifss-notes']);

function resolve(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  const rel = repoPath(base, ROOT).replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
  if (BUILD_ONLY.some((dir) => rel.startsWith(dir)) && !SITE_SAFE.has(rel)) return { kind: 'banned', name: rel };
  const file = resolveFile(base);
  return file ? { kind: 'file', file } : { kind: 'external' };
}

/** The site's only request-time code: what the Worker runs that is not a page. */
const WORKER_ENTRY = path.join(ROOT, 'proxy.ts');

const SITE_MODULES = [...sourceFiles(path.join(ROOT, 'app')), ...sourceFiles(path.join(ROOT, 'components')), WORKER_ENTRY].sort();

describe('build-only boundary: no app/ or components/ module, nor proxy.ts, reaches lib/sources, lib/pipeline, lib/official or lib/crosscheck', () => {
  it('finds the site modules', () => {
    expect(SITE_MODULES.length).toBeGreaterThan(50);
    expect(existsSync(WORKER_ENTRY)).toBe(true);
    expect(SITE_MODULES).toContain(WORKER_ENTRY);
  });

  it('a specifier under a build-only folder is banned, relative or @/; the rest of lib/ is walked', () => {
    const from = path.join(ROOT, 'components', 'about', 'Leak.tsx');
    expect(resolve('../../lib/sources/sblive', from)).toEqual({ kind: 'banned', name: 'lib/sources/sblive' });
    expect(resolve('@/lib/pipeline/run', from)).toEqual({ kind: 'banned', name: 'lib/pipeline/run' });
    expect(resolve('@/lib/sources/tm2sign', from)).toEqual({ kind: 'banned', name: 'lib/sources/tm2sign' });
    expect(resolve('./lib/sources/tm2sign', WORKER_ENTRY)).toEqual({ kind: 'banned', name: 'lib/sources/tm2sign' });
    expect(resolve('../../lib/official/schema.ts', from)).toEqual({ kind: 'banned', name: 'lib/official/schema' });
    expect(resolve('../../lib/crosscheck/backfill', from)).toEqual({ kind: 'banned', name: 'lib/crosscheck/backfill' });
    expect(resolve('../../lib/crosscheck/cifss-notes', from)).toEqual({
      kind: 'file',
      file: path.join(ROOT, 'lib', 'crosscheck', 'cifss-notes.ts'),
    });
    expect(resolve('react', from)).toEqual({ kind: 'external' });
  });

  it('the walk follows lib/ modules into a scraper (the comparison behind /about’s notes does reach one)', () => {
    const chain = bannedChain(path.join(ROOT, 'lib', 'crosscheck', 'cifss-crosscheck.ts'), ROOT, resolve);
    expect(chain?.[0]).toBe('lib/crosscheck/cifss-crosscheck.ts');
    expect(chain?.at(-1)).toMatch(/^lib\/(sources|crosscheck)\//);
  });

  it('no site module reaches build-only code', () => {
    const offenders = SITE_MODULES.flatMap((file) => {
      const chain = bannedChain(file, ROOT, resolve);
      return chain ? [chain.join(' → ')] : [];
    });
    expect(offenders).toEqual([]);
  });
});
