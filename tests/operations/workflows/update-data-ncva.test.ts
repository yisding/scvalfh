/**
 * The NCVA league refresh (update-data-ncva.yml): two fixed lines a day, its own concurrency group, the default branch
 * only, a date guard after the league's last night, and the steps' own shell. The scripts it runs have tests of their
 * own beside this folder: ncva-refresh, ncva-push and ncva-refresh-issue; the fetch itself is tests/scripts/fetch-ncva.test.ts.
 */
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { firings, hoursOf } from '../../support/cron';
import { REPO } from '../../support/helpers';
import { commitAll, git, gitInit, put, runShell, scratchDir } from '../../support/shell';
import { cronLines, inlineActions, otherWorkflows, pinnedActions, readWorkflow, runBlock, runScripts, stepBody, stepNames, uncommented } from '../../support/workflow';

describe('the NCVA league refresh (update-data-ncva.yml)', () => {
  const FILE = 'update-data-ncva.yml';
  const yml = readWorkflow(FILE);
  const code = uncommented(yml);
  const steps = stepNames(yml);
  const at = (name: string) => steps.indexOf(name);
  const crons = cronLines(yml);
  const OTHERS = otherWorkflows(FILE);
  const windowStep = stepBody(yml, 'League window');
  const readBefore = /NCVA_READ_BEFORE: '([^']+)'/.exec(windowStep)?.[1] ?? '';
  /** The window job's step at an instant. */
  function window(now: string) {
    const r = runShell(runBlock(windowStep), { env: { NOW: now, NCVA_READ_BEFORE: readBefore } });
    return { status: r.status, inWindow: r.outputs.in_window, now: r.outputs.now ?? '', stdout: r.stdout, summary: r.summary };
  }
  /** Which instants a scheduled run does its work at: each cron firing the window lets through. */
  const working = (from: string, to: string) =>
    crons
      .flatMap((c) => firings(c, Date.parse(from), Date.parse(to)))
      .sort()
      .filter((t) => window(`${t}:00Z`).inWindow === 'true');

  it('has the plan\'s two fixed lines, 13:20 and 07:20 UTC, every day from December to May, and a manual run with no inputs', () => {
    expect(crons).toEqual(['20 13 * 1-5,12 *', '20 7 * 1-5,12 *']);
    const days = (cron: string) => new Set(firings(cron, Date.parse('2026-12-12T00:00:00Z'), Date.parse('2027-05-25T00:00:00Z')).map((t) => t.slice(0, 10)));
    for (const c of crons) expect(days(c).size, c).toBe(164);
    expect(firings(crons[0], Date.parse('2027-01-09T00:00:00Z'), Date.parse('2027-01-10T00:00:00Z'))).toEqual(['2027-01-09T13:20']);
    expect(firings(crons[1], Date.parse('2027-01-09T00:00:00Z'), Date.parse('2027-01-10T00:00:00Z'))).toEqual(['2027-01-09T07:20']);
    // No run June to November.
    expect(crons.flatMap((c) => firings(c, Date.parse('2027-06-01T00:00:00Z'), Date.parse('2027-12-01T00:00:00Z')))).toEqual([]);
    expect(yml).toMatch(/^ {2}workflow_dispatch:\n\npermissions:/m);
  });

  it('starts on no :00 minute, in hours no other workflow\'s cron uses (clear of the shared update-data group\'s hours)', () => {
    const hours = new Set(crons.flatMap((c) => [...hoursOf(c)]));
    expect([...hours].sort((a, b) => a - b)).toEqual([7, 13]);
    for (const c of crons) expect(c.split(' ')[0], c).not.toBe('0');
    const clash = (cron: string) => [...hoursOf(cron)].filter((h) => hours.has(h));
    for (const other of OTHERS) {
      for (const cron of cronLines(readWorkflow(other))) expect(clash(cron), `${other}: ${cron}`).toEqual([]);
    }
    // The check catches a line of every hour, or every other one, and passes one clear of 7 and 13.
    expect(clash('15 * * * *')).toEqual([7, 13]);
    expect(clash('15 */2 * * *')).toEqual([]);
    expect(clash('15 1-23/2 * * *')).toEqual([7, 13]);
    expect(clash('15 6,8 * * *')).toEqual([]);
  });

  it('works on every run to the night read of the league\'s last day (07:20 UTC on May 24, 2027) and on none after, in any year', () => {
    // The league's last day as TM2Sign lists it (event 2585's event_dates, captured 2026-12-06).
    const event = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'tm2sign', 'event-2585-2026-12-06T1318Z.json'), 'utf8')) as { event_dates: string[] };
    expect(event.event_dates.at(-1)).toBe('2027-05-23');
    const runs = working('2027-05-22T00:00:00Z', '2027-05-26T00:00:00Z');
    expect(runs).toEqual(['2027-05-22T07:20', '2027-05-22T13:20', '2027-05-23T07:20', '2027-05-23T13:20', '2027-05-24T07:20']);
    // 07:20 UTC on May 24 is 00:20 PDT: the night read of May 23, Pacific. GitHub starts a run late: still read hours late.
    expect(window('2027-05-24T07:20:00Z')).toMatchObject({ status: 0, inWindow: 'true' });
    expect(window('2027-05-24T11:59:59Z')).toMatchObject({ status: 0, inWindow: 'true' });
    expect(window('2027-05-24T12:00:00Z')).toMatchObject({ status: 0, inWindow: 'false' });
    expect(window('2027-05-24T13:20:00Z')).toMatchObject({ status: 0, inWindow: 'false' });
    expect(window('2026-12-12T13:20:00Z')).toMatchObject({ status: 0, inWindow: 'true' });
    expect(window('2027-01-09T07:20:00Z')).toMatchObject({ status: 0, inWindow: 'true' });
    expect(window('2027-12-01T07:20:00Z')).toMatchObject({ status: 0, inWindow: 'false' });
    expect(working('2027-05-24T12:00:00Z', '2028-06-01T00:00:00Z')).toEqual([]);
    // A clock it cannot read stops the job, never runs it.
    expect(window('yesterday').status).toBe(1);
    // Every day from the workflow's landing to the league's last night: both lines.
    const all = working('2026-12-12T00:00:00Z', '2027-05-25T00:00:00Z');
    expect(all).toHaveLength(2 * 163 + 1);
  });

  it('says on every run past the window that it read nothing and that the registry and the date must be turned over (review M2)', () => {
    const past = window('2027-12-01T07:20:00Z');
    expect(past.stdout.split('\n').filter((l) => l.startsWith('::'))).toEqual([
      expect.stringMatching(/^::warning title=NCVA league window passed::2027-12-01T07:20:00Z is not before 2027-05-24T12:00:00Z: nothing is read\. .*src\/domain\/club-season\/ncva-events\.ts.*NCVA_READ_BEFORE/),
    ]);
    expect(past.summary).toContain('this run read nothing. Turn the registry (src/domain/club-season/ncva-events.ts) and NCVA_READ_BEFORE over');
    const inside = window('2027-01-09T07:20:00Z');
    expect(inside.stdout).not.toContain('::warning');
    expect(inside.summary).not.toContain('read nothing');
  });

  it('writes no ${{ }} expression into any run block: every value reaches a script through env (review S7)', () => {
    const scripts = runScripts(yml);
    expect(scripts.length).toBeGreaterThanOrEqual(6);
    for (const script of scripts) expect(script).not.toContain('${{');
  });

  it('tells the issue a push that failed with no state of its own as failed, and gives the push step the refresh\'s state (review S7)', () => {
    const PUSH = "PUSH: ${{ steps.push.outputs.state || (steps.push.outcome == 'failure' && 'failed') || '' }}";
    expect(stepBody(yml, 'NCVA refresh issue')).toContain(PUSH);
    expect(stepBody(yml, 'Summary')).toContain(PUSH);
    expect(stepBody(yml, 'NCVA refresh issue')).toContain('GATE: ${{ steps.refresh.outputs.gate }}');
    expect(stepBody(yml, 'Push')).toContain('STATE: ${{ steps.refresh.outputs.state }}');
    // The issue hears the gate on the withdrawal alone and the push's gate after a rebase too (second review, 5), and
    // the push the withdrawal alone's files and counts (second review, 1).
    for (const step of ['NCVA refresh issue', 'Summary']) {
      expect(stepBody(yml, step), step).toContain('WGATE: ${{ steps.refresh.outputs.wgate }}');
      expect(stepBody(yml, step), step).toContain('REGATE: ${{ steps.push.outputs.gate }}');
    }
    expect(stepBody(yml, 'Push')).toContain('WITHDRAWALS: ${{ steps.refresh.outputs.withdrawals }}');
    expect(stepBody(yml, 'Push')).toContain('WCHANGE: ${{ steps.refresh.outputs.wchange }}');
  });

  it('names the repository in every step that runs gh (second review, 10)', () => {
    // What a step runs: its block, or its one-line `run:`, without comments.
    const command = (name: string) => uncommented(runBlock(stepBody(yml, name)) || (/^\s*run: (.+)$/m.exec(stepBody(yml, name))?.[1] ?? ''));
    const ghSteps = steps.filter((name) => /(^|[\s;(|&])gh /m.test(command(name)) || /ncva-refresh-issue\.sh/.test(command(name)));
    expect(ghSteps).toEqual(['NCVA refresh issue']);
    for (const name of ghSteps) expect(stepBody(yml, name), name).toContain('GH_REPO: ${{ github.repository }}');
  });

  it('runs only on the default branch: a scheduled run, or a manual run there; the refresh job only inside the window', () => {
    expect(yml).toMatch(/^ {2}window:\n(?: {4}#.*\n)* {4}if: github\.event_name == 'schedule' \|\| github\.ref_name == github\.event\.repository\.default_branch\n/m);
    expect(yml).toMatch(/^ {2}refresh:\n {4}needs: window\n {4}if: needs\.window\.outputs\.in_window == 'true'\n/m);
    // The window job checks nothing out and installs nothing.
    const windowJob = yml.slice(yml.indexOf('\n  window:\n'), yml.indexOf('\n  refresh:\n'));
    expect(windowJob).not.toMatch(/uses: |pnpm/);
    // The checkout is of the branch's tip, so a run queued behind another builds on its commit.
    expect(stepBody(yml, 'Check out')).toContain('ref: ${{ github.ref_name }}');
    expect(code).not.toMatch(/\$\{\{\s*inputs\./);
    expect(yml).not.toMatch(/workflow_dispatch:\n {4}inputs:/);
  });

  it('has its own concurrency group, update-data-ncva, never cancelled, which no other workflow takes', () => {
    expect(yml).toMatch(/^concurrency:\n {2}group: update-data-ncva\n {2}cancel-in-progress: false$/m);
    expect(code).not.toMatch(/group: update-data\b(?!-ncva)/);
    for (const other of OTHERS) expect(readWorkflow(other), other).not.toMatch(/group: update-data-ncva\b/);
  });

  it('holds the least permissions it needs, and needs no secret but the default token', () => {
    expect(yml).toMatch(/^permissions:\n {2}contents: write\n {2}issues: write\n\n/m);
    // The window job reads the clock and needs no token (review M4); no other job or step widens the workflow's.
    expect([...yml.matchAll(/^\s*permissions:.*$/gm)].map((m) => m[0].trim())).toEqual(['permissions:', 'permissions: {}']);
    expect(yml.slice(yml.indexOf('\n  window:\n'), yml.indexOf('\n  refresh:\n'))).toMatch(/^ {4}permissions: \{\}$/m);
    expect(code).not.toMatch(/\bsecrets\./);
    expect([...code.matchAll(/\$\{\{ ([^}]*(?:github\.token|GITHUB_TOKEN)[^}]*) \}\}/g)].map((m) => m[1])).toEqual(['github.token']);
  });

  it('pins each action as every other workflow pins it', () => {
    const run = inlineActions(yml);
    const mine = pinnedActions(run);
    expect(mine).toEqual([
      ['actions/checkout', 'v7'],
      ['pnpm/action-setup', 'v6'],
      ['actions/setup-node', 'v7'],
    ]);
    const theirs = new Map<string, Set<string>>();
    for (const other of OTHERS) for (const [action, pin] of pinnedActions(inlineActions(readWorkflow(other)))) theirs.set(action, new Set([...(theirs.get(action) ?? []), pin]));
    for (const [action, pin] of mine) expect([...(theirs.get(action) ?? [])], action).toEqual([pin]);
    expect(stepBody(run, 'Set up Node')).toContain("node-version-file: '.nvmrc'");
    const names = stepNames(run);
    expect(names).toContain('Set up pnpm');
    expect(names.indexOf('Set up pnpm')).toBeLessThan(names.indexOf('Set up Node'));
  });

  it('refreshes, commits, pushes, then summarises, files the issue and gives its verdict, and is red only when nobody would hear of it', () => {
    const order = ['Check out', 'Install dependencies', 'Refresh the league', 'Commit the data that changed', 'Push', 'Summary', 'NCVA refresh issue', 'Fail the run if the refresh did not finish'].map(at);
    expect(order.every((i) => i >= 0), steps.join(' | ')).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(stepBody(yml, 'Refresh the league')).toContain('run: bash scripts/refresh/ncva-refresh.sh');
    expect(stepBody(yml, 'Push')).toContain('run: bash scripts/refresh/ncva-push.sh "${GITHUB_REF_NAME}"');
    expect(stepBody(yml, 'NCVA refresh issue')).toContain('run: bash scripts/refresh/ncva-refresh-issue.sh');
    for (const s of ['Commit the data that changed', 'Push']) expect(stepBody(yml, s), s).toContain("if: steps.refresh.outputs.commit == 'true'");
    for (const s of ['Summary']) expect(stepBody(yml, s), s).toMatch(/^\s+if: always\(\)$/m);
    for (const s of ['NCVA refresh issue', 'Fail the run if the refresh did not finish']) expect(stepBody(yml, s), s).toContain("if: always() && steps.refresh.outcome != 'skipped'");
    // Only the issue may fail quietly; the last step says so when it did.
    expect([...code.matchAll(/continue-on-error: true/g)]).toHaveLength(1);
    expect(stepBody(yml, 'NCVA refresh issue')).toMatch(/^\s+continue-on-error: true$/m);
    const final = (env: Record<string, string>) => {
      const r = runShell(runBlock(stepBody(yml, 'Fail the run if the refresh did not finish')), { env: { STATE: 'unchanged', COMMIT: 'skipped', ISSUE: 'success', ...env } });
      return { status: r.status, out: r.stdout };
    };
    expect(final({})).toEqual({ status: 0, out: '' });
    // A failed fetch, a refusal, a held file: green (the issue says it).
    for (const STATE of ['failed', 'refused', 'held', 'flag-off', 'withdrawn', 'no-age-groups']) expect(final({ STATE }).status, STATE).toBe(0);
    expect(final({ STATE: '' })).toMatchObject({ status: 1, out: expect.stringContaining('did not reach a verdict') });
    expect(final({ STATE: 'written', COMMIT: 'failure' })).toMatchObject({ status: 1, out: expect.stringContaining('the commit failed') });
    expect(final({ ISSUE: 'failure' })).toMatchObject({ status: 1, out: expect.stringContaining('the issue could not be written') });
    // The timeouts (review S2): ONE bound for each part of the gate, set once on the job, so the gate before the commit and
    // the gate after a rebase run under the same bounds; the scripts' own defaults are the same numbers; each step holds
    // what it runs, and the job holds every step.
    const minutes = (s: string) => Number(/timeout-minutes: (\d+)/.exec(stepBody(yml, s))![1]);
    const job = yml.slice(yml.indexOf('\n  refresh:\n'), yml.indexOf('\n    steps:\n', yml.indexOf('\n  refresh:\n')));
    const jobBound = (v: string) => Number(new RegExp(`^ {6}${v}: (\\d+)m$`, 'm').exec(job)?.[1]);
    const suite = jobBound('SUITE_TIMEOUT');
    const build = jobBound('BUILD_TIMEOUT');
    expect(suite).toBe(25);
    expect(build).toBe(25);
    expect([...code.matchAll(/SUITE_TIMEOUT: /g)], 'SUITE_TIMEOUT set once').toHaveLength(1);
    expect([...code.matchAll(/BUILD_TIMEOUT: /g)], 'BUILD_TIMEOUT set once').toHaveLength(1);
    const gateScript = readFileSync(path.join(REPO, 'scripts', 'refresh', 'ncva-gate.sh'), 'utf8');
    expect(gateScript).toContain(`suite_timeout="\${SUITE_TIMEOUT:-${suite}m}"`);
    expect(gateScript).toContain(`build_timeout="\${BUILD_TIMEOUT:-${build}m}"`);
    for (const other of ['ncva-refresh.sh', 'ncva-push.sh']) expect(readFileSync(path.join(REPO, 'scripts', 'refresh', other), 'utf8'), other).not.toMatch(/SUITE_TIMEOUT:-|BUILD_TIMEOUT:-/);
    const fetchBound = Number(/FETCH_TIMEOUT: (\d+)m/.exec(stepBody(yml, 'Refresh the league'))![1]);
    // Every bound is `timeout -k 30s`: half a minute more each. The refresh's worst case is the fetch and two gates (the
    // whole read, then the withdrawal alone: second review, 1).
    const kill = 0.5;
    const gateWorst = suite + kill + build + kill;
    expect(minutes('Refresh the league')).toBeGreaterThan(fetchBound + kill + 2 * gateWorst);
    const refreshScript = uncommented(readFileSync(path.join(REPO, 'scripts', 'refresh', 'ncva-refresh.sh'), 'utf8'));
    expect([...refreshScript.matchAll(/^\s*run_gate /gm)]).toHaveLength(2);
    // The push gates ONCE a run (second review, 6): one install, when the rebase changed the dependencies, and one gate.
    const pushScript = uncommented(readFileSync(path.join(REPO, 'scripts', 'refresh', 'ncva-push.sh'), 'utf8'));
    expect([...pushScript.matchAll(/ncva-gate\.sh/g)]).toHaveLength(1);
    expect(pushScript).toMatch(/if \[ "\$gated" = true \]; then/);
    const install = Number(/INSTALL_TIMEOUT: (\d+)m/.exec(stepBody(yml, 'Push'))![1]);
    expect(pushScript).toContain(`install_timeout="\${INSTALL_TIMEOUT:-${install}m}"`);
    expect(minutes('Push')).toBeGreaterThan(install + kill + gateWorst);
    // ...and no more than that with room: it does not hide a second gate.
    expect(minutes('Push')).toBeLessThan(install + kill + 2 * gateWorst);
    expect(Number(/^ {4}timeout-minutes: (\d+)$/m.exec(job)![1])).toBeGreaterThan(minutes('Refresh the league') + minutes('Push'));
  });

  it('commits only the event files the refresh names, under a message of counts, and stages nothing else', () => {
    const step = stepBody(yml, 'Commit the data that changed');
    expect(step).toContain('FILES: ${{ steps.refresh.outputs.files }}');
    expect(uncommented(step)).not.toMatch(/git add (-A|\.)/);
    // The message's words come through env, never an expression written into the script.
    expect(runBlock(step)).not.toContain('${{');
    const dir = scratchDir();
    const EVENT_FILE = 'data/volleyball/ncva-power-league-2026-27.json';
    gitInit(dir);
    put(dir, 'data/volleyball/ncva-power-league-2025-26.json', 'archive\n');
    put(dir, 'other.txt', '1\n');
    commitAll(dir, 'base');
    put(dir, EVENT_FILE, 'first read\n');
    put(dir, 'other.txt', '2\n');
    const commit = (env: Record<string, string>) => {
      const r = runShell(runBlock(step), {
        cwd: dir,
        env: { STATE: 'written', FILES: EVENT_FILE, CHANGE: 'power-league 2026-27: 12 of 400 matches scored', JUDGED: '2027-01-09T13:20:00Z', ...env },
      });
      expect(r.status, r.stderr).toBe(0);
      return git(dir, 'show', '--name-only', '--format=%s', 'HEAD').split('\n');
    };
    expect(commit({})).toEqual([
      expect.stringMatching(/^data: refresh NCVA \d{4}-\d{2}-\d{2} · a fact of the file changed · power-league 2026-27: 12 of 400 matches scored$/),
      '',
      'data/volleyball/ncva-power-league-2026-27.json',
    ]);
    expect(git(dir, 'status', '--porcelain')).toBe('M other.txt');
    // The withdrawal alone says so.
    put(dir, EVENT_FILE, 'alone\n');
    expect(commit({ STATE: 'withdrawn', CHANGE: 'power-league 2026-27: 300 of 390 matches scored', JUDGED: '2027-01-10T07:20:00Z' })[0]).toBe(
      'data: withdraw NCVA results 2027-01-09 · a public flag turned off · the withdrawal alone · power-league 2026-27: 300 of 390 matches scored',
    );
  });

  it('dates the commit by the league day: the night read after daylight time starts is still the day it follows (second review, 8)', () => {
    const step = stepBody(yml, 'Commit the data that changed');
    // The day comes from the instant the window job judged (its output `now`), through env, never this step's clock.
    expect(yml).toMatch(/^ {6}now: \$\{\{ steps\.check\.outputs\.now \}\}$/m);
    expect(runBlock(windowStep)).toContain('echo "now=${now}" >> "$GITHUB_OUTPUT"');
    expect(step).toContain('JUDGED: ${{ needs.window.outputs.now }}');
    const block = runBlock(step);
    // The block up to the day: its check of the time, then DAY. `clock` is what the step's own `date` would read
    // (NOW, the stand-in the step read before the pull request's review); `judged` the window job's output.
    const head = block.slice(0, block.indexOf('\n', block.indexOf('DAY=')));
    const dayAt = (judged: string, clock = judged) => {
      const r = runShell(`set -u\n${head}\necho "$DAY"`, { env: { NOW: clock, JUDGED: judged } });
      return r.status === 0 ? r.stdout.trim() : `exit ${r.status}`;
    };
    // The window job's own output for an instant, as the commit step receives it.
    const judgedBy = (now: string) => window(now).now;
    const day = (now: string) => dayAt(judgedBy(now));
    // Pacific standard time: the night read (07:20 UTC, 23:20 PST) and the morning read (13:20 UTC, 05:20 PST).
    expect(day('2027-01-10T07:20:00Z')).toBe('2027-01-09');
    expect(day('2027-01-09T13:20:00Z')).toBe('2027-01-09');
    // Pacific daylight time: the night read is 00:20 PDT, already the next day; it is dated the league day it follows.
    expect(day('2027-05-24T07:20:00Z')).toBe('2027-05-23');
    expect(day('2027-05-23T13:20:00Z')).toBe('2027-05-23');
    // The night read of the change itself (Mar 14, 2027) and a run that starts late.
    expect(day('2027-03-14T07:20:00Z')).toBe('2027-03-13');
    expect(day('2027-03-15T07:20:00Z')).toBe('2027-03-14');
    expect(day('2027-05-24T09:20:00Z')).toBe('2027-05-23');
    // A night read started late, at 12:40 UTC (04:40 PST, the league day Jan 9), whose gate ran past 13:00 UTC, the
    // date line: it commits at 13:50, and is still dated Jan 9 (the pull request's review).
    expect(dayAt(judgedBy('2027-01-10T12:40:00Z'), '2027-01-10T13:50:00Z')).toBe('2027-01-09');
    // No time from the window job (or one its regex would refuse) fails the step rather than dating by the clock.
    expect(dayAt('', '2027-01-10T13:50:00Z')).toBe('exit 1');
    expect(dayAt('2027-01-10 12:40', '2027-01-10T13:50:00Z')).toBe('exit 1');
  });

  it('writes a summary whose source text (the fetch log, the reason) is fenced, and says what is missing', () => {
    const summary = stepBody(yml, 'Summary');
    const dir = scratchDir();
    const summarise = (env: Record<string, string>) => {
      const r = runShell(runBlock(summary), { cwd: REPO, env: { RUNNER_TEMP: dir, ...env } });
      expect(r.status, r.stderr).toBe(0);
      return r.summary;
    };
    put(dir, 'ncva-fetch.log', 'fetch-ncva: rows of one team named two ways: g16x: Team ```` Name\n');
    put(dir, 'ncva-reason.txt', 'pnpm fetch-ncva failed (exit 1)\n``` closed?\n');
    const text = summarise({ STATE: 'failed', FETCH: '1', GATE: 'not run', REGATE: '', CHANGE: '', HIDDEN: '', RESTORED: 'true', COMMIT: 'skipped', PUSH: '' });
    expect(text).toContain('- verdict: `failed` (fetch exit `1`; the gate: `not run`; on the withdrawal alone: `not run`; after a rebase: `not run`)');
    expect(text).toContain('`````\nfetch-ncva: rows of one team named two ways: g16x: Team ```` Name\n`````');
    expect(text).toContain('````\npnpm fetch-ncva failed (exit 1)\n``` closed?\n````');
    rmSync(path.join(dir, 'ncva-fetch.log'));
    rmSync(path.join(dir, 'ncva-reason.txt'));
    const bare = summarise({ STATE: '' });
    expect(bare).toContain('- verdict: `did not finish`');
    expect(bare).toContain('(the fetch did not run: see the run\'s log)');
    expect(runBlock(summary)).not.toMatch(/echo '```'/);
  });
});
