/**
 * scripts/build-watch-paths.ts, the record of each Worker's Cloudflare build watch paths, held to the code: a path a
 * Worker leaves out must be one its build never reads, or a push that changes only that path would leave the site
 * built from stale files.
 *
 * The build is walked from what it starts from (app/, components/, proxy.ts, next.config.ts and vite.config.ts) on
 * the import graph the boundary tests walk (tests/import-graph.ts). Two things are held:
 * - no module it reaches imports a file under a path every Worker leaves out (docs/, tests/, .github/, the root's
 *   Markdown);
 * - every module it reaches that imports a sport's data folder chooses by the literal `process.env.SCVAL_SPORT`,
 *   which each build replaces with its own sport, so a build renders its own folder only and the other four
 *   sports' folders can be left out.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { NOT_READ_BY_ANY_BUILD, WATCH_SPORTS, WORKER_NAMES, dataFolder, watchPaths } from '../scripts/build-watch-paths';
import { REPO as ROOT } from './helpers';
import { bannedChain, repoPath, resolveFile, runtimeImports, sourceFiles, specifierBase, type Target } from './import-graph';

/** What the build starts from. */
const ENTRIES = [
  ...sourceFiles(path.join(ROOT, 'app')),
  ...sourceFiles(path.join(ROOT, 'components')),
  ...['proxy.ts', 'next.config.ts', 'vite.config.ts'].map((f) => path.join(ROOT, f)),
].sort();

/** A watch path as a test of a repo-relative path: `dir/*` is the folder and everything under it. */
function matches(pattern: string, rel: string): boolean {
  return pattern.endsWith('/*') ? rel.startsWith(pattern.slice(0, -1)) : rel === pattern;
}

function resolveTo(spec: string, fromFile: string): string | null {
  const base = specifierBase(spec, fromFile, ROOT);
  return base === null ? null : resolveFile(base);
}

/** Every module the build reaches, by walking from the entries (a module once). */
function reachable(): string[] {
  const seen = new Set<string>();
  const stack = [...ENTRIES];
  while (stack.length > 0) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.(ts|tsx|js|mjs|jsx)$/.test(file)) continue;
    for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
      const target = resolveTo(spec, file);
      if (target && !seen.has(target)) stack.push(target);
    }
  }
  return [...seen].sort();
}

const REACHED = reachable();
const SPORT_FOLDER = new RegExp(`^(${WATCH_SPORTS.map(dataFolder).join('|')})/`);

describe('build watch paths (scripts/build-watch-paths.ts)', () => {
  it('names the Workers cloudflare.config.ts declares, each under its sport', () => {
    const config = readFileSync(path.join(ROOT, 'cloudflare.config.ts'), 'utf8');
    const block = /const WORKER_NAMES[^{]*\{([^}]*)\}/.exec(config)?.[1] ?? '';
    const declared = Object.fromEntries([...block.matchAll(/'?([\w-]+)'?:\s*'([\w-]+)'/g)].map((m) => [m[1], m[2]]));
    expect(declared).toEqual(WORKER_NAMES);
  });

  it('each Worker builds on everything but the shared exclusions and the other four sports’ data folders', () => {
    for (const sport of WATCH_SPORTS) {
      const { include, exclude } = watchPaths(sport);
      expect(include).toEqual(['*']);
      expect(exclude).toEqual([
        ...NOT_READ_BY_ANY_BUILD,
        ...WATCH_SPORTS.filter((s) => s !== sport).map((s) => `data/${s}/*`),
      ]);
      // Never its own folder, nor the data every build shares.
      expect(exclude.some((p) => matches(p, `${dataFolder(sport)}/snapshot.json`))).toBe(false);
      for (const shared of ['data/players.json', 'data/commitments.json', 'data/player-accounts.json']) {
        expect(exclude.some((p) => matches(p, shared))).toBe(false);
      }
    }
  });

  it('walks the build: the entries, lib/, the data files', () => {
    const rels = REACHED.map((f) => repoPath(f, ROOT));
    expect(ENTRIES.length).toBeGreaterThan(50);
    expect(rels).toContain('lib/sports/current.ts');
    expect(rels).toContain('data/commitments.json');
    for (const sport of WATCH_SPORTS) expect(rels.some((r) => r.startsWith(`${dataFolder(sport)}/`))).toBe(true);
  });

  it('no module the build reaches imports a path every Worker leaves out', () => {
    const classify = (spec: string, fromFile: string): Target => {
      const base = specifierBase(spec, fromFile, ROOT);
      if (base === null) return { kind: 'external' };
      const rel = repoPath(base, ROOT);
      if (NOT_READ_BY_ANY_BUILD.some((p) => matches(p, rel) || matches(p, rel.replace(/\.(ts|tsx|js|mjs|jsx|json)$/, '')))) {
        return { kind: 'banned', name: rel };
      }
      const file = resolveFile(base);
      return file ? { kind: 'file', file } : { kind: 'external' };
    };
    const offenders = ENTRIES.flatMap((file) => {
      const chain = bannedChain(file, ROOT, classify);
      return chain ? [chain.join(' → ')] : [];
    });
    expect(offenders).toEqual([]);
    // The rule itself: a test file or a doc would be caught.
    expect(classify('../tests/helpers', path.join(ROOT, 'lib', 'x.ts'))).toEqual({ kind: 'banned', name: 'tests/helpers' });
    expect(classify('@/docs/notes.json', path.join(ROOT, 'app', 'x.ts'))).toEqual({ kind: 'banned', name: 'docs/notes.json' });
  });

  it('a module that imports a sport’s data folder chooses by the literal process.env.SCVAL_SPORT', () => {
    const importers = new Map<string, Set<string>>();
    for (const file of REACHED) {
      if (!/\.(ts|tsx|js|mjs|jsx)$/.test(file)) continue;
      for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
        const target = resolveTo(spec, file);
        const rel = target ? repoPath(target, ROOT) : '';
        const folder = SPORT_FOLDER.exec(rel)?.[1];
        if (folder) importers.set(repoPath(file, ROOT), (importers.get(repoPath(file, ROOT)) ?? new Set()).add(folder));
      }
    }
    expect(importers.size).toBeGreaterThan(10);
    const unchosen = [...importers.keys()].filter((rel) => !readFileSync(path.join(ROOT, rel), 'utf8').includes('process.env.SCVAL_SPORT'));
    expect(unchosen).toEqual([]);
  });
});
