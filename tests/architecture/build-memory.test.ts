/**
 * What keeps the build small (docs/development.md, "Build memory"): each of a build's processes loads the snapshot, so whatever loading
 * it leaves behind is there several times over.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { REPO } from '../support/helpers';
import { repoPath, resolveFile, runtimeImports, specifierBase } from '../support/import-graph';

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

/** How many of an Intl constructor's objects `run` makes. */
async function made(name: 'DateTimeFormat' | 'Collator', run: () => Promise<void>): Promise<number> {
  vi.resetModules();
  const spy = vi.spyOn(Intl, name);
  await run();
  return spy.mock.calls.length;
}

describe('one Intl object for every call', () => {
  it('src/core/dates.ts reads every instant with one formatter', async () => {
    const n = await made('DateTimeFormat', async () => {
      const { localDateKey } = await import('../../src/core/dates');
      for (let hour = 10; hour < 24; hour++) expect(localDateKey(`2026-09-29T${hour}:00:00.000Z`)).toBe('2026-09-29');
    });
    expect(n).toBe(1);
  });

  it('src/core/name-order.ts compares every pair with one collator', async () => {
    const n = await made('Collator', async () => {
      const { compareNames } = await import('../../src/core/name-order');
      expect(['UC Davis', 'stanford', 'Élan', 'Elon', 'elan'].sort(compareNames)).toEqual(['Élan', 'elan', 'Elon', 'stanford', 'UC Davis']);
    });
    expect(n).toBe(1);
  });
});

describe('next.config.ts, which every process of a build loads', () => {
  it('imports no data file', () => {
    const reached = new Set<string>();
    for (const stack = [path.join(REPO, 'next.config.ts')]; stack.length > 0; ) {
      const file = stack.pop()!;
      if (reached.has(file)) continue;
      reached.add(file);
      if (file.endsWith('.json')) continue;
      for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
        const base = specifierBase(spec, file, REPO);
        const target = base === null ? null : resolveFile(base);
        if (target !== null) stack.push(target);
      }
    }
    const files = [...reached].map((f) => repoPath(f, REPO));
    expect(files).toContain('src/catalog/sports/home-switch.ts');
    expect(files.filter((f) => f.startsWith('data/'))).toEqual([]);
  });
});
