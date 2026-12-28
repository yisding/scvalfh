/**
 * The refresh timer (workers/refresh-timer/), the Cloudflare Worker that starts the tournament refreshes GitHub drops:
 * its lines are the workflows' own; a tick answers for the last half hour; it starts a run only when `main` has had none
 * since that does the same work, with inputs the workflow takes; one that fails is tried again, and neither stops the
 * others nor passes unseen.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import timer from '../../workers/refresh-timer/index';
import { lastDue, LOOK_BACK_MINUTES, TICK_MINUTES, TIMED_REFRESHES } from '../../workers/refresh-timer/schedule';
import { firings } from '../support/cron';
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

describe('the schedule', () => {
  it('is every tournament refresh, each with exactly the cron lines of its workflow', () => {
    // The refreshes of an event being played: the ones update-data-tournament.yml runs, and the NITQ's.
    const tournaments = otherWorkflows('update-data-tournament.yml').filter((f) => f === 'update-data-nitq.yml' || readWorkflow(f).includes('uses: ./.github/workflows/update-data-tournament.yml'));
    expect([...workflows].sort()).toEqual(tournaments.sort());
    for (const file of workflows) expect([...linesOf(file)].sort(), file).toEqual([...cronLines(readWorkflow(file))].sort());
  });

  it('gives a run only inputs its workflow declares', () => {
    for (const { workflow, inputs = {} } of TIMED_REFRESHES) {
      const declared = [.../^ {2}workflow_dispatch:\n {4}inputs:\n((?: {6}.*\n)+)/m.exec(readWorkflow(workflow))![1]!.matchAll(/^ {6}(\w+):$/gm)].map((m) => m[1]);
      for (const name of Object.keys(inputs)) expect(declared, `${workflow} ${name}`).toContain(name);
    }
  });

  it('knows the NITQ’s daily run by the title its workflow gives one that reads everything', () => {
    const [daily, ...others] = TIMED_REFRESHES.filter((r) => r.title !== undefined);
    expect(others).toEqual([]);
    const named = /^run-name: .*$/m.exec(readWorkflow(daily!.workflow))![0];
    expect(named).toBe(`run-name: update-data-nitq\${{ (github.event.schedule == '${daily!.crons[0]}' || inputs.daily || inputs.force) && ' ${daily!.title}' || '' }}`);
  });

  it('ticks every ten minutes, all day, and has no address', () => {
    expect(config.triggers.crons).toHaveLength(1);
    const day = firings(config.triggers.crons[0]!, at('2027-01-02T00:00'), at('2027-01-03T00:00')).map((t) => at(t));
    expect(day).toHaveLength(144);
    for (const [i, t] of day.entries()) if (i > 0) expect(t - day[i - 1]!).toBe(TICK_MINUTES * MINUTE);
    expect([config.main, config.workers_dev, config.preview_urls]).toEqual(['index.ts', false, false]);
  });

  it('finds the last minute a line was due in the half hour before each tick, and misses none, over the season', () => {
    const [from, to] = [at('2026-11-20T00:04'), at('2027-02-01T00:04')];
    for (const { workflow, crons } of TIMED_REFRESHES) {
      const due = [...new Set(crons.flatMap((c) => firings(c, from + MINUTE, to + MINUTE)))].sort();
      const minute = (t: number) => new Date(t).toISOString().slice(0, 16);
      const found = new Set<string>();
      for (let tick = from + TICK_MINUTES * MINUTE; tick <= to; tick += TICK_MINUTES * MINUTE) {
        const d = lastDue(crons, tick);
        expect(d ? minute(d.getTime()) : undefined, minute(tick)).toBe(due.filter((m) => m <= minute(tick) && m > minute(tick - LOOK_BACK_MINUTES * MINUTE)).at(-1));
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
  /** GitHub: the runs it lists since a line was due, and how it answers a start. */
  let runs: () => Response;
  const listed = (...titles: string[]) => () => Response.json({ workflow_runs: titles.map((display_title) => ({ display_title })) });
  let start: (workflow: string) => Response;
  let calls: { method: string; workflow: string; url: URL; body: unknown; headers: Record<string, string> }[];

  beforeEach(() => {
    calls = [];
    runs = listed();
    start = () => new Response(null, { status: 204 });
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      const url = new URL(input);
      const workflow = /workflows\/([^/]+)\//.exec(url.pathname)![1]!;
      const method = init.method ?? 'GET';
      calls.push({ method, workflow, url, body: init.body ? JSON.parse(init.body as string) : null, headers: init.headers as Record<string, string> });
      return method === 'POST' ? start(workflow) : runs();
    });
    for (const level of ['log', 'warn'] as const) vi.spyOn(console, level).mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const tick = (iso: string, e: { GITHUB_DISPATCH_TOKEN?: string } = env) => timer.scheduled({ scheduledTime: at(iso) }, e);
  const started = () => calls.filter((c) => c.method === 'POST').map((c) => [c.workflow, c.body]);

  it('starts the qualifiers’ refresh on a game day when GitHub has not, on main, as a check for changes', async () => {
    await tick('2027-01-02T14:14');
    expect(started()).toEqual([['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'false' } }]]);
    const [asked, sent] = calls;
    expect(asked!.url.searchParams.get('created')).toBe('>=2027-01-02T14:09:00Z');
    expect(asked!.url.searchParams.get('branch')).toBe('main');
    expect(sent!.url.href).toBe('https://api.github.com/repos/yisding/scvalfh/actions/workflows/update-data-nitq.yml/dispatches');
    expect(sent!.headers).toMatchObject({ Authorization: 'Bearer secret-token', 'User-Agent': 'scvalfh-refresh-timer' });
  });

  it('leaves alone a refresh GitHub started since it was due', async () => {
    runs = listed('update-data-nitq');
    await tick('2027-01-02T14:14');
    expect(calls).toHaveLength(1);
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
    for (const quiet of ['2027-01-02T13:54', '2027-01-05T18:04', '2027-06-01T14:14']) await tick(quiet);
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
    expect(failure).toMatch(/GitHub answered 401 to update-data-nitq\.yml\/dispatches: .*Bad credentials/);
    expect(failure).not.toContain('secret-token');
    expect(started().map(([workflow]) => workflow)).toContain('update-data-winterescape.yml');
  });

  it('fails, saying what to set, when it has no token', async () => {
    await expect(tick('2027-01-02T14:14', {})).rejects.toThrow('GITHUB_DISPATCH_TOKEN is not set');
    expect(calls).toEqual([]);
  });
});
