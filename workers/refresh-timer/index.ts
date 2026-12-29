/**
 * The refresh timer: a Cloudflare Worker that starts the tournament refreshes, for two reasons.
 *
 * - **The scores changed.** Every two minutes while a tournament's refreshes are due, it compares TourneyMachine's version
 *   stamp of each tournament being played, some 30 bytes, with the committed file's, and starts a refresh when one moved.
 *   So a score waits for the next tick, not for the next of the workflow's ten-minute lines.
 * - **GitHub dropped a run.** It drops scheduled ones: on the qualifiers' game days of December 2026 it started 3, 2 and
 *   29 of the 72 due. Every ten minutes the timer asks which were due in the last half hour (schedule.ts), and starts one
 *   that has not begun on `main` since.
 *
 * Either is started by hand, as the "Run workflow" button would. The timer reads no score and writes no file: the
 * workflow does what it always did, with its own checks. docs/operations/refreshes.md, "The timer", has the reasons, and
 * docs/operations/runbook.md, "The refresh timer", the setup.
 *
 * It has no address. A tick that fails throws, so it shows as an error in Cloudflare's dashboard; the next one tries
 * again unless a run has appeared, as one can after a start that seemed to fail.
 */

import { isLineTick, lastDue, LINE_TICK_MINUTES, LONGEST_RUN_MINUTES, RETRY_MINUTES, TIMED_REFRESHES, type TimedRefresh } from './schedule';
import { changeTitle, committedTournaments, isOn, lastUpdatedUrl } from './versions';

const REPO = 'https://api.github.com/repos/yisding/scvalfh';
const BRANCH = 'main';
const MINUTE = 60_000;

export interface Env {
  /**
   * A fine-grained GitHub token for this repository alone, with Actions read and write (and Contents read, which a public
   * repository gives to all). Set in Cloudflare, never here.
   */
  GITHUB_DISPATCH_TOKEN?: string;
}

/** One call to GitHub. Its answer's text is in the error, which holds no token. */
async function github(path: string, token: string, init: { method?: string; body?: string; accept?: string } = {}): Promise<Response> {
  const { accept = 'application/vnd.github+json', ...rest } = init;
  const res = await fetch(`${REPO}/${path}`, {
    ...rest,
    headers: {
      Accept: accept,
      Authorization: `Bearer ${token}`,
      'User-Agent': 'scvalfh-refresh-timer',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} to ${path}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

interface Run {
  display_title: string;
  status: string;
  created_at: string;
}

/** The runs of a workflow created on `main` at `since` or later. */
async function runsSince(workflow: string, since: Date, token: string): Promise<Run[]> {
  const created = encodeURIComponent(`>=${since.toISOString().slice(0, 19)}Z`);
  const res = await github(`actions/workflows/${workflow}/runs?branch=${BRANCH}&per_page=30&created=${created}`, token);
  return ((await res.json()) as { workflow_runs: Run[] }).workflow_runs;
}

const start = (workflow: string, inputs: Readonly<Record<string, string>> | undefined, token: string) =>
  github(`actions/workflows/${workflow}/dispatches`, token, { method: 'POST', body: JSON.stringify({ ref: BRANCH, ...(inputs ? { inputs } : {}) }) });

/**
 * Starts the run of a line GitHub dropped. When GitHub cannot say what has run, nothing has: a spare run costs less than a
 * missed one.
 */
async function startDropped({ workflow, crons, inputs, title = '' }: TimedRefresh, tick: number, token: string): Promise<boolean> {
  const due = lastDue(crons, tick);
  if (!due) return false;
  const at = due.toISOString().slice(0, 16);
  const runs = await runsSince(workflow, due, token).catch((e: unknown) => {
    console.warn(`${workflow}: could not read its runs, starting one anyway`, e);
    return [];
  });
  if (runs.some((run) => run.display_title.includes(title))) {
    console.log(`${workflow}: due ${at}, already started`);
    return false;
  }
  await start(workflow, inputs, token);
  console.log(`${workflow}: due ${at}, started`);
  return true;
}

/** TourneyMachine's stamp of a tournament, or null when it cannot be read: the lines still start a run then. */
async function upstreamVersion(id: string): Promise<string | null> {
  try {
    const res = await fetch(lastUpdatedUrl(id), {
      headers: { 'User-Agent': 'scvalfh/1.0 (NorCal girls field hockey scoreboard; unofficial fan site; +https://github.com/yisding/scvalfh; refresh timer)' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`TourneyMachine answered ${res.status}`);
    const version: unknown = await res.json();
    if (typeof version !== 'string' || version === '') throw new Error('TourneyMachine answered no version');
    return version;
  } catch (e) {
    console.warn(`${id}: could not read its version`, e);
    return null;
  }
}

/** Starts a run when the scores of a tournament being played have changed since the committed file was read. */
async function startChanged({ workflow, crons, inputs, watch }: TimedRefresh, tick: number, token: string): Promise<void> {
  if (!watch || !lastDue(crons, tick, LINE_TICK_MINUTES)) return;
  const file = await github(`contents/${watch}?ref=${BRANCH}`, token, { accept: 'application/vnd.github.raw' });
  const played = committedTournaments(await file.text()).filter((t) => isOn(t, tick));
  const versions = await Promise.all(played.map(async (t) => ({ committed: t.version, now: await upstreamVersion(t.id) })));
  const changed = versions.flatMap(({ committed, now }) => (now !== null && now !== committed ? [now] : []));
  if (changed.length === 0) return;
  const change = changeTitle(changed);
  const runs = await runsSince(workflow, new Date(tick - LONGEST_RUN_MINUTES * MINUTE), token);
  // One under way may be reading it already; the next tick compares again.
  const underWay = runs.some((run) => run.status !== 'completed');
  // Version by version: a run that could read only some of the qualifiers' sites leaves the others changed.
  const recent = runs.filter((run) => Date.parse(run.created_at) >= tick - RETRY_MINUTES * MINUTE);
  const tried = changed.every((v) => recent.some((run) => run.display_title.includes(changeTitle([v]))));
  if (underWay || tried) return console.log(`${workflow}: ${change}, already started`);
  await start(workflow, { ...inputs, change }, token);
  console.log(`${workflow}: ${change}, started`);
}

async function refresh(timed: TimedRefresh, tick: number, token: string): Promise<void> {
  // One start a tick: the run of a dropped line reads what changed too.
  if (isLineTick(tick) && (await startDropped(timed, tick, token))) return;
  await startChanged(timed, tick, token);
}

const timer = {
  async scheduled({ scheduledTime }: { scheduledTime: number }, env: Env): Promise<void> {
    const token = env.GITHUB_DISPATCH_TOKEN;
    if (!token) throw new Error('GITHUB_DISPATCH_TOKEN is not set (docs/operations/runbook.md, "The refresh timer")');
    // One that fails does not stop the others.
    const results = await Promise.allSettled(TIMED_REFRESHES.map((r) => refresh(r, scheduledTime, token)));
    const failed = results.flatMap((r) => (r.status === 'rejected' ? [String(r.reason)] : []));
    if (failed.length > 0) throw new Error(failed.join('\n'));
  },
};

export default timer;
