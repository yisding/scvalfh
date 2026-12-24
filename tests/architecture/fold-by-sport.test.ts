/**
 * scripts/bundler/fold-by-sport.ts, the build-time fold of `bySport({ … })` to the build's own sport's value: what it
 * rewrites and what it leaves alone, and that every such call in the site's code is one it folds, so no sport's
 * Worker carries another sport's registry or league configs through a call it could not read.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { DECLARATION_ONLY, foldBySport, foldBySportPlugin, otherSportsTeamsIn, whereabouts } from '../../scripts/bundler/fold-by-sport';
import { SPORT_IDS } from '../../src/catalog/sports/current';
import { REPO as ROOT } from '../support/helpers';
import { SRC_ROOTS, modulesUnder, mustExist, repoPath } from '../support/import-graph';

const ALL = `{ 'field-hockey': fh(), soccer: SOCCER, basketball: [1, 2], volleyball: { a: 1 }, 'val-soccer': 'val' }`;
/** The import that makes `bySport` the one this fold reads. */
const IMPORT = `import { bySport } from '../sports/current';\n`;

describe('foldBySport', () => {
  it('replaces a call naming every sport with the build’s own value', () => {
    const values = { 'field-hockey': 'fh()', soccer: 'SOCCER', basketball: '[1, 2]', volleyball: '{ a: 1 }', 'val-soccer': `'val'` };
    for (const sport of SPORT_IDS) {
      expect(foldBySport(`${IMPORT}export const X = bySport(${ALL});`, sport)).toBe(`${IMPORT}export const X = (${values[sport]});`);
    }
    expect(foldBySport(`${IMPORT}f(bySport(${ALL}), bySport(${ALL}))`, 'basketball')).toBe(`${IMPORT}f(([1, 2]), ([1, 2]))`);
  });

  it('folds only the bySport of src/catalog/sports/current: imported under any name, or where it is defined', () => {
    expect(foldBySport(`import { bySport as pick } from '@/src/catalog/sports/current';\nx = pick(${ALL});`, 'soccer')).toBe(
      `import { bySport as pick } from '@/src/catalog/sports/current';\nx = (SOCCER);`,
    );
    expect(foldBySport(`export function bySport(v) { return v[SPORT_ID]; }\nx = bySport(${ALL});`, 'soccer', { definesBySport: true })).toBe(
      'export function bySport(v) { return v[SPORT_ID]; }\nx = (SOCCER);',
    );
    for (const code of [
      `x = bySport(${ALL});`,
      `import { bySport } from './elsewhere';\nx = bySport(${ALL});`,
      `import { bySport as pick } from '../sports/current';\nx = bySport(${ALL});`,
    ]) {
      expect(foldBySport(code, 'soccer'), code).toBeNull();
    }
  });

  it('refuses TypeScript, whose type arguments would hide a call, but not a comment that shows one', () => {
    expect(() => foldBySport(`${IMPORT}x = bySport<number>(${ALL});`, 'soccer')).toThrow(/type arguments/);
    expect(foldBySport(`${IMPORT}/** e.g. \`bySport<number>({ … })\` */\nx = bySport(${ALL});`, 'soccer')).toBe(
      `${IMPORT}/** e.g. \`bySport<number>({ … })\` */\nx = (SOCCER);`,
    );
  });

  it('folds a call nested in the chosen value', () => {
    const inner = `{ 'field-hockey': 1, soccer: 2, basketball: 3, volleyball: 4, 'val-soccer': 5 }`;
    const outer = `{ 'field-hockey': 0, soccer: bySport(${inner}), basketball: 0, volleyball: 0, 'val-soccer': 0 }`;
    expect(foldBySport(`${IMPORT}x = bySport(${outer});`, 'soccer')).toBe(`${IMPORT}x = ((2));`);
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
    for (const code of cases) expect(foldBySport(IMPORT + code, 'soccer'), code).toBeNull();
  });

  it('folds every bySport call in app/ and src/ but SPORT_HOME’s (src/catalog/sports/home-switch.ts)', () => {
    const left: string[] = [];
    for (const file of modulesUnder(SRC_ROOTS)) {
      const src = readFileSync(file, 'utf8');
      if (!src.includes('bySport')) continue;
      const js = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText;
      const folded = foldBySport(js, 'soccer', whereabouts(repoPath(file, ROOT))) ?? js;
      for (const m of folded.matchAll(/\bbySport\(([^)\n]{0,40})/g)) left.push(`${path.relative(ROOT, file)}: bySport(${m[1]}`);
    }
    expect(left).toEqual(['src/catalog/sports/current.ts: bySport(values', 'src/catalog/sports/home-switch.ts: bySport(SPORT_HOMES']);
  });

  it('names the other sports’ registry teams a Worker’s text holds, by their si.com slug as a whole string', () => {
    const seeds = Object.fromEntries(SPORT_IDS.map((id) => [id, []])) as unknown as Parameters<typeof otherSportsTeamsIn>[2];
    Object.assign(seeds, {
      soccer: [{ id: 'a', sbliveSlug: '1-homestead-mustangs' }, { id: 'shared', sbliveSlug: '3-shared' }],
      volleyball: [{ id: 'shared', sbliveSlug: '3-shared' }],
      basketball: [{ id: 'b', sbliveSlug: '2-homestead-mustangs' }],
    });
    const text = 'x=`1-homestead-mustangs`;y="https://si.com/teams/2-homestead-mustangs/games";z=`3-shared`';
    expect(otherSportsTeamsIn(text, 'volleyball', seeds)).toEqual(['soccer a (1-homestead-mustangs)']);
    expect(otherSportsTeamsIn(text, 'soccer', seeds)).toEqual([]);
    // A slug two other sports share is one team found, not two.
    expect(otherSportsTeamsIn(text, 'basketball', seeds)).toEqual(['soccer a (1-homestead-mustangs)', 'soccer shared (3-shared)']);
  });
});

