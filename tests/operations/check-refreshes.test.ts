/**
 * scripts/refresh/check-refreshes.ts, the hourly look at every workflow of main: which it takes for failing, which for
 * never started, and what it does about each. GitHub is a stand-in `gh`.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { stateOf, type Run } from '../../scripts/refresh/check-refreshes';
import { fakeCommands, put, runScriptFile, scratchDir } from '../support/shell';
import { readWorkflow } from '../support/workflow';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-24T15:47:00Z');
let id = 0;
const run = (at: string | number, conclusion: string | null, more: Partial<Run> = {}): Run => ({
  id: ++id,
  event: 'schedule',
  status: conclusion === null ? 'in_progress' : 'completed',
  conclusion,
  created_at: typeof at === 'number' ? new Date(at).toISOString() : `${at}:00Z`,
  html_url: `https://github.com/o/r/actions/runs/${id}`,
  run_attempt: 1,
  ...more,
});
const TWICE_A_DAY = ['30 5 * 1-3,11-12 *', '30 14 * 1-3,11-12 *'];

describe('what the runs say of a workflow', () => {
  it('is failing from the first failed run after the last good one', () => {
    const good = run('2026-12-22T14:35', 'success');
    const failed = ['2026-12-24T14:36', '2026-12-24T05:36', '2026-12-23T14:36', '2026-12-23T05:36'].map((at) => run(at, 'failure'));
    expect(stateOf([...failed, good, run('2026-12-22T05:36', 'failure')], TWICE_A_DAY, NOW)).toEqual({ kind: 'failing', failed, good });
    expect(stateOf([failed[0]!], TWICE_A_DAY, NOW)).toEqual({ kind: 'failing', failed: [failed[0]], good: null });
  });

  it('waits half an hour, in which the next run of a tournament is often good', () => {
    const good = run('2026-12-24T15:17', 'success');
    expect(stateOf([run('2026-12-24T15:37', 'failure'), run('2026-12-24T15:27', 'failure'), good], [], NOW)).toEqual({ kind: 'unknown' });
    expect(stateOf([run('2026-12-24T15:47', 'success'), run('2026-12-24T15:07', 'failure')], [], NOW).kind).toBe('well');
  });

  it.each(['timed_out', 'startup_failure'])('counts one that ended as %s', (conclusion) => {
    expect(stateOf([run('2026-12-24T14:36', conclusion)], TWICE_A_DAY, NOW).kind).toBe('failing');
  });

  it('takes cancelled runs for replaced ones, until half a day has brought no other', () => {
    const good = run('2026-12-23T14:35', 'success');
    expect(stateOf([run('2026-12-24T05:36', 'cancelled'), good], TWICE_A_DAY, NOW).kind).toBe('well');
    expect(stateOf([run('2026-12-24T03:36', 'cancelled'), good], TWICE_A_DAY, NOW).kind).toBe('failing');
  });

  it('is missed when half a day has passed since a line was due and nothing has begun since', () => {
    const good = run('2026-12-23T14:35', 'success');
    const at = (now: string) => stateOf([good], TWICE_A_DAY, Date.parse(`${now}Z`));
    expect(at('2026-12-24T17:29')).toEqual({ kind: 'well' });
    expect(at('2026-12-24T17:31')).toEqual({ kind: 'missed', due: '2026-12-24T05:30' });
    expect(stateOf([run('2026-12-24T17:00', null), good], TWICE_A_DAY, Date.parse('2026-12-24T17:31Z')).kind).toBe('well');
  });

  it('says nothing of one that is over for the year', () => {
    expect(stateOf([], ['7,17 14-22 26 11 *'], NOW)).toEqual({ kind: 'unknown' });
  });
});

/** Looks at one workflow, `daily.yml`, with these runs, the last of which failed at `step`. */
function look(runs: Run[], { step = 'Fetch results', open = [] as string[] } = {}) {
  const dir = scratchDir();
  put(dir, '.github/workflows/daily.yml', "on:\n  schedule:\n    - cron: '30 5 * * *'\n");
  put(dir, '.github/workflows/called.yml', 'on:\n  workflow_call:\n');
  put(dir, 'runs.json', JSON.stringify({ workflow_runs: runs }));
  put(dir, 'jobs.json', JSON.stringify({ jobs: [{ conclusion: 'failure', steps: [{ name: 'Before', conclusion: 'success' }, { name: step, conclusion: 'failure' }] }] }));
  put(dir, 'issues.json', JSON.stringify(open.map((title, i) => ({ title, number: i + 7 }))));
  const gh = `echo "$*" >> "$CALLS"
case "$*" in
  api*/workflows/daily.yml/*) cat runs.json ;;
  api*/jobs) cat jobs.json ;;
  'issue list'*) cat issues.json ;;
  'issue create'* | 'issue edit'*) sed 's/^/> /' >> "$CALLS" ;;
esac`;
  const done = runScriptFile('scripts/refresh/check-refreshes.ts', [], { cwd: dir, bin: fakeCommands(path.join(dir, 'bin'), { gh }), env: { GITHUB_REPOSITORY_OWNER: 'owner' } });
  expect(done.status, done.stderr).toBe(0);
  return { ...done, did: done.calls.filter((call) => !/^(api|issue list|> )/.test(call)), said: done.calls.filter((call) => call.startsWith('> ')).join('\n') };
}

const TITLE = 'Failing on main: daily';
const ago = (hours: number, conclusion: string | null, more?: Partial<Run>) => run(Date.now() - hours * HOUR, conclusion, more);

describe('what it does about it', () => {
  it('opens an issue for a failing workflow, assigned to the owner, with the last good run, the first bad one and the step', () => {
    const runs = [ago(1, 'failure'), ago(10, 'failure'), ago(24, 'success')];
    const { did, said } = look(runs);
    expect(did).toEqual([`issue create --title ${TITLE} --assignee owner --body-file -`]);
    expect(said).toContain('Runs that failed since: 2');
    expect(said).toContain('at the step “Fetch results”');
    for (const { html_url } of runs) expect(said).toContain(html_url);
  });

  it('keeps the one that is open up to date, and closes it after a good run', () => {
    expect(look([ago(1, 'failure')], { open: [TITLE] }).did).toEqual(['issue edit 7 --body-file -']);
    expect(look([ago(1, 'success')], { open: [TITLE] }).did).toEqual(['issue close 7 --comment It has had a good run.']);
    expect(look([ago(1, 'success')]).did).toEqual([]);
  });

  it('repeats a run that failed before it read anything, once', () => {
    const first = ago(1, 'failure');
    expect(look([first, ago(10, 'success')], { step: 'Check out' }).did).toEqual([`run rerun ${first.id} --failed`]);
    expect(look([{ ...first, run_attempt: 2 }, ago(10, 'success')], { step: 'Check out' }).did).toEqual([expect.stringContaining('issue create')]);
  });

  it('starts one that never came', () => {
    expect(look([ago(72, 'success')]).did).toEqual(['workflow run daily.yml --ref main']);
  });

  it('leaves a called workflow to its callers', () => {
    expect(look([]).calls.join()).not.toContain('called.yml');
  });
});

it('runs every hour, with what it needs and no more', () => {
  const text = readWorkflow('check-refreshes.yml');
  expect(text).toContain("- cron: '47 * * * *'");
  expect([...text.matchAll(/^ {6}(\w+: \w+)/gm)].map(([, permission]) => permission)).toEqual(expect.arrayContaining(['contents: read', 'actions: write', 'issues: write']));
});
