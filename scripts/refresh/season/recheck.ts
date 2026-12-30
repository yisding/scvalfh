/**
 * Between a refresh's rebase and its push (scripts/refresh/push.sh). The registry in the commit was built before the
 * rebase. When what it was rebased onto changed who is who (a person corrected data/player-identity.json, or filed a
 * record by player), the registry is built again over that, and a group it no longer builds from is taken back out of
 * the commit. The rest is pushed.
 *
 *   SCVAL_SPORT=soccer tsx scripts/refresh/season/recheck.ts <commit it was built on>
 */
import { runCliIfMain } from '../../lib/cli';
import { git } from '../../lib/git';
import { builtFiles, changedGroups, filesOf, IDENTITY_FILE, REGISTRY_GROUPS } from './files';
import { holdBackRefused } from './hold-back';
import { registryFollows } from './registry';

export function main([builtOn]: readonly string[]): number {
  if (!builtOn) throw new Error('usage: recheck.ts <commit>');
  const base = 'HEAD~1';
  if (changedGroups(base, REGISTRY_GROUPS).length === 0) return 0;
  if (git('diff', '--name-only', builtOn, base, '--', IDENTITY_FILE, ...builtFiles()) === '') return 0;

  console.log('who is who changed under this refresh: building the player registry again');
  holdBackRefused(registryFollows(base), REGISTRY_GROUPS, base);
  git('add', '--', ...REGISTRY_GROUPS.flatMap(filesOf), ...builtFiles());
  // Empty when all it held is held back; push.sh pushes no empty commit.
  git('commit', '--quiet', '--amend', '--no-edit', '--allow-empty');
  return 0;
}

runCliIfMain(import.meta.url, main);