describe('foldBySportPlugin', () => {
  type Handler = (code: string, id: string) => { code: string; moduleSideEffects?: boolean } | null;
  const plugin = (sport: Parameters<typeof foldBySportPlugin>[0]) => {
    const p = foldBySportPlugin(sport);
    (p.configResolved as (c: { root: string }) => void)({ root: ROOT });
    return (p.transform as { handler: Handler }).handler;
  };

  it('refuses a sport that is not one', () => {
    expect(() => foldBySportPlugin('hockey' as never)).toThrow(/unknown sport 'hockey'/);
  });

  it('folds src/catalog/sports/current.ts’s own calls, its neighbour’s and an importer’s, by path under the root', () => {
    const run = plugin('volleyball');
    const own = run(`export function bySport(v) { return v[SPORT_ID]; }\nexport const X = bySport(${ALL});`, path.join(ROOT, 'src', 'catalog', 'sports', 'current.ts'));
    expect(own?.code).toContain('export const X = ({ a: 1 });');
    expect(run(`${IMPORT}x = bySport(${ALL});`, path.join(ROOT, 'src', 'catalog', 'teams', 'teams.ts'))?.code).toContain('x = ({ a: 1 });');
    const beside = `import { bySport } from './current';\nx = bySport(${ALL});`;
    expect(run(beside, path.join(ROOT, 'src', 'catalog', 'sports', 'features.ts'))?.code).toContain('x = ({ a: 1 });');
    expect(run(beside, path.join(ROOT, 'src', 'other', 'features.ts'))).toBeNull();
    // Elsewhere, a module of that name is not src/catalog/sports/current.ts.
    expect(run(`export function bySport(v) { return v; }\nx = bySport(${ALL});`, path.join(ROOT, 'src/other/current.ts'))).toBeNull();
    expect(run(`${IMPORT}x = bySport(${ALL});`, path.join(ROOT, 'node_modules/x/src/teams.ts'))).toBeNull();
    expect(run(`${IMPORT}x = bySport(${ALL});`, path.join(path.dirname(ROOT), 'elsewhere/src/teams.ts'))).toBeNull();
  });

  it('declares the registry, league-config and one-sport tables’ modules free of side effects, and nothing else', () => {
    const run = plugin('soccer');
    expect(run('export const A = 1;', path.join(ROOT, 'src', 'catalog', 'teams', 'registry', 'soccer', 'pal.ts'))?.moduleSideEffects).toBe(false);
    expect(run('export const A = 1;', path.join(ROOT, 'src', 'catalog', 'leagues', 'config', 'sections.ts'))?.moduleSideEffects).toBe(false);
    expect(run('export const A = 1;', path.join(ROOT, 'src', 'domain', 'corrections', 'basketball.ts'))?.moduleSideEffects).toBe(false);
    expect(run('export const A = 1;', path.join(ROOT, 'src', 'domain', 'corrections', 'ledger.ts'))).toBeNull();
    expect(run('export const A = 1;', path.join(ROOT, 'src', 'catalog', 'teams', 'teams.ts'))).toBeNull();
  });
});

/**
 * scripts/bundler/fold-by-sport.ts DECLARATION_ONLY declares these modules free of side effects to the bundler, so one
 * whose exports nothing uses is dropped whole. That is safe only while each does nothing at load but declare: no
 * top-level statement but imports, declarations and exports, and no import for its side effects alone.
 */
describe('the modules the bundler may drop only declare', () => {
  const files = DECLARATION_ONLY.flatMap((where) => (where.endsWith('.ts') ? mustExist([where]).map((f) => path.join(ROOT, f)) : modulesUnder([where])));

  it('finds the modules', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('have no top-level statement but declarations, and no side-effect import', () => {
    const declaring = new Set([
      ts.SyntaxKind.ImportDeclaration, ts.SyntaxKind.ExportDeclaration, ts.SyntaxKind.ExportAssignment,
      ts.SyntaxKind.VariableStatement, ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.ClassDeclaration,
      ts.SyntaxKind.InterfaceDeclaration, ts.SyntaxKind.TypeAliasDeclaration, ts.SyntaxKind.EnumDeclaration,
    ]);
    const bad: string[] = [];
    for (const file of files) {
      const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true);
      for (const stmt of sf.statements) {
        const where = `${path.relative(ROOT, file)}:${sf.getLineAndCharacterOfPosition(stmt.getStart()).line + 1}`;
        if (!declaring.has(stmt.kind)) bad.push(`${where} ${ts.SyntaxKind[stmt.kind]}`);
        else if (ts.isImportDeclaration(stmt) && !stmt.importClause) bad.push(`${where} side-effect import`);
      }
    }
    expect(bad).toEqual([]);
  });
});
