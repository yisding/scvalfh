/**
 * scripts/refresh/push.sh: a refresh's one commit, pushed over whatever was pushed meanwhile, against a remote of the
 * test's own; and scripts/refresh/season/recheck.ts, the season refreshes' check between the rebase and the push.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { heldBack, seasonRepo, SOCCER } from '../support/season-repo';
import { commitAll, fakeCommands, git, gitInit, gitUser, put, realCommand, runScriptFile, scratchDir } from '../support/shell';

/** A repository `dir` with a remote it has pushed `main` to, and `meanwhile`, which has someone else push a file there. */
function withRemote(dir: string) {
  const root = scratchDir();
  const remote = path.join(root, 'remote.git');
  const other = path.join(root, 'other');
  git(root, 'init', '-q', '--bare', '-b', 'main', remote);
  git(dir, 'remote', 'add', 'origin', remote);
  git(dir, 'push', '-q', 'origin', 'main');
  git(root, 'clone', '-q', remote, other);
  gitUser(other);
  return {
    meanwhile: (file: string, text: string) => {
      put(other, file, text);
      commitAll(other, 'meanwhile');
      git(other, 'push', '-q', 'origin', 'main');
    },
    onMain: (file: string) => git(remote, 'show', `main:${file}`),
    log: () => git(remote, 'log', '--format=%s', 'main').split('\n'),
  };
}

describe('scripts/refresh/push.sh', () => {
  /** A run that committed `scores`. */
  function refreshed() {
    const dir = path.join(scratchDir(), 'repo');
    gitInit(dir);
    put(dir, 'scores', 'old\n');
    commitAll(dir, 'base');
    const remote = withRemote(dir);
    put(dir, 'scores', 'new\n');
    commitAll(dir, 'refresh');
    const push = (args: string[] = [], bin?: string) => runScriptFile('scripts/refresh/push.sh', args, { cwd: dir, bin, env: { GITHUB_REF_NAME: 'main', PUSH_WAIT: '0' } });
    return { dir, push, ...remote };
  }

  it('pushes the commit, and has nothing to check when nobody else pushed', () => {
    const { push, log } = refreshed();
    expect(push(['false']).status).toBe(0);
    expect(log()).toEqual(['refresh', 'base']);
  });

  it('puts it on top of what was pushed meanwhile, once the check passed, which is told what it stood on', () => {
    const { dir, push, log, meanwhile } = refreshed();
    const stoodOn = git(dir, 'rev-parse', 'HEAD~1');
    meanwhile('notes', 'a person wrote this\n');
    const run = push(['bash', '-c', 'echo "$*" >> "$CALLS"', 'check', 'soccer']);
    expect([run.status, run.calls, log()]).toEqual([0, [`soccer ${stoodOn}`], ['refresh', 'meanwhile', 'base']]);
  });

  it('pushes nothing when the check fails', () => {
    const { push, log, meanwhile } = refreshed();
    meanwhile('notes', 'a person wrote this\n');
    expect([push(['false']).status, log()]).toEqual([1, ['meanwhile', 'base']]);
  });

  it('pushes no commit that the check emptied, nor one main already has', () => {
    const emptied = refreshed();
    emptied.meanwhile('notes', 'a person wrote this\n');
    const undo = 'git checkout -q HEAD~1 -- scores && git commit -q --amend --no-edit --allow-empty';
    expect([emptied.push(['bash', '-c', undo]).status, emptied.log()]).toEqual([0, ['meanwhile', 'base']]);

    const same = refreshed();
    same.meanwhile('scores', 'new\n');
    expect([same.push().status, same.log()]).toEqual([0, ['meanwhile', 'base']]);
  });

  it('tries again when someone pushes between its pull and its push, and gives up after three', () => {
    /** A git whose first `times` pushes are refused. */
    const refusing = (times: number) =>
      fakeCommands(scratchDir(), {
        git: `if [ "$1" = push ]; then echo push >> "$CALLS"; [ "$(grep -c . "$CALLS")" -le ${times} ] && exit 1; fi\nexec ${realCommand('git')} "$@"`,
      });
    const once = refreshed();
    expect([once.push([], refusing(1)).status, once.log()]).toEqual([0, ['refresh', 'base']]);
    const never = refreshed();
    const run = never.push([], refusing(9));
    expect([run.status, run.calls.length, never.log()]).toEqual([1, 3, ['base']]);
    expect(run.stdout).toContain('::error::could not push after three tries');
  });

  it('fails, and leaves no rebase behind, when the same file was changed another way', () => {
    const { dir, push, log, meanwhile } = refreshed();
    meanwhile('scores', 'another\n');
    expect([push().status, log()]).toEqual([1, ['meanwhile', 'base']]);
    expect(git(dir, 'status')).not.toContain('rebase');
  });
});

