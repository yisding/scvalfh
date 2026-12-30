/**
 * The tests a refresh answers for: the ones that fail with what it read and pass without it. A test that fails either way
 * was broken by a merge. A refresh it held up would cost the site its scores until somebody looked, and in December 2026
 * that took two days.
 *
 *   tsx scripts/refresh/blame.ts <commit before the refresh> [<test file or folder>...]     (none is the whole suite)
 *
 * Exits 1 when the refresh is to blame, with a line that starts `refused:` for each test.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { annotate } from '../lib/annotate';
import { runCliIfMain } from '../lib/cli';
import { git } from '../lib/git';

/** What failed, by test file: each test's full name (the file's own, when it did not load) and why. */
type Failures = Map<string, Map<string, string>>;

interface Report {
  testResults: { name: string; status: string; message: string; assertionResults: { fullName: string; status: string; failureMessages: string[] }[] }[];
}

const firstLine = (text = '') => text.trim().split('\n')[0]!;

/** Runs the tests in the tree at `cwd`. Throws when they gave no result: they were stopped, or did not start. */
function failures(cwd: string, tests: readonly string[], minutes: number): Failures {
  const scratch = mkdtempSync(path.join(tmpdir(), 'blame-'));
  try {
    const report = path.join(scratch, 'report.json');
    const args = ['exec', 'vitest', 'run', ...tests, '--reporter=default', '--reporter=json', `--outputFile.json=${report}`];
    console.log(`$ pnpm ${args.join(' ')}`);
    const { status, signal } = spawnSync('pnpm', args, { cwd, stdio: 'inherit', timeout: minutes * 60_000 });
    if (signal !== null) throw new Error(`the tests did not finish in ${minutes} minutes`);
    if (!existsSync(report)) throw new Error('the tests did not run');

    const failed: Failures = new Map();
    for (const file of (JSON.parse(readFileSync(report, 'utf8')) as Report).testResults) {
      if (file.status !== 'failed') continue;
      const name = path.relative(cwd, file.name);
      const tests = file.assertionResults.filter((test) => test.status === 'failed').map((test) => [test.fullName, firstLine(test.failureMessages[0])] as const);
      failed.set(name, new Map(tests.length > 0 ? tests : [[name, firstLine(file.message)]]));
    }
    if (status !== 0 && failed.size === 0) throw new Error('the tests failed, and none of them says why');
    return failed;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** The same in the tree as `commit` has it, beside this one. */
function failuresAt(commit: string, tests: readonly string[], minutes: number): Failures {
  const tree = mkdtempSync(path.join(tmpdir(), 'before-'));
  git('worktree', 'add', '--quiet', '--detach', tree, commit);
  try {
    symlinkSync(path.resolve('node_modules'), path.join(tree, 'node_modules'));
    return failures(tree, tests, minutes);
  } finally {
    git('worktree', 'remove', '--force', tree);
  }
}

/**
 * A check of what a refresh read, on top of `before`: null when it breaks none of the tests, or which it breaks. It can be
 * asked again after some of it was put back.
 */
export function breaks(before: string, tests: readonly string[], minutes = 8): () => string | null {
  // A test file fails as it does at `before` however often this is asked.
  const known: Failures = new Map();
  return () => {
    try {
      const now = failures(process.cwd(), tests, minutes);
      const unknown = [...now.keys()].filter((file) => !known.has(file));
      if (unknown.length > 0) {
        console.log('do they fail without what this run read?');
        const then = failuresAt(before, unknown.filter((file) => existsAt(before, file)), minutes);
        for (const file of unknown) known.set(file, then.get(file) ?? new Map());
      }
      const all = [...now].flatMap(([file, failed]) => [...failed].map(([name, why]) => ({ file, name, why, old: known.get(file)!.has(name) })));
      const old = all.filter((test) => test.old);
      if (old.length > 0) annotate('warning', 'main was broken before this refresh', old.map(({ file, name }) => `${file}: ${name}`).join('\n'));
      const blamed = all.filter((test) => !test.old);
      if (blamed.length === 0) return null;
      return ['the tests fail with them:', ...blamed.slice(0, 30).map(({ file, name, why }) => `${file}: ${name}\n    ${why}`)].join('\n');
    } catch (error) {
      return (error as Error).message;
    }
  };
}

const existsAt = (commit: string, file: string) => spawnSync('git', ['cat-file', '-e', `${commit}:${file}`]).status === 0;

export function main([before, ...tests]: readonly string[]): number {
  if (!before) throw new Error('usage: blame.ts <commit> [<test>...]');
  const refusal = breaks(before, tests)();
  if (refusal === null) return 0;
  for (const line of refusal.split('\n')) console.log(`refused: ${line}`);
  return 1;
}

runCliIfMain(import.meta.url, main);
