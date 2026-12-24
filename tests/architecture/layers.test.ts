/**
 * The shape of src/ (architecture.config.mjs, docs/ARCHITECTURE.md): every import in the repo points down the list of
 * layers, no two folders import each other, and inside src/site no two modules do. Type imports count, because a type
 * names a dependency as much as a value does. Every rule reads the real import graph; a failure prints the edges to cut.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { BANS, DATA_READERS, LAYERS, SITE_LAYERS, folderOf, importProblem } from '../../architecture.config.mjs';
import { REPO } from '../support/helpers';
import { mustExist, repoPath, resolveFile } from '../support/import-graph';

const ROOTS = LAYERS.map((l) => l.path);

const files = ROOTS.flatMap((root) =>
  (readdirSync(path.join(REPO, root), { recursive: true }) as string[])
    .filter((f) => /\.(ts|tsx|mts|mjs)$/.test(f) && !f.startsWith('fixtures'))
    .map((f) => `${root}/${f.split(path.sep).join('/')}`),
);

/** Every relative import in the repo, type imports and `import()` included, as `[from, to]` repo paths. */
const edges: Array<readonly [string, string]> = files.flatMap((from) =>
  ts
    .preProcessFile(readFileSync(path.join(REPO, from), 'utf8'), true, true)
    .importedFiles.filter((i) => i.fileName.startsWith('.'))
    .flatMap((i) => {
      const base = path.resolve(REPO, path.dirname(from), i.fileName);
      const to = resolveFile(base) ?? resolveFile(`${base}.d.ts`);
      return to === null ? [] : [[from, repoPath(to, REPO)] as const];
    }),
);

/** The groups of folders that import each other, directly or in a ring (Tarjan's strongly connected components). */
function cycles(graph: ReadonlyMap<string, ReadonlySet<string>>): string[][] {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const out: string[][] = [];
  const visit = (node: string) => {
    index.set(node, index.size);
    low.set(node, index.get(node)!);
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      if (!index.has(next)) visit(next);
      if (stack.includes(next)) low.set(node, Math.min(low.get(node)!, low.get(next)!));
    }
    if (low.get(node) !== index.get(node)) return;
    const ring = stack.splice(stack.indexOf(node));
    if (ring.length > 1) out.push(ring.sort());
  };
  for (const node of graph.keys()) if (!index.has(node)) visit(node);
  return out;
}

describe('the layers of src/', () => {
  it('reads the whole repo', () => {
    expect(files.length).toBeGreaterThan(1000);
    expect(edges.length).toBeGreaterThan(5000);
  });

  it('every path the table names exists, and every folder of src/ is a layer', () => {
    mustExist([...ROOTS, ...SITE_LAYERS.flat(), ...DATA_READERS, ...BANS.flatMap((b) => [...b.from, ...b.to, ...(b.except ?? [])])]);
    expect(readdirSync(path.join(REPO, 'src')).sort()).toEqual(ROOTS.filter((r) => r.startsWith('src/')).map((r) => r.slice(4)).sort());
    expect(readdirSync(path.join(REPO, 'src/site')).sort()).toEqual(SITE_LAYERS.flat().map((r) => r.slice('src/site/'.length)).sort());
    for (const gone of ['lib', 'components']) expect(existsSync(path.join(REPO, gone)), gone).toBe(false);
  });

  it('no import points up, or crosses a ban', () => {
    const wrong = edges.flatMap(([from, to]) => {
      const why = importProblem(from, to);
      return why ? [`${from} → ${to}: ${why}`] : [];
    });
    expect(wrong).toEqual([]);
  });

  it('no two folders import each other, directly or in a ring', () => {
    const graph = new Map<string, Set<string>>();
    const between = new Map<string, string>();
    for (const [from, to] of edges) {
      const [a, b] = [folderOf(from), folderOf(to)];
      if (a === b || !a.startsWith('src/') || !b.startsWith('src/')) continue;
      if (!graph.has(a)) graph.set(a, new Set());
      graph.get(a)!.add(b);
      between.set(`${a} → ${b}`, `${from} → ${to}`);
    }
    expect(graph.size).toBeGreaterThan(40);
    const rings = cycles(graph).map((ring) => ring.flatMap((a) => ring.flatMap((b) => between.get(`${a} → ${b}`) ?? [])));
    expect(rings).toEqual([]);
  });

  /** Modules whose ring is known and still to be cut: a file leaves this list in the change that cuts it. */
  const RING_LEFT = ['src/site/features/tournaments/event/qualify-view.ts'];

  it('no two modules of src/site import each other, directly or in a ring', () => {
    mustExist(RING_LEFT);
    const graph = new Map<string, Set<string>>();
    for (const [from, to] of edges) {
      if (from === to || !from.startsWith('src/site/') || !to.startsWith('src/site/')) continue;
      if (!graph.has(from)) graph.set(from, new Set());
      graph.get(from)!.add(to);
    }
    expect(graph.size).toBeGreaterThan(300);
    const rings = cycles(graph);
    expect(rings.filter((ring) => !ring.some((file) => RING_LEFT.includes(file)))).toEqual([]);
    expect(RING_LEFT.filter((file) => !rings.some((ring) => ring.includes(file))), 'no ring any more: take it off the list').toEqual([]);
  });

  it('finds a ring when there is one', () => {
    expect(cycles(new Map([['a', new Set(['b'])], ['b', new Set(['c'])], ['c', new Set(['a', 'd'])], ['d', new Set<string>()]]))).toEqual([['a', 'b', 'c']]);
  });
});
