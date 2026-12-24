/** scripts/checks/lib/worker-startup.ts: what a built Worker loads when it starts, which assert-budgets.ts holds to a line. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { largestStartupModules, startupModules, staticImports } from '../../scripts/checks/lib/worker-startup';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scvalfh-worker-startup-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

function bundle(files: Record<string, string>): string {
  const at = fs.mkdtempSync(path.join(dir, 'bundle-'));
  for (const [file, code] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(at, file)), { recursive: true });
    fs.writeFileSync(path.join(at, file), code);
  }
  return at;
}

describe('staticImports', () => {
  it('reads every form a bundler writes, minified or not, and no import()', () => {
    const code =
      'import{a as b,c}from"./a.js";import"./b.js";import*as d from"./c.js";import e from"./d.js";import f,{g}from"./e.js";' +
      'export{h}from"./f.js";export*from"./g.js";\nimport { i } from "../h.js";\n' +
      'import{readFileSync}from"node:fs";const j=()=>import("./lazy.js"),k=()=>import(`./lazier.js`),l="./text.js";export{b as default};';
    expect(staticImports(code)).toEqual(['./a.js', './b.js', './c.js', './d.js', './e.js', './f.js', './g.js', '../h.js']);
  });
});

describe('startupModules', () => {
  it('follows static imports from the entry, once each, and stops at an import()', () => {
    const at = bundle({
      'index.js': 'import{a}from"./x/entry.js";export default a;',
      'x/entry.js': 'import{b}from"./shared.js";import"./other.js";export const a=()=>import("./data.js");',
      'x/shared.js': 'import"./other.js";export const b=1;',
      'x/other.js': 'import"./shared.js";',
      'x/data.js': 'export const season="…";',
    });
    const modules = startupModules(at);
    expect(modules.map((m) => [m.file, m.importedBy])).toEqual([
      ['index.js', null],
      ['x/entry.js', 'index.js'],
      ['x/shared.js', 'x/entry.js'],
      ['x/other.js', 'x/entry.js'],
    ]);
    expect(modules[0]!.bytes).toBe(fs.statSync(path.join(at, 'index.js')).size);
  });

  it('names the largest modules with the way they are reached', () => {
    const at = bundle({ 'index.js': 'import"./a.js";', 'a.js': 'import"./data.js";', 'data.js': `export const d="${'x'.repeat(4096)}";` });
    expect(largestStartupModules(startupModules(at), 1)).toEqual(['4 KB data.js <- a.js <- index.js']);
  });

  it('refuses a bundle whose import is missing: the measure would be short', () => {
    expect(() => startupModules(bundle({ 'index.js': 'import"./gone.js";' }))).toThrow('index.js imports gone.js, which is not in the bundle');
  });
});
