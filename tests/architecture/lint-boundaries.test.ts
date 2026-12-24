/**
 * eslint reports a wrong import where it is written (eslint.config.mjs, `architecture/layers`). This lints one-line
 * snippets as if they lived at a given path (nothing is written), because a rule that matches no file, or that reads a
 * path wrongly, is silent. tests/architecture/layers.test.ts judges every import the repo really has, by the same
 * table.
 */
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const eslint = new ESLint({ cwd: REPO });

async function problems(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(`${code}\n`, { filePath });
  return result.messages.filter((m) => m.ruleId === 'architecture/layers').map((m) => m.message);
}

describe('the architecture/layers rule', () => {
  it.each([
    ['a layer above', `import x from '../../store/season/snapshot';`, 'src/domain/results/x.ts', /src\/domain sits below src\/store/],
    ['the site', `import x from '../../site/ui/PageHeader';`, 'src/ingest/sources/x.ts', /src\/ingest sits below src\/site/],
    ['the site, from the store', `import x from '../../site/ui/PageHeader';`, 'src/store/season/x.ts', /src\/store sits below src\/site/],
    ['the build-only layer, from a component', `import x from '../../../ingest/pipeline/run';`, 'src/site/features/teams/x.ts', /never builds it/],
    ['the build-only layer, from a route', `import x from '../../src/ingest/claims/types';`, 'app/teams/page.tsx', /never builds it/],
    ['the store, from a refresh', `import x from '../../store/season/snapshot';`, 'src/ingest/claims/x.ts', /crash on the very file/],
    ['a data file, from outside the store', `import x from '../../../data/soccer/clubs.json';`, 'src/domain/clubs/x.ts', /ask src\/store for it/],
    ['the pipeline, from a source', `import x from '../pipeline/contract';`, 'src/ingest/sources/x.ts', /knows nothing of what is done with it/],
    ['the pipeline, from a cross-check', `import x from '../pipeline/run';`, 'src/ingest/crosscheck/x.ts', /feed the pipeline/],
    ['the claims, from the modules they call', `import x from '../claims/store';`, 'src/ingest/official/x.ts', /feed the pipeline/],
    ['the pipeline, from the claims', `import x from '../pipeline/run';`, 'src/ingest/claims/x.ts', /share only its contract/],
    ['a feature, from a shared part', `import x from '../../features/teams/team-view';`, 'src/site/shared/games/x.ts', /src\/site\/shared sits below src\/site\/features/],
    ['tests, from a script', `import x from '../../tests/support/helpers';`, 'scripts/checks/x.ts', /scripts sits below tests/],
    ['a route, from a script', `import x from '../../app/page';`, 'scripts/checks/x.ts', /not the route modules/],
  ])('refuses %s', async (_what, code, file, message) => {
    const found = await problems(code, file);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(message);
  });

  it.each([
    ['a type import', `import type { X } from '../../store/season/snapshot';`],
    ['a re-export', `export { x } from '../../store/season/snapshot';`],
    ['an export of everything', `export * from '../../store/season/snapshot';`],
    ['a dynamic import', `await import('../../store/season/snapshot');`],
    ['an import() type', `export type X = import('../../store/season/snapshot').X;`],
  ])('sees %s', async (_what, code) => {
    expect(await problems(code, 'src/domain/results/x.ts')).toHaveLength(1);
  });

  it.each([
    ['its own layer', `import x from '../games/classify';`, 'src/domain/results/x.ts'],
    ['a layer below', `import x from '../../domain/results/result';`, 'src/store/season/x.ts'],
    ['the one store module a refresh reads', `import x from '../../store/postseason/sds-brackets-file';`, 'src/ingest/claims/x.ts'],
    ['the pipeline’s contract, from the claims', `import x from '../pipeline/contract';`, 'src/ingest/claims/x.ts'],
    ['the claims, from the pipeline', `import x from '../claims/store';`, 'src/ingest/pipeline/x.ts'],
    ['a package', `import x from 'zod';`, 'src/core/x.ts'],
  ])('allows %s', async (_what, code, file) => {
    expect(await problems(code, file)).toEqual([]);
  });

  it('refuses the @/ alias anywhere', async () => {
    expect(await problems(`import x from '@/src/core/dates';`, 'src/site/ui/x.ts')).toEqual(['import by relative path, not through @/']);
  });
});

describe('Intl objects are shared (eslint.config.mjs)', () => {
  const fires = async (code: string, filePath: string): Promise<boolean> => {
    const [result] = await eslint.lintText(`${code}\n`, { filePath });
    return result.messages.some((m) => m.ruleId === 'no-restricted-syntax');
  };

  it('refuses localeCompare with options, and allows it without', async () => {
    expect(await fires(`export const by = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });`, 'src/domain/x.ts')).toBe(true);
    expect(await fires(`export const by = (a: string, b: string) => a.localeCompare(b, 'en');`, 'src/domain/x.ts')).toBe(false);
  });

  it('refuses an Intl object made per call, and allows one of the module or kept from the first call', async () => {
    expect(await fires(`export const day = (at: Date) => new Intl.DateTimeFormat('en-US').format(at);`, 'src/site/ui/x.ts')).toBe(true);
    expect(await fires(`export function day(at: Date) { const f = new Intl.DateTimeFormat('en-US'); return f.format(at); }`, 'app/x/page.tsx')).toBe(true);
    expect(await fires(`const DAY = new Intl.DateTimeFormat('en-US');\nexport const day = (at: Date) => DAY.format(at);`, 'src/domain/x.ts')).toBe(false);
    expect(await fires(`let f: Intl.DateTimeFormat | undefined;\nexport const day = (at: Date) => (f ??= new Intl.DateTimeFormat('en-US')).format(at);`, 'src/domain/x.ts')).toBe(false);
  });
});
