/**
 * The refresh timer: a Cloudflare Worker that starts the tournament refreshes when GitHub does not. GitHub drops
 * scheduled runs: on the qualifiers' game days of December 2026 it started 3, 2 and 29 of the 72 due.
 *
 * Every ten minutes it asks which refreshes were due since its last tick (schedule.ts). One that GitHub has started since
 * is left alone; another is started by hand, as the "Run workflow" button would. It reads no score and writes no file:
 * the workflow does what it always did, with its own checks. docs/operations/refreshes.md, "The timer", has the reasons,
 * and docs/operations/runbook.md, "The refresh timer", the setup.
 *
 * It has no address. A tick that fails throws, so it shows as an error in Cloudflare's dashboard; the next is ten
 * minutes on.
 */

import { dueSince, TIMED_REFRESHES, type TimedRefresh } from './schedule';

const WORKFLOWS = 'https://api.github.com/repos/yisding/scvalfh/actions/workflows';
const BRANCH = 'main';

export interface Env {
  /** A fine-grained GitHub token for this repository alone, with Actions read and write. Set in Cloudflare, never here. */
  GITHUB_DISPATCH_TOKEN?: string;
}

/** One call to GitHub. Its answer's text is in the error, which holds no token. */
async function github(path: string, token: string, init: { method?: string; body?: string } = {}): Promise<Response> {
  const res = await fetch(`${WORKFLOWS}/${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'scvalfh-refresh-timer',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} to ${path}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

/** Whether a run of the workflow was created at `since` or later. When GitHub cannot say, none was: a spare run costs little. */
async function startedSince(workflow: string, since: Date, token: string): Promise<boolean> {
  try {
    const created = encodeURIComponent(`>=${since.toISOString().slice(0, 19)}Z`);
    const res = await github(`${workflow}/runs?per_page=1&created=${created}`, token);
    return ((await res.json()) as { total_count: number }).total_count > 0;
  } catch (e) {
    console.warn(`${workflow}: could not read its runs, starting one anyway`, e);
    return false;
  }
}

async function refresh({ workflow, crons, inputs }: TimedRefresh, tick: number, token: string): Promise<void> {
  const due = dueSince(crons, tick);
  if (!due) return;
  const at = due.toISOString().slice(0, 16);
  if (await startedSince(workflow, due, token)) return console.log(`${workflow}: due ${at}, already started`);
  await github(`${workflow}/dispatches`, token, { method: 'POST', body: JSON.stringify({ ref: BRANCH, ...(inputs ? { inputs } : {}) }) });
  console.log(`${workflow}: due ${at}, started`);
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
