/**
 * The refresh timer (workers/refresh-timer/), the Cloudflare Worker that starts the tournament refreshes when scores
 * change and when GitHub drops a run. Its lines are the workflows' own; a tick answers for the last half hour; it starts
 * a run only when `main` has had none since that does the same work, with inputs the workflow takes; one that fails is
 * tried again, and neither stops the others nor passes unseen. A tournament being played is asked for its version every
 * two minutes, and a new one starts a run at once, and once.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import timer from '../../workers/refresh-timer/index';
import { isLineTick, lastDue, LINE_TICK_MINUTES, LOOK_BACK_MINUTES, TICK_MINUTES, TIMED_REFRESHES } from '../../workers/refresh-timer/schedule';
import { changeTitle, committedTournaments, isOn, type PlayedTournament } from '../../workers/refresh-timer/versions';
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
      for (const name of [...Object.keys(inputs), 'change']) expect(declared, `${workflow} ${name}`).toContain(name);
    }
  });

  it('knows a run it started for a change, and the NITQ’s daily one, by the title the workflow gives it', () => {
    const [daily, ...others] = TIMED_REFRESHES.filter((r) => r.title !== undefined);
    expect(others).toEqual([]);
    const changed = `inputs.change && format(' ({0})', inputs.change) || ''`;
    const everything = `(github.event.schedule == '${daily!.crons[0]}' || inputs.daily || inputs.force) && ' ${daily!.title}' || `;
    for (const file of workflows) {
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
    const [from, to] = [at('2026-11-20T00:04'), at('2027-02-01T00:04')];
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

/** A version of TourneyMachine's as it comes, with its narrow no-break space. */
const READ = 'v6_1/2/2027 9:27:40\u202fAM';
const MOVED = 'v6_1/2/2027 9:41:05\u202fAM';
/** A committed event file, as far as a tick reads it: a tournament that plays on Jan 2 and 3. */
const eventFile = (dates = { startDate: '2027-01-02', endDate: '2027-01-03' }) =>
  JSON.stringify({ sourceVersion: READ, teams: [], tournament: { endDate: dates.endDate, id: 'h1', startDate: dates.startDate } }, null, 2);

