/**
 * The refresh timer (workers/refresh-timer/), the Cloudflare Worker that starts the tournament refreshes GitHub drops, and
 * the job that watches for new scores (watch-tournaments.test.ts). Its lines are the workflows' own; a tick answers for the
 * last half hour; it starts a run only when `main` has had none since that does the same work, with inputs the workflow
 * takes; one that fails is tried again, and neither stops the others nor passes unseen.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import timer from '../../workers/refresh-timer/index';
import { isLineTick, lastDue, LINE_TICK_MINUTES, LOOK_BACK_MINUTES, TICK_MINUTES, TIMED_REFRESHES } from '../../workers/refresh-timer/schedule';
import { firings } from '../../scripts/lib/cron';
import { REPO } from '../support/helpers';
import { cronLines, otherWorkflows, readWorkflow } from '../support/workflow';

const MINUTE = 60_000;
const at = (iso: string) => Date.parse(`${iso}Z`);
const config = ts.parseConfigFileTextToJson('wrangler.jsonc', readFileSync(path.join(REPO, 'workers/refresh-timer/wrangler.jsonc'), 'utf8')).config as {
  main: string;
  workers_dev: boolean;
  preview_urls: boolean;
  triggers: { crons: string[] };
};
const linesOf = (workflow: string) => TIMED_REFRESHES.filter((r) => r.workflow === workflow).flatMap((r) => r.crons);
const workflows = [...new Set(TIMED_REFRESHES.map((r) => r.workflow))];
/** The NCVA league's refresh and the hourly check: no tournament, so nothing watches them, and their runs take no input and have no title. */
const PLAIN = ['update-data-ncva.yml', 'check-refreshes.yml'];

describe('the schedule', () => {
  it('is every tournament refresh, the NCVA league’s and the hourly check, each with exactly the cron lines of its workflow', () => {
    // The refreshes of an event being played: the ones update-data-tournament.yml runs, and the NITQ's.
    const tournaments = otherWorkflows('update-data-tournament.yml').filter((f) => f === 'update-data-nitq.yml' || readWorkflow(f).includes('uses: ./.github/workflows/update-data-tournament.yml'));
    expect([...workflows].sort()).toEqual([...tournaments, ...PLAIN].sort());
    for (const file of workflows) expect([...linesOf(file)].sort(), file).toEqual([...cronLines(readWorkflow(file))].sort());
  });

  it('gives a run only inputs its workflow declares', () => {
    for (const { workflow, inputs = {}, title, watch } of TIMED_REFRESHES) {
      if (PLAIN.includes(workflow)) {
        expect([inputs, title, watch]).toEqual([{}, undefined, undefined]);
        continue;
      }
      const declared = [.../^ {2}workflow_dispatch:\n {4}inputs:\n((?: {6}.*\n)+)/m.exec(readWorkflow(workflow))![1]!.matchAll(/^ {6}(\w+):$/gm)].map((m) => m[1]);
      for (const name of [...Object.keys(inputs), 'change']) expect(declared, `${workflow} ${name}`).toContain(name);
    }
  });

  it('knows the NITQ’s daily run, and the watch one it started for a change, by the title the workflow gives it', () => {
    const [daily, ...others] = TIMED_REFRESHES.filter((r) => r.title !== undefined);
    expect(others).toEqual([]);
    const changed = `inputs.change && format(' ({0})', inputs.change) || ''`;
    const everything = `(github.event.schedule == '${daily!.crons[0]}' || inputs.daily || inputs.force) && ' ${daily!.title}' || `;
    for (const file of workflows.filter((f) => !PLAIN.includes(f))) {
      const named = /^run-name: .*$/m.exec(readWorkflow(file))![0];
      expect(named).toBe(`run-name: ${file.replace('.yml', '')}\${{ ${file === daily!.workflow ? everything : ''}${changed} }}`);
    }
  });

  it('ticks every two minutes, all day, looks for dropped runs at every fifth, and has no address', () => {
    expect(config.triggers.crons).toHaveLength(1);
    const day = firings(config.triggers.crons[0]!, at('2027-01-02T00:00'), at('2027-01-03T00:00')).map((t) => at(t));
    expect(day).toHaveLength(720);
    expect(day.filter(isLineTick)).toHaveLength(144);
    for (const [i, t] of day.entries()) if (i > 0) expect(t - day[i - 1]!).toBe(TICK_MINUTES * MINUTE);
    expect([config.main, config.workers_dev, config.preview_urls]).toEqual(['index.ts', false, false]);
  });

  it('finds the last minute a line was due in the half hour before each tick, and misses none, over the season', () => {
    const [from, to] = [at('2026-11-20T00:34'), at('2027-02-01T00:04')];
    for (const { workflow, crons } of TIMED_REFRESHES) {
      const due = [...new Set(crons.flatMap((c) => firings(c, from + MINUTE, to + MINUTE)))].sort();
      const minute = (t: number) => new Date(t).toISOString().slice(0, 16);
      const found = new Set<string>();
      for (let tick = from + LINE_TICK_MINUTES * MINUTE; tick <= to; tick += LINE_TICK_MINUTES * MINUTE) {
        expect(isLineTick(tick)).toBe(true);
        const d = lastDue(crons, tick);
        const [now, back] = [minute(tick), minute(tick - LOOK_BACK_MINUTES * MINUTE)];
        expect(d ? minute(d.getTime()) : undefined, now).toBe(due.filter((m) => m <= now && m > back).at(-1));
        if (d) found.add(minute(d.getTime()));
      }
      expect(due.length, workflow).toBeGreaterThan(50);
      expect([...found], workflow).toEqual(due);
    }
  });

  it('restricts no day of week, which it does not read', () => {
    for (const line of TIMED_REFRESHES.flatMap((r) => r.crons)) expect(line.split(' ')[4], line).toBe('*');
  });
});

