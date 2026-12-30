/**
 * Whether each workflow does its work on main, so that a person hears of one that does not, and only then
 * (.github/workflows/check-refreshes.yml, every hour). GitHub's own notices of failed runs lie among those of every branch:
 * four of them, two days of one sport's scores, were never opened.
 *
 * - **It fails**, and has for half an hour: an issue of its own, assigned to the owner, which the next good run closes. The
 *   half hour is for the refreshes that run every ten minutes, where the next is often good.
 * - **It failed before it had read anything**, at the checkout or the install: it is run again, once.
 * - **It never ran**, twelve hours after a line of its schedule: it is started. GitHub drops runs, and has been ten hours
 *   late with one, so sooner could make two of it.
 *
 *   GH_TOKEN=… tsx scripts/refresh/check-refreshes.ts
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { runCliIfMain } from '../lib/cli';
import { firings } from '../lib/cron';
import { closeIssue, openTitles, writeIssue } from '../lib/issues';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const LASTING = 30 * MINUTE;
const GIVEN_UP = 12 * HOUR;
/** Longer than a weekly refresh's round. What failed before and has not run since is over: a tournament, a season. */
const LOOK_BACK = 15 * 24 * HOUR;

export interface Run {
  id: number;
  event: string;
  status: string;
  conclusion: string | null;
  created_at: string;
  html_url: string;
  run_attempt: number;
}

export type State =
  | { kind: 'well' }
  /** Nothing to go by: it has not run lately and was not due, or its last run failed just now. */
  | { kind: 'unknown' }
  | { kind: 'failing'; failed: readonly Run[]; good: Run | null }
  | { kind: 'missed'; due: string };

const FAILED = new Set(['failure', 'timed_out', 'startup_failure']);

/** What a workflow's runs on main, newest first, and the lines of its schedule say of it. */
export function stateOf(runs: readonly Run[], crons: readonly string[], now: number): State {
  const at = (run: Run) => Date.parse(run.created_at);
  const last = runs.findIndex((run) => run.conclusion === 'success');
  const good = last < 0 ? null : runs[last]!;
  const sinceGood = last < 0 ? runs : runs.slice(0, last);
  const failed = sinceGood.filter((run) => run.conclusion !== null && FAILED.has(run.conclusion));
  if (failed.length > 0) return now - at(failed.at(-1)!) >= LASTING ? { kind: 'failing', failed, good } : { kind: 'unknown' };
  // GitHub cancels a job that runs out of time, as it does a run a newer one replaces: a good one soon follows only the second.
  const stopped = sinceGood.filter((run) => run.conclusion === 'cancelled');
  if (stopped.length > 0 && now - at(stopped.at(-1)!) >= GIVEN_UP) return { kind: 'failing', failed: stopped, good };

  // Whatever has begun since a line was due answers for it, a run that is under way or was cancelled too.
  const since = runs.length > 0 ? at(runs[0]!) + MINUTE : now - LOOK_BACK;
  const due = crons.flatMap((cron) => firings(cron, since, now - GIVEN_UP)).sort()[0];
  if (due !== undefined) return { kind: 'missed', due };
  return good === null ? { kind: 'unknown' } : { kind: 'well' };
}

/** What a run does before it asks a source anything. */
const BEFORE_READING = new Set(['Set up job', 'Check out', 'Install dependencies']);

function gh(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (status !== 0) throw new Error(`gh ${args.slice(0, 3).join(' ')}: ${stderr.trim()}`);
  return stdout;
}

const runsOf = (file: string, now: number): Run[] =>
  (
    JSON.parse(gh('api', `repos/{owner}/{repo}/actions/workflows/${file}/runs?branch=main&per_page=100&created=%3E%3D${new Date(now - LOOK_BACK).toISOString().slice(0, 10)}`)) as { workflow_runs: Run[] }
  ).workflow_runs.filter((run) => run.event !== 'pull_request');

/** The step a run failed at, or null when it does not say. */
function failedAt(run: Run): string | null {
  const { jobs } = JSON.parse(gh('api', `repos/{owner}/{repo}/actions/runs/${run.id}/jobs`)) as { jobs: { conclusion: string | null; steps?: { name: string; conclusion: string | null }[] }[] };
  const failed = jobs.filter((job) => job.conclusion !== null && FAILED.has(job.conclusion)).flatMap((job) => job.steps ?? []);
  return failed.find((step) => step.conclusion !== null && FAILED.has(step.conclusion))?.name ?? null;
}

const titleOf = (name: string) => `Failing on main: ${name}`;
const link = (run: Run) => `[${run.created_at.slice(0, 16).replace('T', ' ')} UTC](${run.html_url})`;

function issueOn(name: string, { failed, good }: Extract<State, { kind: 'failing' }>, step: string | null): string {
  const [last] = failed;
  return `\`${name}\` has not had a good run on main since ${good ? link(good) : 'before the runs looked at'}.

- Runs that failed since: ${failed.length}, the first ${link(failed.at(-1)!)}
- The last: ${link(last!)}${step ? `, at the step “${step}”` : ''}

A site keeps showing the last data that was committed. What to do: docs/operations/runbook.md.

The first good run closes this issue.
`;
}

/** Looks at one workflow, and does what there is to do. */
function look(file: string, now: number, open: ReadonlySet<string>): void {
  const text = readFileSync(path.join(WORKFLOWS, file), 'utf8');
  const name = file.replace(/\.yml$/, '');
  const crons = [...text.matchAll(/^ +- cron: '([^']+)'/gm)].map(([, cron]) => cron!);
  const state = stateOf(runsOf(file, now), crons, now);
  console.log(`${name}: ${state.kind}${state.kind === 'failing' ? ` ${state.failed.length} times` : ''}`);

  if (state.kind === 'well' && open.has(titleOf(name))) closeIssue(titleOf(name), 'It has had a good run.');
  if (state.kind === 'missed') {
    gh('workflow', 'run', file, '--ref', 'main');
    console.log(`${name}: due ${state.due} UTC and never run, so started`);
  }
  if (state.kind === 'failing') {
    const [run] = state.failed;
    const step = failedAt(run!);
    if (state.failed.length === 1 && run!.run_attempt === 1 && step !== null && BEFORE_READING.has(step)) {
      gh('run', 'rerun', String(run!.id), '--failed');
      console.log(`${name}: failed at “${step}”, so run again`);
    } else {
      writeIssue(titleOf(name), issueOn(name, state, step));
    }
  }
}

const WORKFLOWS = '.github/workflows';

/** Those that run by themselves. One that is only ever called is its caller's. */
const own = () => readdirSync(WORKFLOWS).filter((file) => file.endsWith('.yml') && !/^on:\n {2}workflow_call:/m.test(readFileSync(path.join(WORKFLOWS, file), 'utf8')));

export function main(): number {
  const now = Date.now();
  const open = openTitles();
  let failed = 0;
  // One that cannot be looked at does not keep the rest from it.
  for (const file of own()) {
    try {
      look(file, now, open);
    } catch (error) {
      failed++;
      console.log(`::error title=${file}::${(error as Error).message}`);
    }
  }
  return failed === 0 ? 0 : 1;
}

runCliIfMain(import.meta.url, main);
