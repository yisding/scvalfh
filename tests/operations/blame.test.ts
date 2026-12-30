/**
 * scripts/refresh/blame.ts: a refresh is refused for a test that passes without it, and for no other. In a scratch
 * repository whose stand-in vitest fails while a data file says `bad`.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { commitAll, fakeCommands, fakeVitest, git, gitInit, put, runScriptFile, scratchDir } from '../support/shell';

const FILE = 'tests/data/file.test.ts';

function blame({ before = 'good', now, vitest = fakeVitest(FILE, 'grep -q bad data/file.json'), test = 'committed' }: { before?: string; now: string; vitest?: string; test?: 'committed' | 'new' }) {
  const root = scratchDir();
  const dir = path.join(root, 'repo');
  gitInit(dir);
  put(dir, 'data/file.json', before);
  if (test === 'committed') put(dir, FILE, 'a test');
  commitAll(dir, 'base');
  put(dir, 'data/file.json', now);
  put(dir, FILE, 'a test');
  const run = runScriptFile('scripts/refresh/blame.ts', ['HEAD', 'tests/data'], { cwd: dir, bin: fakeCommands(path.join(root, 'bin'), { pnpm: `echo "$*" >> "$CALLS"\n${vitest}` }) });
  return { ...run, trees: git(dir, 'worktree', 'list').split('\n').length, data: git(dir, 'diff', '--', 'data') };
}

describe('blame.ts', () => {
  it('passes with no second run when no test fails', () => {
    const run = blame({ now: 'better' });
    expect([run.status, run.calls.length]).toEqual([0, 1]);
  });

  it('refuses what breaks a test, and says which and why', () => {
    const run = blame({ now: 'bad' });
    expect(run.status).toBe(1);
    expect(run.stdout).toContain(`refused: the tests fail with them:\nrefused: ${FILE}: holds\nrefused:     AssertionError: it does not\n`);
  });

  it('passes a test that fails without it too, and warns that main is broken', () => {
    const run = blame({ before: 'bad already', now: 'bad still' });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain(`::warning title=main was broken before this refresh::${FILE}: holds`);
  });

  it('asks again only the files that failed, and leaves what was read, and no work tree, behind', () => {
    const run = blame({ now: 'bad' });
    expect(run.calls.map((call) => call.replace(/ --reporter=.*/, ''))).toEqual(['exec vitest run tests/data', `exec vitest run ${FILE}`]);
    expect([run.trees, run.data]).toEqual([1, expect.stringContaining('+bad')]);
  });

  it('refuses when the tests gave no answer', () => {
    expect(blame({ now: 'better', vitest: 'exit 1' }).stdout).toContain('refused: the tests did not run');
  });
});