describe('scripts/refresh/season/recheck.ts', () => {
  /** Pushes a refresh that committed these files and the registry built from them, after someone else changed `file`. */
  function pushOver(file: string, text: string, read: Partial<Record<'jv' | 'rosters' | 'stats', string>>) {
    const { dir, bin, runnerTemp } = seasonRepo();
    const { meanwhile, onMain, log } = withRemote(dir);
    for (const [name, now] of Object.entries(read)) put(dir, SOCCER[name as keyof typeof read], `${now}\n`);
    if (read.rosters || read.stats) put(dir, SOCCER.registry, 'built before the push\n');
    commitAll(dir, 'refresh');
    meanwhile(file, text);
    const recheck = ['bash', '-c', '"$0" "$@"', path.resolve('node_modules/.bin/tsx'), path.resolve('scripts/refresh/season/recheck.ts')];
    const run = runScriptFile('scripts/refresh/push.sh', recheck, { cwd: dir, bin, env: { GITHUB_REF_NAME: 'main', SCVAL_SPORT: 'soccer', RUNNER_TEMP: runnerTemp, PUSH_WAIT: '0' } });
    return { ...run, onMain, log, groups: ['stats', 'rosters'].filter((group) => heldBack(runnerTemp, group) !== null) };
  }

  it('builds nothing when nobody changed who is who, nor when the refresh read neither rosters nor stats', () => {
    const other = pushOver('notes', 'a person wrote this\n', { rosters: 'new' });
    expect([other.status, other.calls, other.onMain(SOCCER.registry)]).toEqual([0, [], 'built before the push']);
    const noPlayers = pushOver(SOCCER.identity, 'corrected\n', { jv: 'new' });
    expect([noPlayers.status, noPlayers.calls, noPlayers.onMain(SOCCER.jv)]).toEqual([0, [], 'new']);
  });

  it('builds the registry again over a correction, in the same commit', () => {
    const run = pushOver(SOCCER.identity, 'corrected\n', { stats: 'new' });
    expect([run.status, run.log(), run.groups]).toEqual([0, ['refresh', 'meanwhile', 'base'], []]);
    expect(run.onMain(SOCCER.registry)).toBe('built from committed committed new corrected');
  });

  it('takes out of the commit the group that no longer builds, and pushes the rest', () => {
    const run = pushOver(SOCCER.identity, 'corrected\n', { jv: 'new', rosters: 'breaks-build', stats: 'new' });
    expect([run.status, run.groups]).toEqual([0, ['rosters']]);
    expect([run.onMain(SOCCER.jv), run.onMain(SOCCER.stats), run.onMain(SOCCER.rosters)]).toEqual(['new', 'new', 'committed']);
    expect(run.onMain(SOCCER.registry)).toBe('built from committed committed new corrected');
  });

  it('pushes nothing when that was all there was', () => {
    const run = pushOver(SOCCER.identity, 'corrected\n', { rosters: 'breaks-build' });
    expect([run.status, run.groups, run.log()]).toEqual([0, ['rosters'], ['meanwhile', 'base']]);
  });
});
