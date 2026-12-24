/**
 * scripts/refresh/ncva-push.sh, the NCVA league refresh's push, against a scratch origin: the run's commit on the tip it
 * tested, and what was pushed meanwhile. The stand-in pnpm records the tree its suite, install and Worker build ran on.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';
import { commitAll, failingCp, failingGitRestore, fakeCommands, git, gitInit, gitUser, put, runScriptFile, scratchDir, textOf } from '../support/shell';
import { uncommented } from '../support/workflow';

describe('the NCVA league refresh (update-data-ncva.yml)', () => {
  describe('scripts/refresh/ncva-push.sh', () => {
    const CURRENT = 'data/volleyball/ncva-power-league-2026-27.json';
    const OTHER = 'data/volleyball/ncva-premier-league-2026-27.json';
    function push(opts: { moved?: boolean; samePatch?: boolean; conflict?: boolean; refuse?: number; suite?: number; buildFailAt?: string; state?: string; withdrawal?: boolean; movedAgain?: boolean; deps?: boolean; install?: number; other?: boolean; base?: string; read?: string; alone?: string; branchEdit?: string; two?: boolean; cpFail?: string; gitFail?: string }) {
      const dir = scratchDir();
      const [origin, seed, repo, temp] = ['origin.git', 'seed', 'repo', 'temp'].map((name) => path.join(dir, name));
      mkdirSync(temp);
      git(dir, 'init', '-q', '--bare', '-b', 'main', origin);
      gitInit(seed);
      put(seed, CURRENT, opts.base ?? 'read 1\n');
      // A second event whose flag turned off too, committed before the run.
      if (opts.two) put(seed, OTHER, 'other 1\n');
      put(seed, 'clubs.txt', 'ties 1\n');
      put(seed, 'package.json', '{"v":1}\n');
      commitAll(seed, 'base');
      git(seed, 'push', '-q', origin, 'main');
      // A depth-1 clone, as actions/checkout makes it (fetch-depth: 1).
      git(dir, 'clone', '-q', '--depth', '1', `file://${origin}`, repo);
      gitUser(repo);
      put(repo, CURRENT, opts.read ?? 'read 2\n');
      if (opts.two) put(repo, OTHER, 'other 2\n');
      // A second event's first file in the same commit: the withdrawal alone leaves it out.
      if (opts.other) put(repo, OTHER, 'other read\n');
      commitAll(repo, 'data: refresh NCVA');
      // The withdrawal alone, as scripts/refresh/ncva-refresh.sh leaves it for the push.
      if (opts.withdrawal) {
        put(temp, path.join('ncva-withdrawal', path.basename(CURRENT)), opts.alone ?? 'read 1, withdrawn\n');
        if (opts.two) put(temp, path.join('ncva-withdrawal', path.basename(OTHER)), 'other 1, withdrawn\n');
      }
      const upstream = (file: string, text: string, message: string) => {
        put(seed, file, text);
        commitAll(seed, message);
        git(seed, 'push', '-q', origin, 'main');
      };
      if (opts.samePatch) upstream(CURRENT, 'read 2\n', 'the same refresh, pushed by hand');
      if (opts.conflict) upstream(CURRENT, 'read by a person\n', 'a person read it by hand');
      // A change to the event file that the rebase applies cleanly (another part of it).
      if (opts.branchEdit !== undefined) upstream(CURRENT, opts.branchEdit, 'a person hid another round');
      if (opts.moved) upstream('clubs.txt', 'ties 2\n', 'a tie added');
      if (opts.deps) upstream('package.json', '{"v":2}\n', 'a dependency bumped');
      // Refuses the first `refuse` pushes (every one with Infinity), counting each attempt.
      if (opts.refuse !== undefined) {
        const limit = Number.isFinite(opts.refuse) ? opts.refuse : 1e9;
        fakeCommands(path.join(origin, 'hooks'), { 'pre-receive': `echo x >> attempts\n[ "$(wc -l < attempts)" -gt ${limit} ] && exit 0\nexit 1` });
      }
      const commands: Record<string, string> = {
        pnpm: [
          'if [ "$1" = install ]; then echo "install $2 on $(cat package.json)" >> "$CALLS"; echo "the install log"; exit "$INSTALL_STATUS"; fi',
          // MOVE_AGAIN: a commit lands on the branch while the gate runs (once).
          'if [ "$1" = test ] && [ -n "$MOVE_AGAIN" ] && [ ! -e "$MOVE_AGAIN/../moved" ]; then touch "$MOVE_AGAIN/../moved"; (cd "$MOVE_AGAIN" && echo "ties 3" > clubs.txt && git commit -qam "another tie" && git push -q "$MOVE_ORIGIN" main) > /dev/null 2>&1; fi',
          'if [ "$1" = test ]; then echo "suite on $(cat clubs.txt) / $(cat data/volleyball/ncva-power-league-2026-27.json)" >> "$CALLS"; echo " FAIL  tests/domain/clubs/club-teams.test.ts"; exit "$SUITE_STATUS"; fi',
          'case "$1" in build:cloudflare | assert:*) echo "$1 (${SCVAL_SPORT:-}) on $(cat clubs.txt)" >> "$CALLS"; [ "$1" != "$BUILD_FAIL_AT" ] || { echo "the $1 broke"; exit 1; }; exit 0 ;; esac',
          'exit 9',
        ].join('\n'),
      };
      if (opts.cpFail !== undefined) commands.cp = failingCp(opts.cpFail);
      if (opts.gitFail !== undefined) commands.git = failingGitRestore(opts.gitFail);
      const r = runScriptFile('scripts/refresh/ncva-push.sh', ['main'], {
        cwd: repo,
        bin: fakeCommands(path.join(dir, 'bin'), commands),
        env: {
          RUNNER_TEMP: temp,
          PUSH_WAIT: '0',
          SUITE_STATUS: String(opts.suite ?? 0),
          INSTALL_STATUS: String(opts.install ?? 0),
          BUILD_FAIL_AT: opts.buildFailAt ?? '',
          STATE: opts.state ?? 'written',
          WITHDRAWALS: opts.withdrawal ? (opts.two ? `${CURRENT} ${OTHER}` : CURRENT) : '',
          WCHANGE: 'power-league 2026-27: 300 of 390 matches scored',
          MOVE_AGAIN: opts.movedAgain ? seed : '',
          MOVE_ORIGIN: origin,
        },
      });
      return {
        ...r,
        printed: r.stdout + r.stderr,
        log: git(origin, 'log', '--format=%s', 'main').split('\n'),
        pushed: git(origin, 'show', `main:${CURRENT}`),
        pushedOther: opts.two ? git(origin, 'show', `main:${OTHER}`) : null,
        pushedFiles: git(origin, 'ls-tree', '-r', '--name-only', 'main').split('\n'),
        reason: textOf(path.join(temp, 'ncva-reason.txt')) ?? '',
        attempts: (textOf(path.join(origin, 'attempts')) ?? '').split('\n').filter(Boolean).length,
      };
    }

    const BUILT = ['build:cloudflare', 'assert:vinext', 'assert:budgets', 'assert:copy', 'assert:text-runs'].map((s) => `${s} (volleyball) on ties 2`);

    it('pushes the tested commit as it is when nothing moved under it, with no second gate', () => {
      const r = push({});
      expect(r).toMatchObject({ status: 0, output: 'state=pushed\ngate=not run', calls: [], pushed: 'read 2' });
      expect(r.log).toEqual(['data: refresh NCVA', 'base']);
    });

    it('after a rebase onto a commit pushed during the run, runs the gate (the suite, then the volleyball Worker and its checks) on the rebased tree, then pushes it', () => {
      const r = push({ moved: true });
      expect(r).toMatchObject({ status: 0, output: 'state=pushed\ngate=passed', calls: ['suite on ties 2 / read 2', ...BUILT], pushed: 'read 2' });
      expect(r.log).toEqual(['data: refresh NCVA', 'a tie added', 'base']);
    });

    it('pushes nothing when the gate fails after the rebase, in the suite or the build: held, the reason written, the step green', () => {
      const r = push({ moved: true, suite: 1 });
      expect(r).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'read 1' });
      expect(r.log).toEqual(['a tie added', 'base']);
      expect(r.reason).toContain('the gate failed on the tree to push, so nothing');
      expect(r.reason).toContain('FAIL  tests/domain/clubs/club-teams.test.ts');
      const built = push({ moved: true, buildFailAt: 'assert:copy' });
      expect(built).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'read 1' });
      expect(built.reason).toContain('failed: pnpm assert:copy');
    });

    it('a commit that withdraws results goes out as its withdrawal ALONE when the gate fails after the rebase (review B1; second review, 1)', () => {
      // The whole read (flag-off: it passed the gate before the rebase) fails it now: rewritten to the withdrawal alone.
      const r = push({ moved: true, suite: 1, state: 'flag-off', withdrawal: true, other: true });
      expect(r).toMatchObject({ status: 0, output: 'state=withdrawn\ngate=failed', pushed: 'read 1, withdrawn' });
      expect(r.log).toEqual(['data: withdraw NCVA results · a public flag turned off · the withdrawal alone · power-league 2026-27: 300 of 390 matches scored', 'a tie added', 'base']);
      expect(r.pushedFiles).not.toContain(OTHER);
      expect(r.reason).toContain('so its withdrawal alone was pushed anyway');
      // A commit that is already the withdrawal alone (withdrawn) is pushed as it is.
      const alone = push({ moved: true, suite: 1, state: 'withdrawn', withdrawal: true });
      expect(alone).toMatchObject({ status: 0, output: 'state=withdrawn\ngate=failed', pushed: 'read 2' });
      // Its withdrawal alone missing: nothing pushed.
      expect(push({ moved: true, suite: 1, state: 'flag-off' })).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'read 1' });
    });

    it('never lays a withdrawal alone over a change made to its event file on the branch during the run: held (the pull request\'s review)', () => {
      // The run changed the first line; a person's commit during the run changed the last (it hid another round), so the
      // rebase applied cleanly. The withdrawal alone was built from the file as checked out: laid over the branch's,
      // it would undo the person's change.
      const lines = { base: 'a\nb\nc\nd\ne\n', read: 'A\nb\nc\nd\ne\n', alone: 'a\nb\nc\nd\ne\nwithdrawn\n', branchEdit: 'a\nb\nc\nd\nE\n' };
      const r = push({ ...lines, suite: 1, state: 'flag-off', withdrawal: true });
      expect(r).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'a\nb\nc\nd\nE' });
      expect(r.log).toEqual(['a person hid another round', 'base']);
      expect(r.reason).toContain('A withdrawal\'s event file changed on the branch during the run');
      expect(r.reason).toContain('The next run reads the source again');
      // The base moved again after a passing gate: held the same way.
      const again = push({ ...lines, movedAgain: true, state: 'flag-off', withdrawal: true });
      expect(again).toMatchObject({ status: 0, output: 'state=held\ngate=passed', pushed: 'a\nb\nc\nd\nE' });
      // The event file unchanged on the branch (only another file moved): the withdrawal alone goes out as before.
      expect(push({ ...lines, branchEdit: undefined, moved: true, suite: 1, state: 'flag-off', withdrawal: true })).toMatchObject({ output: 'state=withdrawn\ngate=failed', pushed: 'a\nb\nc\nd\ne\nwithdrawn' });
    });

    it('pushes no withdrawal alone only partly made: a failed copy or checkout holds the push (the pull request\'s review)', () => {
      // Two withdrawals; the second's copy fails: before, the first went out alone, reported as `withdrawn`.
      const copy = push({ moved: true, suite: 1, state: 'flag-off', withdrawal: true, two: true, cpFail: 'ncva-withdrawal/ncva-premier' });
      expect(copy).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'read 1', pushedOther: 'other 1' });
      expect(copy.log).toEqual(['a tie added', 'base']);
      expect(copy.reason).toContain('The withdrawal alone could not be made');
      // A file of the commit that cannot be checked out as the base has it.
      const checkout = push({ moved: true, suite: 1, state: 'flag-off', withdrawal: true, two: true, gitFail: OTHER });
      expect(checkout).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'read 1', pushedOther: 'other 1' });
      // Both made: both go out alone.
      expect(push({ moved: true, suite: 1, state: 'flag-off', withdrawal: true, two: true })).toMatchObject({ output: 'state=withdrawn\ngate=failed', pushed: 'read 1, withdrawn', pushedOther: 'other 1, withdrawn' });
    });

    it('gates once a run: a base that moves again after the gate holds the push, but for a withdrawal, which goes out alone (second review, 6)', () => {
      const held = push({ moved: true, movedAgain: true });
      expect(held).toMatchObject({ status: 0, output: 'state=held\ngate=passed', pushed: 'read 1' });
      expect(held.calls.filter((c) => c.startsWith('suite on'))).toEqual(['suite on ties 2 / read 2']);
      expect(held.reason).toContain('The branch moved again after the gate');
      expect(held.log).toEqual(['another tie', 'a tie added', 'base']);
      const out = push({ moved: true, movedAgain: true, state: 'flag-off', withdrawal: true });
      expect(out).toMatchObject({ status: 0, output: 'state=withdrawn\ngate=passed', pushed: 'read 1, withdrawn' });
      expect(out.calls.filter((c) => c.startsWith('suite on'))).toHaveLength(1);
      expect(out.log.slice(1)).toEqual(['another tie', 'a tie added', 'base']);
      expect(out.reason).toContain('its withdrawal alone was pushed with no gate on that base');
    });

    it('installs the dependencies before the gate when the rebase changed package.json or pnpm-lock.yaml; a failed install holds the push (second review, 4)', () => {
      const r = push({ deps: true });
      expect(r).toMatchObject({ status: 0, output: 'state=pushed\ngate=passed', pushed: 'read 2' });
      expect(r.calls[0]).toBe('install --frozen-lockfile on {"v":2}');
      expect(r.calls[1]).toMatch(/^suite on /);
      // A move that leaves them alone installs nothing.
      expect(push({ moved: true }).calls.some((c) => c.startsWith('install'))).toBe(false);
      const failed = push({ deps: true, install: 1 });
      expect(failed).toMatchObject({ status: 0, output: 'state=held\ngate=failed', pushed: 'read 1' });
      expect(failed.calls.some((c) => c.startsWith('suite on'))).toBe(false);
      expect(failed.reason).toContain('pnpm install --frozen-lockfile failed');
      expect(failed.reason).toContain('the install log');
    });

    it('treats a refresh upstream already holds (the rebase dropped the commit) as done, pushing nothing', () => {
      const r = push({ samePatch: true });
      expect(r).toMatchObject({ status: 0, output: 'state=already\ngate=not run', calls: [], pushed: 'read 2' });
      expect(r.log).toEqual(['the same refresh, pushed by hand', 'base']);
    });

    it('tries again after a refused push, and pushes on the second try', () => {
      const r = push({ refuse: 1 });
      expect(r).toMatchObject({ status: 0, output: 'state=pushed\ngate=not run', pushed: 'read 2', attempts: 2 });
      expect(r.log).toEqual(['data: refresh NCVA', 'base']);
    });

    it('fails after three tries when the push is refused', () => {
      const refused = push({ refuse: Infinity });
      expect(refused).toMatchObject({ status: 1, output: 'state=failed\ngate=not run', pushed: 'read 1', attempts: 3 });
    });

    it('does not retry a rebase conflict (a person committed the event file by hand): one try, nothing pushed, a reason, the step green (review M1)', () => {
      const conflict = push({ conflict: true });
      expect(conflict).toMatchObject({ status: 0, output: 'state=conflict\ngate=not run', pushed: 'read by a person', calls: [] });
      expect(conflict.printed.match(/CONFLICT \(content\)/g)).toHaveLength(1);
      const said = conflict.reason.replace(/\s+/g, ' ');
      expect(said).toContain('The rebase onto the branch conflicted in: data/volleyball/ncva-power-league-2026-27.json');
      expect(said).toContain('the next run reads the source again on top of it');
    });

    it('never forces a push, and pushes only HEAD to the branch it was given (review S7)', () => {
      const script = uncommented(readFileSync(path.join(REPO, 'scripts', 'refresh', 'ncva-push.sh'), 'utf8'));
      const pushes = [...script.matchAll(/^.*\bgit push\b.*$/gm)].map((m) => m[0].trim());
      expect(pushes).toEqual(['if git push origin "HEAD:${branch}"; then']);
      expect(script).not.toMatch(/--force|\s-f\b|\+HEAD|--mirror|--delete/);
    });
  });
});
