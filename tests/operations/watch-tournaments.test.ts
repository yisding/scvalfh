/**
 * The watch (scripts/refresh/watch-tournaments.ts, run by watch-tournaments.yml): a tournament being played is asked for its
 * version every minute, and a new one starts its refresh at once, and once. It ends when nothing is played any more, or
 * before GitHub would end it; the refresh timer starts the next (refresh-timer.test.ts).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { changeTitle, committedTournaments, isOn } from '../../scripts/refresh/tournament-versions';
import { FAILED_LOOKS, look, main, WATCH_MINUTES } from '../../scripts/refresh/watch-tournaments';
import { TIMED_REFRESHES, WATCH } from '../../workers/refresh-timer/schedule';
import { REPO } from '../support/helpers';
import { readWorkflow, stepBody } from '../support/workflow';

vi.mock('node:timers/promises', () => ({ setTimeout: async (ms: number) => void vi.setSystemTime(Date.now() + ms) }));

const at = (iso: string) => Date.parse(`${iso}Z`);
/** A version of TourneyMachine's as it comes, with its narrow no-break space. */
const READ = 'v6_1/2/2027 9:27:40\u202fAM';
const MOVED = 'v6_1/2/2027 9:41:05\u202fAM';
/** A committed event file, as far as a look reads it: a tournament that plays on Jan 2 and 3. */
const eventFile = (dates = { startDate: '2027-01-02', endDate: '2027-01-03' }) =>
  JSON.stringify({ sourceVersion: READ, teams: [], tournament: { endDate: dates.endDate, id: 'h1', startDate: dates.startDate } }, null, 2);

describe('a look', () => {
  /** GitHub: the runs it lists, and the event file on `main`. */
  let runs: () => Response;
  const run = (display_title: string, status = 'completed', created = '2027-01-02T14:36') => ({ display_title, status, created_at: `${created}:00Z` });
  const listed = (...titles: string[]) => () => Response.json({ workflow_runs: titles.map((title) => run(title)) });
  let file: () => Response;
  /** TourneyMachine's version of a tournament. */
  let version: (id: string) => Response;
  /** What GitHub was asked of a workflow's runs, and what was read to look for a change. */
  let calls: { method: string; workflow: string; body: unknown }[];
  let reads: URL[];

  beforeEach(() => {
    calls = [];
    reads = [];
    runs = listed();
    file = () => new Response(eventFile());
    version = () => Response.json(READ);
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      const url = new URL(input);
      if (!url.pathname.includes('/workflows/')) {
        reads.push(url);
        return url.host === 'tourneymachine.com' ? version(url.searchParams.get('IDTournament')!) : file();
      }
      const method = init.method ?? 'GET';
      calls.push({ method, workflow: /workflows\/([^/]+)\//.exec(url.pathname)![1]!, body: init.body ? JSON.parse(init.body as string) : null });
      return method === 'POST' ? new Response(null, { status: 204 }) : runs();
    });
    for (const level of ['log', 'warn'] as const) vi.spyOn(console, level).mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  const tick = (iso: string) => look(at(iso), 'token');
  const started = () => calls.filter((c) => c.method === 'POST').map((c) => [c.workflow, c.body]);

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
    file = () => new Response(JSON.stringify({ sites: { ithaca: sites('h1')[0], york: sites('h3')[0] } }));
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
  });

  it('looks at a tournament’s file only while its lines are due, and at the others when one fails', async () => {
    await tick('2027-01-02T13:54');
    expect(reads).toEqual([]);
    file = () => new Response('busy', { status: 502 });
    await expect(tick('2027-01-16T15:14')).rejects.toThrow(/nitq\.json[^]*winterescape\.json/);
  });

  const watchFrom = (iso: string) => {
    vi.stubEnv('GH_TOKEN', 'token');
    vi.useFakeTimers({ now: at(iso), toFake: ['Date'] });
    return main();
  };

  it('is taken every minute, until nothing is played', async () => {
    // The day's last line is at 01:59, and answers for ten minutes.
    expect(await watchFrom('2027-01-03T01:40')).toBe(0);
    expect(new Date().toISOString().slice(0, 16)).toBe('2027-01-03T02:09');
    expect(reads.filter((u) => u.host === 'tourneymachine.com')).toHaveLength(29);
  });

  it('is taken for five hours at most, less than the job may last and GitHub allows', async () => {
    expect(await watchFrom('2027-01-02T14:14')).toBe(0);
    expect(Date.now()).toBe(at('2027-01-02T19:14'));
    const limit = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(readWorkflow(WATCH))![1]);
    expect(limit).toBeGreaterThan(WATCH_MINUTES + 10);
    expect(limit).toBeLessThan(360);
  });

  it('goes on after one that failed, and ends in red after half an hour of them', async () => {
    let n = 0;
    file = () => (++n % FAILED_LOOKS === 0 ? new Response(eventFile()) : new Response('busy', { status: 502 }));
    expect(await watchFrom('2027-01-03T00:40')).toBe(0);
    file = () => new Response('busy', { status: 502 });
    await expect(watchFrom('2027-01-03T00:40')).rejects.toThrow(`${FAILED_LOOKS} looks failed`);
  });
});

describe('watch-tournaments.yml', () => {
  const text = readWorkflow(WATCH);

  it('runs the watch, one at a time, with the workflow’s own token, which can start a workflow and write nothing', () => {
    expect(stepBody(text, 'Watch the tournaments')).toContain('run: pnpm exec tsx scripts/refresh/watch-tournaments.ts\n        env:\n          GH_TOKEN: ${{ github.token }}');
    expect(text).toMatch(/^permissions:\n {2}contents: read\n(?: {2}#.*\n)* {2}actions: write\n\n/m);
    expect(text).toContain('concurrency:\n  group: watch-tournaments\n  cancel-in-progress: false\n');
  });

  it('is started by the timer alone: GitHub’s own schedule drops runs', () => {
    expect(text).toContain('\non:\n  workflow_dispatch:\n\n');
  });
});

describe('the versions a look compares', () => {
  it('are found in the committed file of every tournament the timer knows', () => {
    const watched = TIMED_REFRESHES.flatMap((r) => r.watch ?? []);
    // All but the NCVA league's refresh, which TourneyMachine has no part in.
    expect(watched).toHaveLength(new Set(TIMED_REFRESHES.map((r) => r.workflow)).size - 1);
    for (const file of watched) {
      const found = committedTournaments(readFileSync(path.join(REPO, file), 'utf8'));
      expect(found.length, file).toBeGreaterThan(0);
      for (const t of found) expect(t, file).toEqual({ id: expect.stringMatching(/^h\w{20,}$/), version: expect.stringMatching(/^v\d+_/), startDate: expect.stringMatching(/^20\d\d-\d\d-\d\d$/), endDate: expect.stringMatching(/^20\d\d-\d\d-\d\d$/) });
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
