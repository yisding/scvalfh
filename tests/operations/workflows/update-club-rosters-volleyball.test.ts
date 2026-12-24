/**
 * The weekly club roster check (update-club-rosters-volleyball.yml): what it must keep, read from the YAML; its "Decide
 * what to commit" step's own shell, in a scratch repository on copies of the kept roster file (the fetch's fixture) with
 * the real comparison script and a stand-in for the whole suite; and its "Push" step's, against a scratch origin that
 * moves under it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { firesOnDay, hoursOf } from '../../support/cron';
import { REPO } from '../../support/helpers';
import { commitAll, fakeCommands, git, gitInit, gitUser, put, realCommand, runShell, scratchDir, textOf } from '../../support/shell';
import { cronLines, otherWorkflows, readWorkflow, runBlock, stepBody, stepNames, uncommented } from '../../support/workflow';

describe('the weekly club roster check (update-club-rosters-volleyball.yml)', () => {
  const FILE = 'update-club-rosters-volleyball.yml';
  const yml = readWorkflow(FILE);
  const code = uncommented(yml);
  const steps = stepNames(yml);
  const at = (name: string) => steps.indexOf(name);

  const crons = cronLines(yml);
  /** Every date, Dec 1 2026 to Dec 31 2028, on which some line fires. */
  const fired: string[] = [];
  for (let t = Date.UTC(2026, 11, 1); t <= Date.UTC(2028, 11, 31); t += 86_400_000) {
    const d = new Date(t);
    if (crons.some((c) => firesOnDay(c, d))) fired.push(d.toISOString().slice(0, 10));
  }

  it('runs weekly from Dec 15 to the end of February, on a Tuesday after Dec 15, and in no other month, in any year', () => {
    expect(crons).toHaveLength(2);
    expect(fired.filter((d) => ![12, 1, 2].includes(Number(d.slice(5, 7))))).toEqual([]);
    const first = fired.filter((d) => d >= '2026-12-01' && d <= '2027-02-28');
    expect(first).toEqual(['2026-12-15', '2026-12-22', '2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23']);
    for (let i = 1; i < first.length; i++) expect((Date.parse(first[i]) - Date.parse(first[i - 1])) / 86_400_000, first[i]).toBe(7);
    // A later year keeps the same lines: three December dates (the 15th on) and every Tuesday of January and February.
    expect(fired.filter((d) => d.startsWith('2027-12'))).toEqual(['2027-12-15', '2027-12-22', '2027-12-29']);
    expect(fired.filter((d) => d.startsWith('2028-0') && d < '2028-03')).toHaveLength(9);
    expect(yml).toMatch(/^ {2}workflow_dispatch:$/m);
  });

  it('starts on no :00 minute, in an hour no other workflow’s cron uses', () => {
    for (const c of crons) expect(c.split(' ')[0], c).not.toBe('0');
    const hours = new Set(crons.flatMap((c) => [...hoursOf(c)]));
    expect([...hours]).toEqual([10]);
    for (const other of otherWorkflows(FILE)) {
      for (const theirs of cronLines(readWorkflow(other))) expect([...hoursOf(theirs)].filter((h) => hours.has(h)), `${other}: ${theirs}`).toEqual([]);
    }
  });

  it('ends red only when a report did not run, or the issue could not be written on the default branch', () => {
    const step = stepBody(yml, 'Fail the run if the check did not finish');
    const final = (env: Record<string, string>) => {
      const r = runShell(runBlock(step), { env: { MOVED_ROWS: '0', COMPARE_ROWS: '3', ISSUE: 'success', ON_DEFAULT: 'true', ...env } });
      return { status: r.status, out: r.stdout };
    };
    expect(final({})).toEqual({ status: 0, out: '' });
    expect(final({ MOVED_ROWS: '' })).toMatchObject({ status: 1, out: expect.stringContaining("a report did not run (moved ties: '', comparison: '3')") });
    expect(final({ COMPARE_ROWS: '' })).toMatchObject({ status: 1, out: expect.stringContaining("a report did not run (moved ties: '0', comparison: '')") });
    expect(final({ ISSUE: 'failure' })).toMatchObject({ status: 1, out: expect.stringContaining('the issue could not be written or closed (failure)') });
    // Off the default branch the issue step is skipped: that is no failure.
    expect(final({ ISSUE: 'skipped', ON_DEFAULT: 'false' })).toEqual({ status: 0, out: '' });
  });

  it('ci checks each pull request for a stale citation stored for a tie the same change wrote, against the base branch', () => {
    const ci = readWorkflow('ci.yml');
    const step = stepBody(ci, 'Stale citations');
    expect(step).toContain("if: github.base_ref != ''");
    expect(runBlock(step)).toContain('pnpm -s stale-citations-check --base "$base" --github');
    // The base: the merge commit's first parent when HEAD is one, else the base branch's tip. Run on a shallow merge commit.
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

  it('has its own concurrency group, never cancelled, and runs for longer than its fetch', () => {
    expect(yml).toMatch(/^concurrency:\n {2}group: update-club-rosters-volleyball\n {2}cancel-in-progress: false$/m);
    expect(code).not.toMatch(/group: update-data\b(?!-)/);
    const job = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(yml)![1]);
    const fetch = Number(/timeout-minutes: (\d+)/.exec(stepBody(yml, 'Fetch the rosters'))![1]);
    // About 1,190 requests, one a second, a retry's wait on top: 25 minutes, and a margin.
    expect(fetch).toBeGreaterThanOrEqual(30);
    expect(job).toBeGreaterThan(fetch);
  });

  it('holds the least permissions it needs, and needs no secret but the default token', () => {
    expect(yml).toMatch(/^permissions:\n {2}contents: write\n {2}issues: write\n\n/m);
    expect(code).not.toMatch(/\bsecrets\./);
    expect(code).not.toMatch(/\$\{\{\s*inputs\./);
    expect([...code.matchAll(/\$\{\{ ([^}]*(?:github\.token|GITHUB_TOKEN)[^}]*) \}\}/g)].map((m) => m[1])).toEqual(['github.token']);
  });

  it('fetches, writes the stale citations, decides (with the whole suite as its gate), reports, commits, pushes, then summarises and files the issue', () => {
    const order = ['Fetch the rosters', 'Record the stale citations', 'Decide what to commit', 'Moved ties', 'Roster comparison', 'Commit the data that changed', 'Push', 'Summary', 'Club roster check issue', 'Fail the run if the check did not finish'].map(at);
    expect(order.every((i) => i >= 0), steps.join(' | ')).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(at('Install dependencies')).toBeLessThan(at('Fetch the rosters'));
    // A failed fetch, a refused copy and a failed report are outcomes the later steps read, never the end of the run.
    for (const s of ['Fetch the rosters', 'Record the stale citations', 'Moved ties', 'Roster comparison', 'Club roster check issue']) expect(stepBody(yml, s), s).toMatch(/^\s+continue-on-error: true$/m);
    for (const s of ['Decide what to commit', 'Commit the data that changed', 'Push', 'Fail the run if the check did not finish']) expect(uncommented(stepBody(yml, s)), s).not.toMatch(/continue-on-error/);
    // The summary, the issue and the closing verdict come even after a failed push.
    for (const s of ['Summary', 'Club roster check issue', 'Fail the run if the check did not finish']) expect(stepBody(yml, s), s).toMatch(/^\s+if: (always\(\)|always\(\) && .*)$/m);
  });

  it('ends green when the copy was held back (the issue is the signal), and red only for a report that did not run or an issue not written', () => {
    const final = stepBody(yml, 'Fail the run if the check did not finish');
    expect(final).not.toContain('HELD');
    expect(final).toContain('ISSUE: ${{ steps.issue.outcome }}');
    expect(runBlock(final)).toContain('"$ISSUE" != success');
    expect(runBlock(final)).toContain('-z "$MOVED_ROWS"');
    expect(stepBody(yml, 'Decide what to commit')).not.toMatch(/exit [1-9]/);
  });

  it('runs the fetch as the volleyball build, and gates a changed copy on the WHOLE suite, before the commit and after a rebase', () => {
    expect(runBlock(stepBody(yml, 'Fetch the rosters'))).toContain('pnpm fetch-club-rosters:volleyball');
    const decide = runBlock(stepBody(yml, 'Decide what to commit'));
    const push = runBlock(stepBody(yml, 'Push'));
    // `pnpm test`, as ci runs it: no file named, no -t filter, no part of the suite left out.
    for (const block of [decide, push]) {
      expect(block).toMatch(/\btimeout -k 30s "\$SUITE_TIMEOUT" pnpm test > "\$RUNNER_TEMP\/\w+\.log" 2>&1 \|\| status=\$\?/);
      expect(block).not.toMatch(/vitest run|pnpm test [^>]/);
    }
    expect(push).toContain('pnpm --silent moved-club-ties:volleyball --write');
    // The suite takes 3 to 5 minutes: the steps that run it have room, and the job has room for the fetch and three of them.
    // Each suite's own bound sits under its step's, so a hung suite is a held copy with a reason, not a step cut off.
    const minutes = (s: string) => Number(/timeout-minutes: (\d+)/.exec(stepBody(yml, s))![1]);
    const bound = (s: string) => Number(/SUITE_TIMEOUT: (\d+)m/.exec(stepBody(yml, s))![1]);
    expect(minutes('Decide what to commit')).toBeGreaterThan(bound('Decide what to commit'));
    expect(minutes('Push')).toBeGreaterThan(3 * bound('Push'));
    expect(Number(/^ {4}timeout-minutes: (\d+)$/m.exec(yml)![1])).toBeGreaterThan(minutes('Fetch the rosters') + minutes('Decide what to commit') + minutes('Push'));
    // The issue is written whenever Decide ran, cut off or not (never only on the job's success), and only from the default
    // branch: a manual run on another branch leaves the shared issue alone, and its summary says so.
    expect(stepBody(yml, 'Club roster check issue')).toContain("if: always() && steps.keep.outcome != 'skipped' && github.ref_name == github.event.repository.default_branch");
    expect(stepBody(yml, 'Fail the run if the check did not finish')).toContain("if: always() && steps.keep.outcome != 'skipped'");
    expect(stepBody(yml, 'Summary')).toContain('not the default branch: the issue was not written, and this summary is the run\'s only report');
    expect(at('Test the refetched copy')).toBe(-1);
    // No switch anywhere: the suite and the gate are one test, which the stored list makes pass.
    expect(code).not.toContain('CLUB_ROSTERS_REFRESH');
    for (const f of ['tests/data/club-rosters-file.test.ts', 'tests/scripts/moved-club-ties.test.ts', 'scripts/refresh/moved-club-ties.ts']) expect(readFileSync(path.join(REPO, f), 'utf8'), f).not.toContain('CLUB_ROSTERS_REFRESH');
    expect(runBlock(stepBody(yml, 'Record the stale citations'))).toContain('pnpm --silent moved-club-ties:volleyball --write');
    // Both reports are the scripts a person runs by hand, and their scripts exist.
    const movedStep = runBlock(stepBody(yml, 'Moved ties'));
    expect(movedStep).toContain('pnpm --silent moved-club-ties:volleyball --json');
    // The findings open the issue; the carried-forward ties are counted apart and never are a finding.
    expect(movedStep).toContain("jq '.findings | length'");
    expect(movedStep).toContain("jq '.carried | length'");
    expect(runBlock(stepBody(yml, 'Roster comparison'))).toContain('pnpm --silent compare-club-rosters:volleyball --json');
    const scripts = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')).scripts as Record<string, string>;
    for (const name of ['fetch-club-rosters:volleyball', 'moved-club-ties:volleyball', 'compare-club-rosters:volleyball', 'club-rosters-changed']) expect(scripts[name], name).toBeDefined();
  });

  it('writes both reports to the run’s summary, even a report that did not run, in fences their text cannot close', () => {
    const summary = stepBody(yml, 'Summary');
    expect(summary).toContain('GITHUB_STEP_SUMMARY');
    for (const f of ['moved.txt', 'compare.txt', 'held-reason.txt']) expect(summary).toContain(f);
    expect(summary).toContain('bash scripts/refresh/fenced-block.sh');
    expect(runBlock(summary)).not.toMatch(/echo '```'/);
    // The block runs as a script, so a quote lost in it is seen here.
    const dir = scratchDir();
    put(dir, 'moved.txt', 'Team ```` Name\n');
    const summarise = (env: Record<string, string>): string => {
      const r = runShell(runBlock(summary), { cwd: REPO, env: { RUNNER_TEMP: dir, FETCH: 'success', MOVED_ROWS: '0', PAST_ROWS: '0', CARRIED_ROWS: '0', ...env } });
      expect(r.status, r.stderr).toBe(0);
      return r.summary;
    };
    const text = summarise({ SUITE: 'passed', HELD: 'false', CHANGE: 'x', PUSH: 'pushed', COMPARE_ROWS: '' });
    expect(text).toContain('`````\nTeam ```` Name\n`````');
    expect(text).toContain('(the report did not run');
    expect(text).toContain('No tie was written: a person moves or adds each one (README, "Club rosters in the other sports").');
    // A held copy: put back, or said not to be when the restore failed (never both).
    put(dir, 'held-reason.txt', 'the suite failed\n');
    const held = (restored: string) => summarise({ SUITE: 'failed', HELD: 'true', RESTORED: restored, ON_DEFAULT: 'true', CHANGE: '', PUSH: '', COMPARE_ROWS: '0' });
    expect(held('true')).toContain('The committed copy was put back and nothing was committed');
    const notRestored = held('false');
    expect(notRestored).not.toContain('The committed copy was put back');
    expect(notRestored).toContain('the committed copy could not be put back in the run\'s working tree');
    expect(notRestored).toContain('the reports below are of the refetched copy');
  });

  it('commits and stages only the roster copy, with a data: refresh message, and pushes as the festival does', () => {
    const paths = [...code.matchAll(/\bdata\/[\w./-]+\.json/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p, p).toBe('data/volleyball/club-rosters.json');
    const commit = stepBody(yml, 'Commit the data that changed');
    expect(commit).toContain('if: steps.keep.outputs.changed == \'true\'');
    expect(commit).toContain('git add data/volleyball/club-rosters.json');
    expect(commit).toContain('git commit -m "data: refresh volleyball club rosters ${DAY} · ${CHANGE}"');
    expect(uncommented(commit)).not.toMatch(/git add (-A|\.)/);
    const push = stepBody(yml, 'Push');
    expect(push).toContain("if: steps.keep.outputs.changed == 'true'");
    expect(push).toContain('for i in 1 2 3; do');
    expect(push).toContain('git pull --rebase --autostash origin "${GITHUB_REF_NAME}"');
    expect(push).toContain('git push origin "HEAD:${GITHUB_REF_NAME}"');
    expect(push).toContain('git rebase --abort');
    expect(push).toContain('exit 1');
    expect(uncommented(push)).not.toMatch(/continue-on-error/);
  });

  it('keeps one issue through scripts/refresh/roster-check-issue.sh, with the default token and the reports', () => {
    const step = stepBody(yml, 'Club roster check issue');
    expect(step).toContain('run: scripts/refresh/roster-check-issue.sh volleyball');
    expect(step).toContain('GH_TOKEN: ${{ github.token }}');
    for (const v of ['HELD', 'HELD_REASON', 'MOVED_ROWS', 'PAST_ROWS', 'CARRIED_ROWS', 'COMPARE_ROWS', 'MOVED_REPORT', 'COMPARE_REPORT', 'PUSH', 'CHANGE', 'RUN_URL']) expect(step, v).toMatch(new RegExp(`^\\s+${v}: `, 'm'));
    // The push's outcome, so a refresh committed but not pushed is never told as "had not changed", and never closes the issue.
    expect(step).toContain("PUSH: ${{ steps.push.outputs.state || (steps.push.outcome == 'failure' && 'failed') || '' }}");
    expect(existsSync(path.join(REPO, 'scripts', 'refresh', 'roster-check-issue.sh'))).toBe(true);
  });

  /**
   * The "Decide what to commit" step, in a scratch git repo that has the committed copy, with the real comparison script
   * and a stand-in for the whole suite (`pnpm test`: exits $SUITE_STATUS after printing $SUITE_LOG, and logs that it ran).
   */
  describe('Decide what to commit', () => {
    const step = stepBody(yml, 'Decide what to commit');
    const FILE_PATH = 'data/volleyball/club-rosters.json';
    const copy = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'tm2sign', 'roster-fetch-expected.json'), 'utf8'));
    const bytes = (c: unknown) => `${JSON.stringify(c, null, 1)}\n`;

    function decide(opts: { fetch: string; stale?: string; working: string | null; suite?: { status: number; log: string; sleep?: number }; timeout?: string; logs?: { fetch?: string }; gitFails?: string[] }) {
      const dir = scratchDir();
      const repo = path.join(dir, 'repo');
      const temp = path.join(dir, 'temp');
      const file = path.join(repo, FILE_PATH);
      const commands: Record<string, string> = {
        // The comparison as the real tsx script; `test` as the suite, whose tree it records.
        pnpm: [
          '[ "$1" = --silent ] && shift',
          'if [ "$1" = test ]; then echo "ran on $(git hash-object data/volleyball/club-rosters.json)" >> "$CALLS"; printf "%s" "$SUITE_LOG"; [ "$SUITE_SLEEP" = 0 ] || exec sleep "$SUITE_SLEEP"; exit "$SUITE_STATUS"; fi',
          '[ "$1" = club-rosters-changed ] && shift',
          // Quoted, so a checkout path with a space in it still works.
          `exec "${path.join(REPO, 'node_modules', '.bin', 'tsx')}" "${path.join(REPO, 'scripts', 'refresh', 'club-rosters-changed.ts')}" "$@"`,
        ].join('\n'),
      };
      // A git that fails the named subcommands inside the step; this test's own calls use the real one.
      if (opts.gitFails) commands.git = `case " ${opts.gitFails.join(' ')} " in *" $1 "*) echo "git $1 failed" >&2; exit 1 ;; esac\nexec "${realCommand('git')}" "$@"`;
      gitInit(repo);
      put(repo, FILE_PATH, bytes(copy));
      commitAll(repo, 'committed');
      if (opts.working !== null) writeFileSync(file, opts.working);
      mkdirSync(temp);
      if (opts.logs?.fetch) put(temp, 'fetch.log', opts.logs.fetch);
      const r = runShell(runBlock(step), {
        cwd: repo,
        bin: fakeCommands(path.join(dir, 'bin'), commands),
        env: {
          RUNNER_TEMP: temp,
          FETCH: opts.fetch,
          STALE: opts.stale ?? 'success',
          SUITE_STATUS: String(opts.suite?.status ?? 0),
          SUITE_LOG: opts.suite?.log ?? ' Test Files  1 passed (1)\n',
          SUITE_SLEEP: String(opts.suite?.sleep ?? 0),
          // The step's own value unless a case bounds the suite tighter.
          SUITE_TIMEOUT: opts.timeout ?? /SUITE_TIMEOUT: (\S+)/.exec(step)![1],
        },
      });
      return {
        ...r,
        file: readFileSync(file, 'utf8'),
        reason: readFileSync(path.join(temp, 'held-reason.txt'), 'utf8'),
        dirty: git(repo, 'status', '--porcelain'),
        blob: (text: string) => {
          put(temp, 'blob', text);
          return git(repo, 'hash-object', path.join(temp, 'blob'));
        },
      };
    }
    const committed = bytes(copy);
    const withPlayer = () => {
      const edited = structuredClone(copy);
      edited.fetchedAt = '2026-12-22T10:31:00.000Z';
      edited.teams[0].players.push({ firstName: 'New', lastName: 'Player', gradYear: null, position: null, playerType: null });
      edited.counts.players += 1;
      return bytes(edited);
    };

    it('puts back the committed copy and holds when the fetch failed, saying why, and runs no suite', () => {
      const r = decide({ fetch: 'failure', working: '{ half a file', logs: { fetch: 'one\ntwo\nFAILED: tm2sign: 503\n' } });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', change: '', suite: 'not run' });
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('the fetch did not finish');
      expect(r.reason).toContain('FAILED: tm2sign: 503');
      expect(r.calls).toEqual([]);
    });

    it('keeps the new copy to commit when a roster changed and the whole suite passed ON THAT COPY, with a line saying what', () => {
      const working = withPlayer();
      const r = decide({ fetch: 'success', working });
      expect(r.outputs).toMatchObject({ held: 'false', changed: 'true', suite: 'passed' });
      expect(r.outputs.change).toMatch(/^\d+ teams, \d+ players \(\d+ before\); 1 rosters changed, 0 added, 0 dropped$/);
      expect(r.file).toBe(working);
      expect(r.calls).toEqual([`ran on ${r.blob(working)}`]);
    });

    it('puts back the committed copy and holds when the whole suite fails on the new one, naming the tests that failed', () => {
      const log = [' ✓ tests/a.test.ts (3 tests)', ' FAIL  tests/scripts/moved-club-ties.test.ts > a case > its name', '\u001b[31mAssertionError: expected 1 to be 2\u001b[39m', 'noise', ' Test Files  1 failed | 300 passed (301)', '      Tests  2 failed | 9000 passed (9002)', ''].join('\n');
      const r = decide({ fetch: 'success', working: withPlayer(), suite: { status: 1, log } });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', suite: 'failed' });
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('the whole suite (pnpm test) failed on the tree to be committed');
      expect(r.reason).toContain('FAIL  tests/scripts/moved-club-ties.test.ts > a case > its name');
      expect(r.reason).toContain('Test Files  1 failed | 300 passed (301)');
      expect(r.reason).toContain('Tests  2 failed | 9000 passed (9002)');
      expect(r.reason).not.toContain('noise');
      expect(r.reason).not.toContain('tests/a.test.ts');
    });

    it('writes one record per output whatever a club name from the source holds (a line break cannot set changed= or held=)', () => {
      const evil = structuredClone(copy);
      evil.fetchedAt = '2026-12-22T10:31:00.000Z';
      const name = 'Evil\nheld=false\nchanged=true\r';
      evil.teams.push({ ...structuredClone(evil.teams[0]), clubId: name, clubName: name, teamId: 9700, url: 'https://tm2sign.com/api/public/scheduler-teams/9700/roster' });
      evil.counts.teams += 1;
      evil.counts.players += evil.teams[0].players.length;
      const r = decide({ fetch: 'success', working: bytes(evil), suite: { status: 1, log: ' Test Files  1 failed (1)\n' } });
      expect(r.output.split('\n').map((l) => l.slice(0, l.indexOf('=')))).toEqual(['held', 'changed', 'change', 'suite', 'restored']);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', suite: 'failed' });
      expect(r.outputs.change).toContain('new club names with no record mapped: Evil held=false changed=true');
    });

    it('puts the committed bytes back from git show when git checkout fails, and says so when that fails too (the reports are then of the refetched copy)', () => {
      const r = decide({ fetch: 'failure', working: '{ half a file', gitFails: ['checkout'] });
      expect(r.outputs).toMatchObject({ held: 'true', restored: 'true' });
      expect(r.file).toBe(committed);
      expect(r.stdout).toContain('it was written from git show HEAD:data/volleyball/club-rosters.json');
      const both = decide({ fetch: 'failure', working: '{ half a file', gitFails: ['checkout', 'show'] });
      expect(both.status).toBe(0);
      expect(both.outputs).toMatchObject({ held: 'true', restored: 'false' });
      expect(both.file).toBe('{ half a file');
      expect(both.reason).toContain('the committed copy could not be put back (git checkout and git show HEAD:data/volleyball/club-rosters.json both failed)');
    });

    it('bounds the suite: one that does not finish in time is a held copy with a reason, never a step cut off with no outputs', () => {
      expect(step).toMatch(/^\s+SUITE_TIMEOUT: \d+m$/m);
      expect(step).toContain('timeout -k 30s "$SUITE_TIMEOUT" pnpm test');
      const r = decide({ fetch: 'success', working: withPlayer(), suite: { status: 0, log: ' RUN  v4\n', sleep: 30 }, timeout: '1s' });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', suite: 'timed out' });
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('the whole suite (pnpm test) did not finish within 1s on the tree to be committed');
    });

    it('says what a person does when a league is refused as short: nothing for a short answer, the commands for an event gone or a rolled league list', () => {
      const short = structuredClone(copy);
      const league = short.teams[0].league;
      short.teams = short.teams.filter((t: { league: string }, i: number) => !(t.league === league && i === 0));
      short.counts.teams = short.teams.length;
      short.counts.players = short.teams.reduce((n: number, t: { players: unknown[] }) => n + t.players.length, 0);
      const r = decide({ fetch: 'success', working: bytes(short) });
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('A short answer from the source (a list cut off for a week): nothing');
      expect(r.reason).toContain('LEAGUES rolled to a new season');
      for (const command of ['pnpm fetch-club-rosters:volleyball', 'pnpm --silent moved-club-ties:volleyball --write', 'pnpm club-rosters-changed /tmp/committed.json data/volleyball/club-rosters.json', 'pnpm test', 'git commit -m']) expect(r.reason).toContain(command);
    });

    it('points a fetch that fails on a 404 week after week at the league list', () => {
      const r = decide({ fetch: 'failure', working: null, logs: { fetch: 'FAILED: tm2sign: 404\n' } });
      expect(r.reason).toContain('remove it from the fetch\'s LEAGUES');
    });

    it('commits nothing, runs no suite, and puts back the committed bytes, when only the read’s time and the notes’ dates changed', () => {
      const later = structuredClone(copy);
      later.fetchedAt = '2026-12-22T10:31:00.000Z';
      later.notes = later.notes.map((n: string) => n.replace(/read on \d{4}-\d{2}-\d{2}/, 'read on 2026-12-22'));
      expect(bytes(later)).not.toBe(committed);
      const r = decide({ fetch: 'success', working: bytes(later) });
      expect(r.outputs).toMatchObject({ held: 'false', changed: 'false', suite: 'not run' });
      expect(r.outputs.change).toMatch(/^unchanged \(/);
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.calls).toEqual([]);
    });

    it('refuses a copy in which more than a tenth of a league’s listed teams are not listed, a short answer, and puts the committed one back', () => {
      const short = structuredClone(copy);
      const league = short.teams[0].league;
      short.teams = short.teams.filter((t: { league: string }, i: number) => !(t.league === league && i === 0));
      short.counts.teams = short.teams.length;
      short.counts.players = short.teams.reduce((n: number, t: { players: unknown[] }) => n + t.players.length, 0);
      const r = decide({ fetch: 'success', working: bytes(short) });
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('the refetched copy was refused');
      expect(r.reason).toContain(`${league}: 1 of the `);
      expect(r.file).toBe(committed);
      expect(r.calls).toEqual([]);
    });

    it('holds, and commits nothing, when the stale citations could not be written', () => {
      const r = decide({ fetch: 'success', stale: 'failure', working: bytes(copy) });
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('the stale citations could not be written');
      expect(r.file).toBe(committed);
    });

    it('holds, rather than committing, a copy it cannot read', () => {
      const r = decide({ fetch: 'success', working: '{ not json' });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('the two copies could not be compared');
      expect(r.file).toBe(committed);
    });
  });

  /**
   * The "Push" step, in a clone of a scratch origin, after the run's own commit: the origin can move under it (another
   * commit pushed during the run), refuse every push, or stay as it was. Stand-ins for pnpm: `--write` rewrites the copy when
   * $REWRITE is set (the ties changed under it), and `test` is the whole suite (exits $SUITE_STATUS, logs the tree it ran on).
   */
  describe('Push', () => {
    const step = stepBody(yml, 'Push');
    const FILE_PATH = 'data/volleyball/club-rosters.json';

    function push(opts: { moved?: boolean; samePatch?: boolean; rewrite?: boolean; verdict?: string; suite?: number; sleep?: number; timeout?: string; refuse?: boolean }) {
      const dir = scratchDir();
      const [origin, seed, repo, temp] = ['origin.git', 'seed', 'repo', 'temp'].map((name) => path.join(dir, name));
      git(dir, 'init', '-q', '--bare', '-b', 'main', origin);
      gitInit(seed);
      put(seed, FILE_PATH, '{"copy": 1}\n');
      put(seed, 'clubs.txt', 'ties 1\n');
      commitAll(seed, 'base');
      git(seed, 'push', '-q', origin, 'main');
      git(dir, 'clone', '-q', origin, repo);
      gitUser(repo);
      // The run's own commit, made after the gate passed on the base.
      put(repo, FILE_PATH, '{"copy": 2}\n');
      commitAll(repo, 'data: refresh volleyball club rosters');
      const upstream = (file: string, text: string, message: string) => {
        put(seed, file, text);
        commitAll(seed, message);
        git(seed, 'push', '-q', origin, 'main');
      };
      // The same refresh, already pushed (an earlier run's): the rebase drops this run's commit as already applied.
      if (opts.samePatch) upstream(FILE_PATH, '{"copy": 2}\n', 'data: refresh volleyball club rosters (earlier)');
      // A person's commit, pushed during the run: it changes the ties.
      if (opts.moved) upstream('clubs.txt', 'ties 2\n', 'a tie moved');
      if (opts.refuse) fakeCommands(path.join(origin, 'hooks'), { 'pre-receive': 'exit 1' });
      const bin = fakeCommands(path.join(dir, 'bin'), {
        pnpm: [
          '[ "$1" = --silent ] && shift',
          'if [ "$1" = test ]; then echo "suite on $(cat clubs.txt) / $(cat data/volleyball/club-rosters.json)" >> "$CALLS"; [ "$SUITE_SLEEP" = 0 ] || exec sleep "$SUITE_SLEEP"; exit "$SUITE_STATUS"; fi',
          'if [ "$1" = moved-club-ties:volleyball ] && [ "$2" = --write ]; then echo "write" >> "$CALLS"; [ -z "$REWRITE" ] || echo \'{"copy": 2, "staleCitations": 1}\' > data/volleyball/club-rosters.json; exit 0; fi',
          'if [ "$1" = club-rosters-changed ]; then echo "compare $(cat "$2") / $(cat "$3")" >> "$CALLS"; echo "$VERDICT"; exit 0; fi',
          // The two reports, run again on the tree to be pushed: counts the summary and the issue then read.
          'if [ "$1" = moved-club-ties:volleyball ] && [ "$2" = --json ]; then echo \'{"findings": [1, 2], "past": [], "carried": [3]}\' > "$3"; echo "moved again"; exit 0; fi',
          'if [ "$1" = compare-club-rosters:volleyball ] && [ "$2" = --json ]; then echo \'[{"outcome": "match", "tie": "none"}]\' > "$3"; echo "compared again"; exit 0; fi',
          'exit 9',
        ].join('\n'),
      });
      mkdirSync(temp);
      const r = runShell(runBlock(step).replace(/sleep \$\(\(i \* 5\)\)/g, 'true'), {
        cwd: repo,
        bin,
        env: { RUNNER_TEMP: temp, GITHUB_REF_NAME: 'main', SUITE_STATUS: String(opts.suite ?? 0), SUITE_SLEEP: String(opts.sleep ?? 0), VERDICT: opts.verdict ?? 'changed: 1 rosters changed', SUITE_TIMEOUT: opts.timeout ?? /SUITE_TIMEOUT: (\S+)/.exec(step)![1], REWRITE: opts.rewrite ? '1' : '' },
      });
      return {
        ...r,
        moved: textOf(path.join(temp, 'moved.txt')) ?? '',
        // The origin's history, newest first, and its copy.
        log: git(origin, 'log', '--format=%s', 'main').split('\n'),
        pushed: git(origin, 'show', `main:${FILE_PATH}`),
        reason: textOf(path.join(temp, 'held-reason.txt')) ?? '',
      };
    }

    it('pushes the tested commit as it is when nothing moved under it: no second write, no second suite', () => {
      const r = push({});
      expect(r.status).toBe(0);
      expect(r.output).toBe('state=pushed');
      expect(r.calls).toEqual([]);
      expect(r.log).toEqual(['data: refresh volleyball club rosters', 'base']);
    });

    it('after a rebase onto a commit pushed during the run, writes the stale citations, compares with the new base and runs the whole suite on the tree it then pushes, and runs both reports again on it', () => {
      const r = push({ moved: true });
      expect(r.status).toBe(0);
      expect(r.outputs).toEqual({ state: 'pushed', moved_rows: '2', past_rows: '0', carried_rows: '1', compare_rows: '1' });
      expect(r.calls).toEqual(['write', 'compare {"copy": 1} / {"copy": 2}', 'suite on ties 2 / {"copy": 2}']);
      expect(r.moved).toBe('moved again\n');
      expect(r.log).toEqual(['data: refresh volleyball club rosters', 'a tie moved', 'base']);
    });

    it('holds, pushing nothing, when the copy against the new base is refused as short or is no change', () => {
      for (const verdict of ['refused: ncva-power-2026: 600 of the 600 teams it listed are not listed now', 'unchanged: only the read\'s time and the notes\' dates differ']) {
        const r = push({ moved: true, verdict });
        expect(r.status).toBe(0);
        expect(r.outputs.state, verdict).toBe('held');
        expect(r.log).toEqual(['a tie moved', 'base']);
        expect(r.reason).toContain(`the copy against the new base's is not a change to push (${verdict}); nothing was pushed`);
        expect(r.calls.some((c) => c.startsWith('suite'))).toBe(false);
      }
    });

    it('treats a refresh upstream already holds (the rebase dropped the commit) as pushed, never amending upstream’s commit', () => {
      const r = push({ samePatch: true });
      expect(r.status).toBe(0);
      expect(r.outputs).toEqual({ state: 'pushed', already: 'true' });
      expect(r.stdout).toContain('upstream already held this run\'s refresh');
      expect(r.log).toEqual(['data: refresh volleyball club rosters (earlier)', 'base']);
      // The stored list changed against upstream's ties: a commit of its own on top, tested and pushed.
      const w = push({ samePatch: true, rewrite: true });
      expect(w.outputs).toMatchObject({ state: 'pushed', already: 'true' });
      expect(w.log).toEqual(["data: volleyball club rosters' stale citations after the refresh", 'data: refresh volleyball club rosters (earlier)', 'base']);
      expect(w.pushed).toBe('{"copy": 2, "staleCitations": 1}');
      expect(w.calls).toEqual(['write', 'compare {"copy": 2} / {"copy": 2, "staleCitations": 1}', 'suite on ties 1 / {"copy": 2, "staleCitations": 1}']);
    });

    it('amends its own commit when the stored list changed after the rebase, and tests and pushes that', () => {
      const r = push({ moved: true, rewrite: true });
      expect(r.outputs.state).toBe('pushed');
      expect(r.calls).toEqual(['write', 'compare {"copy": 1} / {"copy": 2, "staleCitations": 1}', 'suite on ties 2 / {"copy": 2, "staleCitations": 1}']);
      expect(r.pushed).toBe('{"copy": 2, "staleCitations": 1}');
      expect(r.log).toEqual(['data: refresh volleyball club rosters', 'a tie moved', 'base']);
    });

    it('pushes nothing when the suite fails after the rebase: the copy is held, the reason written, and the step (the run) stays green', () => {
      const r = push({ moved: true, suite: 1 });
      expect(r.status).toBe(0);
      expect(r.output).toBe('state=held');
      expect(r.moved).toBe('');
      expect(r.log).toEqual(['a tie moved', 'base']);
      expect(r.pushed).toBe('{"copy": 1}');
      expect(r.reason).toContain('the whole suite (pnpm test) failed or did not finish within 10m, so nothing was pushed');
    });

    it('holds, and pushes nothing, when the suite does not finish in time after the rebase', () => {
      expect(step).toMatch(/^\s+SUITE_TIMEOUT: \d+m$/m);
      const r = push({ moved: true, sleep: 30, timeout: '1s' });
      expect(r.status).toBe(0);
      expect(r.output).toBe('state=held');
      expect(r.log).toEqual(['a tie moved', 'base']);
      expect(r.reason).toContain('did not finish within 1s, so nothing was pushed');
    });

    it('fails the step after three refused pushes, saying so in its output for the issue', () => {
      const r = push({ refuse: true });
      expect(r.status).toBe(1);
      expect(r.output).toBe('state=failed');
      expect(r.log).toEqual(['base']);
    });
  });
});
