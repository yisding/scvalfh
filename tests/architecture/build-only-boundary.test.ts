/**
 * The build-only boundary: no module of the rendered site (app/, src/site/ and proxy.ts, the Worker's request-time
 * entry) reaches src/ingest/ through its runtime imports, directly or through any module between. The site renders the
 * committed data files; it never fetches, parses or assembles them, so a page that loads a scraper only means a build
 * that bundles, and type-checks, code the site never calls.
 *
 * tests/architecture/layers.test.ts bans the direct import; this one walks. The usual way back across is one value a
 * site module needs from a scraper (a URL root, a date helper, a note): give that value a home in src/catalog or
 * src/domain, as src/domain/results/cifss-notes.ts is, not an exception here.
 *
 * One walk over every site module, on the import graph tests/architecture/client-boundary.test.ts walks too
 * (tests/support/import-graph.ts); a failure lists each offending module with its chain.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../support/helpers';
import { SITE_ROOTS, bannedChain, modulesUnder, mustExist, repoPath, resolveFile, specifierBase, type Target } from '../support/import-graph';

/** The build-only layer: all of it, with no exception. */
const [BUILD_ONLY] = mustExist(['src/ingest']);

function resolve(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  const rel = repoPath(base, ROOT).replace(/\.(ts|tsx|js|mjs|jsx)$/, '');
  if (rel.startsWith(`${BUILD_ONLY}/`)) return { kind: 'banned', name: rel };
  const file = resolveFile(base);
  return file ? { kind: 'file', file } : { kind: 'external' };
}

/** The site's only request-time code: what the Worker runs that is not a page. */
const WORKER_ENTRY = path.join(ROOT, 'proxy.ts');

const SITE_MODULES = [...modulesUnder(SITE_ROOTS), WORKER_ENTRY];

describe('build-only boundary: no module of the site, nor proxy.ts, reaches src/ingest', () => {
  it('finds the site modules', () => {
    expect(SITE_MODULES.length).toBeGreaterThan(540);
    expect(existsSync(WORKER_ENTRY)).toBe(true);
    expect(SITE_MODULES).toContain(WORKER_ENTRY);
  });

  it('a specifier under src/ingest is banned, relative or @/; the rest of src/ is walked', () => {
    const from = path.join(ROOT, 'src/site/features/Leak.tsx');
    expect(resolve('../../ingest/sources/sblive/games', from)).toEqual({ kind: 'banned', name: 'src/ingest/sources/sblive/games' });
    expect(resolve('@/src/ingest/pipeline/run', from)).toEqual({ kind: 'banned', name: 'src/ingest/pipeline/run' });
    expect(resolve('@/src/ingest/sources/tm2sign/requests', from)).toEqual({ kind: 'banned', name: 'src/ingest/sources/tm2sign/requests' });
    expect(resolve('./src/ingest/sources/tm2sign/requests', WORKER_ENTRY)).toEqual({ kind: 'banned', name: 'src/ingest/sources/tm2sign/requests' });
    expect(resolve('../../ingest/official/official-schema.ts', from)).toEqual({ kind: 'banned', name: 'src/ingest/official/official-schema' });
    expect(resolve('../../ingest/crosscheck/backfill', from)).toEqual({ kind: 'banned', name: 'src/ingest/crosscheck/backfill' });
    expect(resolve('../../domain/results/cifss-notes', from)).toEqual({
      kind: 'file',
      file: path.join(ROOT, 'src', 'domain', 'results', 'cifss-notes.ts'),
    });
    expect(resolve('react', from)).toEqual({ kind: 'external' });
  });

  it('the walk follows a module into a scraper (the comparison behind /about’s notes does reach one)', () => {
    const chain = bannedChain(path.join(ROOT, 'src', 'ingest', 'crosscheck', 'cifss-crosscheck.ts'), ROOT, resolve);
    expect(chain?.[0]).toBe('src/ingest/crosscheck/cifss-crosscheck.ts');
    expect(chain?.at(-1)).toMatch(/^src\/ingest\/(sources|crosscheck)\//);
  });

  it('no site module reaches build-only code', () => {
    const offenders = SITE_MODULES.flatMap((file) => {
      const chain = bannedChain(file, ROOT, resolve);
      return chain ? [chain.join(' → ')] : [];
    });
    expect(offenders).toEqual([]);
  });
});
