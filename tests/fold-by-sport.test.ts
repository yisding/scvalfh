/**
 * scripts/lib/fold-by-sport.ts, the build-time fold of `bySport({ … })` to the build's own sport's value: what it
 * rewrites and what it leaves alone, and that every such call in the site's code is one it folds, so no sport's
 * Worker carries another sport's registry or league configs through a call it could not read.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { foldBySport } from '../scripts/lib/fold-by-sport';
import { REPO as ROOT } from './helpers';
import { sourceFiles } from './import-graph';

const ALL = `{ 'field-hockey': fh(), soccer: SOCCER, basketball: [1, 2], volleyball: { a: 1 }, 'val-soccer': 'val' }`;

describe('foldBySport', () => {
  it('replaces a call naming every sport with the build’s own value', () => {
    expect(foldBySport(`export const X = bySport(${ALL});`, 'soccer')).toBe('export const X = (SOCCER);');
    expect(foldBySport(`export const X = bySport(${ALL});`, 'field-hockey')).toBe('export const X = (fh());');
    expect(foldBySport(`export const X = bySport(${ALL});`, 'val-soccer')).toBe(`export const X = ('val');`);
    expect(foldBySport(`f(bySport(${ALL}), bySport(${ALL}))`, 'basketball')).toBe('f(([1, 2]), ([1, 2]))');
  });

  it('folds a call nested in the chosen value', () => {
    const inner = `{ 'field-hockey': 1, soccer: 2, basketball: 3, volleyball: 4, 'val-soccer': 5 }`;
    const outer = `{ 'field-hockey': 0, soccer: bySport(${inner}), basketball: 0, volleyball: 0, 'val-soccer': 0 }`;
    expect(foldBySport(`x = bySport(${outer});`, 'soccer')).toBe('x = ((2));');
  });

  it('leaves alone what it cannot read: a variable, a spread, a computed key, a missing or repeated sport, a second argument', () => {
    const cases = [
      'bySport(VALUES)',
      `bySport({ ...BASE, soccer: 1 })`,
      `bySport({ [K]: 1, soccer: 2, basketball: 3, volleyball: 4, 'val-soccer': 5 })`,
      `bySport({ 'field-hockey': 1, soccer: 2, basketball: 3, volleyball: 4 })`,
      `bySport({ 'field-hockey': 1, soccer: 2, basketball: 3, volleyball: 4, 'val-soccer': 5, soccer: 6 })`,
      `bySport({ 'field-hockey': 1, soccer: 2, basketball: 3, volleyball: 4, 'val-soccer': 5, extra: 6 })`,
      `bySport(${ALL}, 2)`,
      `other.bySport(${ALL})`,
    ];
    for (const code of cases) expect(foldBySport(code, 'soccer'), code).toBeNull();
  });

  it('folds every bySport call in app/, components/ and lib/ but SPORT_HOME’s (lib/sports/current.ts)', () => {
    const left: string[] = [];
    for (const file of [...sourceFiles(path.join(ROOT, 'app')), ...sourceFiles(path.join(ROOT, 'components')), ...sourceFiles(path.join(ROOT, 'lib'))]) {
      const src = readFileSync(file, 'utf8');
      if (!src.includes('bySport')) continue;
      const js = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText;
      const folded = foldBySport(js, 'soccer') ?? js;
      for (const m of folded.matchAll(/\bbySport\(([^)\n]{0,40})/g)) left.push(`${path.relative(ROOT, file)}: bySport(${m[1]}`);
    }
    expect(left).toEqual(['lib/sports/current.ts: bySport(values', 'lib/sports/current.ts: bySport(SPORT_HOMES']);
  });
});
