/**
 * Between a roster refresh's rebase and its push (scripts/refresh/push.sh). A refresh takes half an hour, and a tie someone
 * added meanwhile may cite a roster that changed: so the copy is judged again on the tree about to be pushed. Refused there,
 * nothing is pushed.
 *
 *   tsx scripts/refresh/club-rosters/recheck.ts
 */
import { runCliIfMain } from '../../lib/cli';
import { git } from '../../lib/git';
import { COPY, judge, noteVerdict } from './judge';

export function main(): number {
  const base = 'HEAD~1';
  const verdict = judge(base);
  noteVerdict(verdict);
  if (verdict.kind === 'refused') return 1;
  if (verdict.kind === 'unchanged') git('checkout', base, '--', COPY);
  git('add', '--', COPY);
  // Empty when someone pushed the same rosters: push.sh pushes no empty commit.
  git('commit', '--quiet', '--amend', '--no-edit', '--allow-empty');
  return 0;
}

runCliIfMain(import.meta.url, main);
