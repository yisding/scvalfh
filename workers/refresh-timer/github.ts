/** The calls to GitHub that start a refresh, for the timer (index.ts) and for the watch (scripts/refresh/watch-tournaments.ts). */

const REPO = 'https://api.github.com/repos/yisding/scvalfh';
export const BRANCH = 'main';

/** One call to GitHub. Its answer's text is in the error, which holds no token. */
export async function github(path: string, token: string, init: { method?: string; body?: string; accept?: string } = {}): Promise<Response> {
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

export interface Run {
  display_title: string;
  status: string;
  created_at: string;
}

const runs = async (workflow: string, query: string, token: string): Promise<Run[]> => {
  const res = await github(`actions/workflows/${workflow}/runs?branch=${BRANCH}&${query}`, token);
  return ((await res.json()) as { workflow_runs: Run[] }).workflow_runs;
};

/** The runs of a workflow created on `main` at `since` or later. */
export const runsSince = (workflow: string, since: Date, token: string): Promise<Run[]> =>
  runs(workflow, `per_page=30&created=${encodeURIComponent(`>=${since.toISOString().slice(0, 19)}Z`)}`, token);

/** Whether a workflow's newest run on `main` has yet to end: of one that runs once at a time, whether it is under way. */
export const isUnderWay = async (workflow: string, token: string): Promise<boolean> => (await runs(workflow, 'per_page=1', token)).some((run) => run.status !== 'completed');

export const start = (workflow: string, inputs: Readonly<Record<string, string>> | undefined, token: string): Promise<Response> =>
  github(`actions/workflows/${workflow}/dispatches`, token, { method: 'POST', body: JSON.stringify({ ref: BRANCH, ...(inputs ? { inputs } : {}) }) });

/** Does each, whatever becomes of the others, then throws what failed. */
export async function each<T>(items: readonly T[], act: (item: T) => Promise<unknown>): Promise<void> {
  const failed = (await Promise.allSettled(items.map(act))).flatMap((r) => (r.status === 'rejected' ? [String(r.reason)] : []));
  if (failed.length > 0) throw new Error(failed.join('\n'));
}
