/**
 * What ci.yml's own steps must do: the one with shell of its own, run in a scratch repository with a stand-in for pnpm.
 */
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { commitAll, fakeCommands, git, gitInit, put, runShell, scratchDir } from '../../support/shell';
import { readWorkflow, runBlock, stepBody, uncommented } from '../../support/workflow';

const ci = readWorkflow('ci.yml');

describe('ci.yml', () => {
  it('checks each pull request for a stale citation stored for a tie the same change wrote, against the base branch', () => {
    const step = stepBody(ci, 'Stale citations');
    expect(step).toContain("if: github.base_ref != ''");
    expect(runBlock(step)).toContain('pnpm -s stale-citations-check --base "$base" --github');
    // The base: the merge commit's first parent when HEAD is one, else the base branch's tip. Run on a shallow merge
    // commit.
    const dir = scratchDir();
    const origin = path.join(dir, 'origin');
    gitInit(origin);
    git(origin, 'config', 'uploadpack.allowReachableSHA1InWant', 'true');
    put(origin, 'a', '1');
    commitAll(origin, 'base');
    const mergeBase = git(origin, 'rev-parse', 'HEAD');
    git(origin, 'checkout', '-qb', 'pr');
    put(origin, 'b', '1');
    commitAll(origin, 'pr');
    git(origin, 'checkout', '-q', '--detach', mergeBase);
    git(origin, 'merge', '-q', '--no-ff', '-m', 'merge', 'pr');
    git(origin, 'update-ref', 'refs/pull/1/merge', 'HEAD');
    git(origin, 'checkout', '-q', 'main');
    // main moves on after the merge commit was made: its tip is not the base.
    put(origin, 'a', '2');
    commitAll(origin, 'later on main');
    const clone = path.join(dir, 'clone');
    gitInit(clone);
    git(clone, 'fetch', '-q', '--depth=1', `file://${origin}`, 'refs/pull/1/merge');
    git(clone, 'checkout', '-q', 'FETCH_HEAD');
    git(clone, 'remote', 'add', 'origin', `file://${origin}`);
    const bin = fakeCommands(path.join(dir, 'bin'), { pnpm: 'echo "pnpm $*"; git cat-file -t "$4" >/dev/null && echo "base present"' });
    const r = runShell(runBlock(step), { cwd: clone, bin, env: { BASE_REF: 'main' } });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain(`pnpm -s stale-citations-check --base ${mergeBase} --github`);
    expect(r.stdout).toContain('base present');
    expect(uncommented(step)).not.toMatch(/continue-on-error/);
    expect(ci.indexOf('- name: Stale citations')).toBeGreaterThan(ci.indexOf('- name: Roster drift'));
  });
});