describe('a tick', () => {
  const env = { GITHUB_DISPATCH_TOKEN: 'secret-token' };
  /** GitHub: the runs it lists since a line was due, how it answers a start, and the event file on `main`. */
  let runs: () => Response;
  const run = (display_title: string, status = 'completed', created = '2027-01-02T14:36') => ({ display_title, status, created_at: `${created}:00Z` });
  const listed = (...titles: string[]) => () => Response.json({ workflow_runs: titles.map((title) => run(title)) });
  let file: () => Response;
  /** TourneyMachine's version of a tournament. */
  let version: (id: string) => Response;
  let start: (workflow: string) => Response;
  let calls: { method: string; workflow: string; url: URL; body: unknown; headers: Record<string, string> }[];
  /** What a tick read to look for a change. */
  let reads: URL[];

  beforeEach(() => {
    calls = [];
    reads = [];
    runs = listed();
    file = () => new Response(eventFile());
    version = () => Response.json(READ);
    start = () => new Response(null, { status: 204 });
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      const url = new URL(input);
      if (url.host === 'tourneymachine.com') {
        reads.push(url);
        return version(url.searchParams.get('IDTournament')!);
      }
      if (url.pathname.includes('/contents/')) {
        reads.push(url);
        return file();
      }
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
    expect(reads.map((u) => u.host)).toEqual(['api.github.com', 'tourneymachine.com']);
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
    for (const quiet of ['2027-01-02T13:54', '2027-01-02T13:56', '2027-01-05T18:04', '2027-06-01T14:14']) await tick(quiet);
    expect([...calls, ...reads]).toEqual([]);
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

  it('starts a refresh as soon as a tournament’s version moves, and names the version in it', async () => {
    version = () => Response.json(MOVED);
    await tick('2027-01-02T14:42');
    expect(started()).toEqual([['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'false', change: 'v6_1/2/2027 9:41:05 AM' } }]]);
    expect(reads.map((u) => u.pathname + u.search)).toEqual([
      '/repos/yisding/scvalfh/contents/data/field-hockey/nitq.json?ref=main',
      '/Public/Service/JSON/TournamentResultsLastUpdated.aspx?IDTournament=h1',
    ]);
  });

  it('asks GitHub for no runs, and starts none, while the version is the committed one', async () => {
    await tick('2027-01-02T14:42');
    expect(reads).toHaveLength(2);
    expect(calls).toEqual([]);
  });

  it('starts one run for a version in ten minutes, and waits for one under way', async () => {
    version = () => Response.json(MOVED);
    runs = listed('update-data-nitq', 'update-data-nitq (v6_1/2/2027 9:41:05 AM)');
    await tick('2027-01-02T14:42');
    expect(started()).toEqual([]);
    // One started long before may still be running.
    runs = () => Response.json({ workflow_runs: [run('update-data-nitq', 'in_progress', '2027-01-02T14:09')] });
    await tick('2027-01-02T14:44');
    expect(started()).toEqual([]);
    // One that ended before the version moved does not count.
    runs = listed('update-data-nitq', 'update-data-nitq (v6_1/2/2027 9:27:40 AM)');
    await tick('2027-01-02T14:46');
    expect(started()).toHaveLength(1);
    // Nor does one started for this version over ten minutes ago.
    runs = () => Response.json({ workflow_runs: [run('update-data-nitq (v6_1/2/2027 9:41:05 AM)', 'completed', '2027-01-02T14:36')] });
    await tick('2027-01-02T14:46');
    expect(started()).toHaveLength(1);
    await tick('2027-01-02T14:48');
    expect(started()).toHaveLength(2);
  });

  it('does not start again for the sites a run could not read, until one of them moves again', async () => {
    const sites = (...ids: string[]) => ids.map((id) => ({ sourceVersion: READ, teams: [], tournament: { endDate: '2027-01-03', id, startDate: '2027-01-02' } }));
    file = () => new Response(JSON.stringify(sites('h1', 'h3'), null, 2));
    const now: Record<string, string> = { h1: MOVED, h3: 'v6_1/2/2027 9:43:00\u202fAM' };
    version = (id) => Response.json(now[id]);
    // It was started for three, and committed the second alone.
    runs = listed('update-data-nitq (v6_1/2/2027 9:41:05 AM, v6_1/2/2027 9:42:10 AM, v6_1/2/2027 9:43:00 AM)');
    await tick('2027-01-02T14:42');
    expect(started()).toEqual([]);
    now.h3 = 'v6_1/2/2027 9:45:30\u202fAM';
    await tick('2027-01-02T14:46');
    expect(started()).toHaveLength(1);
  });

  it('starts one run, not two, when a line was dropped and the version moved', async () => {
    version = () => Response.json(MOVED);
    await tick('2027-01-02T14:44');
    expect(started()).toEqual([['update-data-nitq.yml', { ref: 'main', inputs: { daily: 'false' } }]]);
    expect(reads).toEqual([]);
  });

  it('asks only for a tournament that plays today or played yesterday', async () => {
    file = () => new Response(eventFile({ startDate: '2027-01-09', endDate: '2027-01-10' }));
    await tick('2027-01-02T14:42');
    expect(reads.map((u) => u.host)).toEqual(['api.github.com']);
  });

  it('leaves it to the ten-minute lines when TourneyMachine gives no version', async () => {
    for (const answer of [() => new Response('no', { status: 403 }), () => new Response('<html>'), () => Response.json(''), () => Response.json(null)]) {
      version = answer;
      await tick('2027-01-02T14:42');
    }
    expect(calls).toEqual([]);
    await tick('2027-01-02T14:44');
    expect(started()).toHaveLength(1);
  });
});

describe('the versions a tick compares', () => {
  const parsed = (file: string): PlayedTournament[] => {
    type File = { sourceVersion: string; tournament: { id: string; startDate: string; endDate: string } };
    const json = JSON.parse(readFileSync(path.join(REPO, file), 'utf8')) as File & { sites?: Record<string, File> };
    return (json.sites ? Object.values(json.sites) : [json]).map(({ sourceVersion, tournament: { id, startDate, endDate } }) => ({ id, version: sourceVersion, startDate, endDate }));
  };

  it('are found in each committed file as a parse of it finds them', () => {
    const watched = TIMED_REFRESHES.flatMap((r) => r.watch ?? []);
    expect(watched).toHaveLength(workflows.length);
    for (const file of watched) {
      const found = committedTournaments(readFileSync(path.join(REPO, file), 'utf8'));
      expect(found.length, file).toBeGreaterThan(0);
      expect(found, file).toEqual(parsed(file));
    }
  });

  it('are of a tournament on its days and the one after, Eastern', () => {
    const t = { id: 'h1', version: READ, startDate: '2027-01-02', endDate: '2027-01-03' };
    // Midnight Eastern is 05:00 UTC.
    expect(['2027-01-02T04:59', '2027-01-02T05:00', '2027-01-05T04:59', '2027-01-05T05:00'].map((iso) => isOn(t, at(iso)))).toEqual([false, true, true, false]);
  });

  it('make a title of plain words, the same whatever their order', () => {
    expect(changeTitle([MOVED, READ])).toBe('v6_1/2/2027 9:27:40 AM, v6_1/2/2027 9:41:05 AM');
    expect(changeTitle([READ, MOVED])).toBe(changeTitle([MOVED, READ]));
    expect(changeTitle(['v6 "$(rm)" (daily)\n${{ x }}'])).toBe('v6 rm daily  x ');
  });
});
