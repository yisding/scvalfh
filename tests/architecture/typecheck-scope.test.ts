/**
 * scripts/by-hand/typecheck-scope.mjs (`pnpm typecheck:scope`): the glob syntax it filters tsc's
 * diagnostics with, and how it splits `tsc --pretty false` output into one diagnostic per error.
 */

import { describe, expect, it } from 'vitest';

import { globToRegExp, parseDiagnostics } from '../../scripts/by-hand/typecheck-scope.mjs';

describe('globToRegExp', () => {
  it('reads ** as any number of segments, none included', () => {
    const re = globToRegExp('src/**/*.ts');
    expect(re.test('src/data.ts')).toBe(true);
    expect(re.test('src/ingest/pipeline/steps/official-step.ts')).toBe(true);
    expect(re.test('scripts/lib/data.ts')).toBe(false);
    expect(globToRegExp('tests/**').test('tests/site/words/plural.test.ts')).toBe(true);
  });

  it('keeps * and ? inside one segment', () => {
    expect(globToRegExp('scripts/*.ts').test('scripts/cli.ts')).toBe(true);
    expect(globToRegExp('scripts/*.ts').test('scripts/lib/x.ts')).toBe(false);
    expect(globToRegExp('src/dat?.ts').test('src/data.ts')).toBe(true);
    expect(globToRegExp('src/dat?.ts').test('src/dat/.ts')).toBe(false);
  });

  it('reads {a,b} as alternation, nested included, and an unbalanced brace literally', () => {
    const re = globToRegExp('{app,src/site/{ui,layout}}/**/*.tsx');
    expect(re.test('app/page.tsx')).toBe(true);
    expect(re.test('src/site/ui/PageHeader.tsx')).toBe(true);
    expect(re.test('src/site/features/teams/TeamHero.tsx')).toBe(false);
    expect(globToRegExp('a{b.ts').test('a{b.ts')).toBe(true);
  });

  it('escapes regex characters and anchors the whole path', () => {
    expect(globToRegExp('src/store/season/snapshot.ts').test('src/store/season/snapshotXts')).toBe(false);
    expect(globToRegExp('src/store/season/snapshot.ts').test('x/src/store/season/snapshot.ts')).toBe(false);
  });
});

describe('parseDiagnostics', () => {
  it('splits tsc output into diagnostics with their continuation lines, files relative to the repo', () => {
    const out = [
      "src/store/season/snapshot.ts(12,3): error TS2322: Type 'string' is not assignable to type 'number'.",
      "  The expected type comes from property 'n'.",
      "scripts/lib/cli.ts(1,1): error TS1005: ';' expected.",
      'error TS5083: Cannot read file tsconfig.base.json.',
      '',
    ].join('\n');
    expect(parseDiagnostics(out)).toEqual([
      {
        file: 'src/store/season/snapshot.ts',
        lines: [
          "src/store/season/snapshot.ts(12,3): error TS2322: Type 'string' is not assignable to type 'number'.",
          "  The expected type comes from property 'n'.",
        ],
      },
      { file: 'scripts/lib/cli.ts', lines: ["scripts/lib/cli.ts(1,1): error TS1005: ';' expected."] },
      { file: null, lines: ['error TS5083: Cannot read file tsconfig.base.json.'] },
    ]);
  });
});
