/** Git, for the scripts that read what is committed or commit what they fetched. */
import { spawnSync } from 'node:child_process';

/** Runs git and returns what it printed. */
export function git(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (status !== 0) throw new Error(`git ${args.join(' ')}: ${stderr.trim()}`);
  return stdout;
}

/** Commits what is staged: as GitHub's bot in a workflow, and as whoever runs it anywhere else. */
export function commitStaged(subject: string, body?: string): void {
  if (process.env.GITHUB_ACTIONS === 'true') {
    // In the checkout's settings, not for this command alone: the rebase before the push commits again.
    git('config', 'user.name', 'github-actions[bot]');
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
  }
  git('commit', '--quiet', '-m', subject, ...(body ? ['-m', body] : []));
  console.log(git('show', '--stat', '--format=%B', 'HEAD'));
}
