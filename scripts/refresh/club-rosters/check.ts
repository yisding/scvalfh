/**
 * Commits the rosters a refresh read, when they may be (judge.ts), and puts the committed copy back when they may not. A
 * copy that is refused ends the run green: the issue says so (report.ts).
 *
 *   FETCHED=success tsx scripts/refresh/club-rosters/check.ts
 *
 * FETCHED is what became of the fetch. Gives the workflow `changed`, whether there is a commit.
 */
import { appendFileSync } from 'node:fs';

import { runCliIfMain } from '../../lib/cli';
import { commitStaged, git } from '../../lib/git';
import { COPY, judge, noteVerdict, type Verdict } from './judge';

function verdictOnTheRead(): Verdict {
  const { FETCHED } = process.env;
  if (FETCHED !== 'success') return { kind: 'refused', line: 'the rosters could not all be read: the log of the fetch says which' };
  try {
    return judge('HEAD');
  } catch (error) {
    return { kind: 'refused', line: `the new copy could not be judged: ${(error as Error).message}` };
  }
}

export function main(): number {
  const verdict = verdictOnTheRead();
  noteVerdict(verdict);
  const changed = verdict.kind === 'changed';
  if (changed) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
    git('add', '--', COPY);
    commitStaged(`data: refresh volleyball club rosters ${day} · ${verdict.line}`);
  } else {
    git('checkout', 'HEAD', '--', COPY);
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