describe('a tick', () => {
  const env = { GITHUB_DISPATCH_TOKEN: 'secret-token' };
  /**
   * GitHub: the runs it lists of a refresh since a line was due, those of the watch, and how it answers a start. The hourly
   * check is due all day, so it has been started, and is not among the `calls`, unless a test says otherwise.
   */
  let runs: () => Response;
  let watches: () => Response;
  let checked: boolean;
  const run = (display_title: string, status = 'completed') => ({ display_title, status, created_at: '2027-01-02T14:36:00Z' });
  const listed = (...titles: string[]) => () => Response.json({ workflow_runs: titles.map((title) => run(title)) });
  let start: (workflow: string) => Response;
  let calls: { method: string; workflow: string; url: URL; body: unknown; headers: Record<string, string> }[];

  beforeEach(() => {
    calls = [];
    checked = true;
    runs = listed();
    watches = () => Response.json({ workflow_runs: [run('watch-tournaments', 'in_progress')] });
    start = () => new Response(null, { status: 204 });
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      const url = new URL(input);
      const workflow = /workflows\/([^/]+)\//.exec(url.pathname)![1]!;
      const method = init.method ?? 'GET';
      if (workflow === 'check-refreshes.yml' && checked) return listed('check-refreshes')();
      calls.push({ method, workflow, url, body: init.body ? JSON.parse(init.body as string) : null, headers: init.headers as Record<string, string> });
      if (method === 'POST') return start(workflow);
      return workflow === 'watch-tournaments.yml' ? watches() : runs();
    });
    for (const level of ['log', 'warn'] as const) vi.spyOn(console, level).mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const tick = (iso: string, e: { GITHUB_DISPATCH_TOKEN?: string } = env) => timer.scheduled({ scheduledTime: at(iso) }, e);
  const started = () => calls.filter((c) => c.method === 'POST').map((c) => [c.workflow, c.body]);
  const of = (workflow: string) => calls.filter((c) => c.workflow === workflow);

  it('starts the qualifiers’ refresh on a game day when GitHub has not, on main, as a check for changes', async () => {
    await tick('2027-01-02T14:14');
    expect(started()).toEqual([['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'false' } }]]);
    const [asked, sent] = of('update-data-nitq.yml');
    expect(asked!.url.searchParams.get('created')).toBe('>=2027-01-02T14:09:00Z');
    expect(asked!.url.searchParams.get('branch')).toBe('main');
    expect(sent!.url.href).toBe('https://api.github.com/repos/yisding/scvalfh/actions/workflows/update-data-nitq.yml/dispatches');
    expect(sent!.headers).toMatchObject({ Authorization: 'Bearer secret-token', 'User-Agent': 'scvalfh-refresh-timer' });
  });

  it('leaves alone a refresh GitHub started since it was due', async () => {
    runs = listed('update-data-nitq');
    await tick('2027-01-02T14:14');
    expect(of('update-data-nitq.yml')).toHaveLength(1);
    expect(started()).toEqual([]);
  });

  it('takes only a run that read everything for the daily one', async () => {
    runs = listed('update-data-nitq');
    await tick('2027-01-02T11:24');
    expect(started()).toEqual([['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'true' } }]]);
    calls = [];
    runs = listed('update-data-nitq', 'update-data-nitq (daily)');
    await tick('2027-01-02T11:24');
    expect(started()).toEqual([]);
  });

  it('starts the hourly check of all the workflows when GitHub has not', async () => {
    checked = false;
    await tick('2027-06-01T09:54');
    expect(started()).toEqual([['check-refreshes.yml', { ref: 'main' }]]);
  });

  it('starts the league’s night read when GitHub has not within five minutes, and looks twice more', async () => {
    await tick('2027-01-10T07:24');
    expect(of('update-data-ncva.yml')).toEqual([]);
    for (const next of ['07:34', '07:44', '07:54']) {
      calls = [];
      await tick(`2027-01-10T${next}`);
      expect(started(), next).toEqual([['update-data-ncva.yml', { ref: 'main' }]]);
      expect(calls.find((c) => c.workflow === 'update-data-ncva.yml')!.url.searchParams.get('created')).toBe('>=2027-01-10T07:20:00Z');
    }
    calls = [];
    await tick('2027-01-10T08:04');
    expect(of('update-data-ncva.yml')).toEqual([]);
    // In summer there is no league.
    await tick('2027-06-10T07:34');
    expect(calls).toEqual([]);
  });

  it('tries a start that failed again at the next two ticks, unless a run has appeared', async () => {
    start = () => new Response('busy', { status: 502 });
    await expect(tick('2027-01-05T11:24')).rejects.toThrow('GitHub answered 502');
    await expect(tick('2027-01-05T11:34')).rejects.toThrow('GitHub answered 502');
    expect(started()).toHaveLength(2);
    runs = listed('update-data-nitq (daily)');
    await tick('2027-01-05T11:44');
    expect(started()).toHaveLength(2);
    expect(calls.filter((c) => c.method === 'GET').map((c) => c.url.searchParams.get('created'))).toEqual(Array(3).fill('>=2027-01-05T11:17:00Z'));
    calls = [];
    await tick('2027-01-05T11:54');
    expect(calls).toEqual([]);
  });

  it('asks GitHub nothing when none is due', async () => {
    for (const quiet of ['2027-01-02T12:54', '2027-01-02T13:56', '2027-01-05T18:04', '2027-06-01T14:14']) await tick(quiet);
    expect(calls).toEqual([]);
  });

  it('starts the daily read of every site, and both events of a day that has two', async () => {
    await tick('2027-01-02T11:24');
    expect(started()).toEqual([['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'true' } }]]);
    calls = [];
    await tick('2027-01-16T15:14');
    expect(started()).toEqual([
      ['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'false' } }],
      ['update-data-winterescape.yml', { ref: 'main' }],
    ]);
  });

  it('starts one anyway when GitHub cannot list the runs', async () => {
    runs = () => new Response('busy', { status: 502 });
    await tick('2027-01-02T14:14');
    expect(started()).toHaveLength(1);
  });

  it('fails when a start is refused, after trying the others, and names no token', async () => {
    start = (workflow) => (workflow === 'update-data-nitq.yml' ? new Response('{"message":"Bad credentials"}', { status: 401 }) : new Response(null, { status: 204 }));
    const failure = await tick('2027-01-16T15:14').then(() => null, (e: Error) => e.message);
    expect(failure).toMatch(/GitHub answered 401 to actions\/workflows\/update-data-nitq\.yml\/dispatches: .*Bad credentials/);
    expect(failure).not.toContain('secret-token');
    expect(started().map(([workflow]) => workflow)).toContain('update-data-winterescape.yml');
  });

  it('fails, saying what to set, when it has no token', async () => {
    await expect(tick('2027-01-02T14:14', {})).rejects.toThrow('GITHUB_DISPATCH_TOKEN is not set');
    expect(calls).toEqual([]);
  });

  it('sees to it, every two minutes while a tournament is played, that its scores are being watched', async () => {
    watches = listed();
    await tick('2027-01-02T14:12');
    expect(started()).toEqual([['watch-tournaments.yml', { ref: 'main' }]]);
    expect(calls[0]!.url.search).toBe('?branch=main&per_page=1');
    calls = [];
    for (const status of ['queued', 'in_progress']) {
      watches = () => Response.json({ workflow_runs: [run('watch-tournaments', status)] });
      await tick('2027-01-02T14:16');
    }
    expect(started()).toEqual([]);
    // One that ended, at its five hours or by a failure, is followed by the next.
    watches = listed('watch-tournaments');
    await tick('2027-01-02T14:18');
    expect(started()).toEqual([['watch-tournaments.yml', { ref: 'main' }]]);
  });

  it('starts what GitHub dropped even when it cannot tell whether the scores are watched, and fails', async () => {
    watches = () => new Response('busy', { status: 502 });
    runs = listed();
    await expect(tick('2027-01-02T14:14')).rejects.toThrow('GitHub answered 502');
    expect(started().map(([workflow]) => workflow)).toEqual(['update-data-nitq.yml']);
  });

  it('asks nobody but GitHub: TourneyMachine turns Cloudflare away', async () => {
    await tick('2027-01-16T15:14');
    expect([...new Set(calls.map((c) => c.url.host))]).toEqual(['api.github.com']);
  });
});
