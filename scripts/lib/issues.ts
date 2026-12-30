/**
 * The issues a workflow keeps: one open issue a title, edited while what it says stays true, since an edit sends no mail.
 * Only a run on main writes them, and only over an issue a workflow opened: anyone can open one with the same title.
 *
 * Through `gh`, which reads GH_TOKEN and finds the repository in the checkout.
 */
import { spawnSync } from 'node:child_process';

function gh(args: readonly string[], input?: string): string {
  const { status, stdout, stderr } = spawnSync('gh', args, { encoding: 'utf8', input });
  if (status !== 0) throw new Error(`gh ${args.slice(0, 2).join(' ')}: ${stderr.trim()}`);
  return stdout;
}

/** Whether a run speaks for the site: one on another branch is a rehearsal. */
function onMain(): boolean {
  const { GITHUB_REF_NAME = 'main' } = process.env;
  return GITHUB_REF_NAME === 'main';
}

/** The number of the open issue with exactly this title, or null. */
export function openIssue(title: string): number | null {
  const found = JSON.parse(gh(['issue', 'list', '--state', 'open', '--author', 'app/github-actions', '--limit', '100', '--search', `in:title "${title}"`, '--json', 'number,title'])) as { number: number; title: string }[];
  return found.find((issue) => issue.title === title)?.number ?? null;
}

/** The titles of the open issues a workflow keeps. */
export const openTitles = (): ReadonlySet<string> =>
  new Set((JSON.parse(gh(['issue', 'list', '--state', 'open', '--author', 'app/github-actions', '--limit', '100', '--json', 'title'])) as { title: string }[]).map(({ title }) => title));

/** To the owner: GitHub mails a new issue to whoever watches the repository, which nobody does, and to whoever it is assigned. */
const assigned = () => (process.env.GITHUB_REPOSITORY_OWNER ? ['--assignee', process.env.GITHUB_REPOSITORY_OWNER] : []);

/** Opens the issue, or gives the open one this body. */
export function writeIssue(title: string, body: string): void {
  if (!onMain()) return console.log(`not on main, so not written: ${title}`);
  const number = openIssue(title);
  if (number === null) gh(['issue', 'create', '--title', title, ...assigned(), '--body-file', '-'], body);
  else gh(['issue', 'edit', String(number), '--body-file', '-'], body);
  console.log(`${number === null ? 'opened' : `updated #${number}`}: ${title}`);
}

/** Closes the issue with a comment, if one is open. */
export function closeIssue(title: string, comment: string): void {
  if (!onMain()) return;
  const number = openIssue(title);
  if (number === null) return;
  gh(['issue', 'close', String(number), '--comment', comment]);
  console.log(`closed #${number}: ${title}`);
}
