/**
 * Holds what a refresh read to the tests, before anything is committed: the player registry must build from the rosters
 * and stats, and the gate must pass, `tests/refresh`, which loads every data file of the sport and renders its pages. A
 * group of files either refuses is held back (hold-back.ts); results that the gate refuses with everything else put back
 * fail the run, and nothing is committed.
 *
 *   SCVAL_SPORT=soccer tsx scripts/refresh/season/check.ts
 */
import { runCliIfMain } from '../../lib/cli';
import { run } from '../../lib/command';
import { GROUPS, REGISTRY_GROUPS } from './files';
import { holdBackRefused } from './hold-back';
import { registryFollows, warnOfRekeyed } from './registry';

const gate = () => run('pnpm', ['exec', 'vitest', 'run', 'tests/refresh'], /^ *(FAIL|×) |(AssertionError|Error):/, 'the tests (tests/refresh) fail with them');

export function main(): number {
  const registry = registryFollows('HEAD');
  holdBackRefused(registry, REGISTRY_GROUPS, 'HEAD');
  // Without the rosters or the stats the registry is another one, and has to pass too.
  const accepted = holdBackRefused(() => registry() ?? gate(), GROUPS, 'HEAD');
  if (!accepted) throw new Error('the tests refuse the results themselves: nothing is committed');
  warnOfRekeyed('HEAD');
  return 0;
}

runCliIfMain(import.meta.url, main);
