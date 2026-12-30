/**
 * The player registry (docs/people/registry.md) after a refresh: whatever the rosters and stats on disk build. Behind
 * them, every check of main that builds the registry and compares would be red.
 */
import { SPORT_ID } from '../../../src/catalog/sports/current';
import { annotate } from '../../lib/annotate';
import { run } from '../../lib/command';
import { git } from '../../lib/git';
import { builtFiles, changedGroups, differs, filedByPerson, IDENTITY_FILE, putBack, REGISTRY_GROUPS } from './files';
import type { Check } from './hold-back';

const TEST = 'tests/ingest/player-registry/players-registry.test.ts';

/**
 * A check that makes the registry the one the files on disk build, and holds it to its own tests. It starts from
 * `base`'s each time, so nothing an earlier try built is built on, and builds only when the rosters or stats are others
 * than the last time.
 */
export function registryFollows(base: string): Check {
  let builtOver: string | null = null;
  return () => {
    const changed = changedGroups(base, REGISTRY_GROUPS).join();
    if (changed === builtOver) return null;
    builtOver = null;
    putBack(base, builtFiles());
    if (changed !== '') {
      const failed =
        run('pnpm', ['-s', 'build-players', '--no-stamp'], /^(FAILED|Error)/, 'the player registry (pnpm build-players) does not build over them') ??
        run('pnpm', ['exec', 'vitest', 'run', TEST], /(AssertionError|Error):/, `the player registry built from them fails ${TEST}`);
      if (failed !== null) return `${failed}\nCorrect ${IDENTITY_FILE} or the test, then run pnpm build-players and commit.`;
    }
    builtOver = changed;
    return null;
  };
}

/** Says which files a person keeps were re-keyed, for someone to look over in the commit. */
export function warnOfRekeyed(base: string): void {
  if (!differs(base, filedByPerson())) return;
  const files = git('diff', '--name-only', base, '--', ...filedByPerson()).trim().split('\n').join(', ');
  annotate('warning', `Re-keyed (${SPORT_ID})`, `pnpm build-players moved records filed by person in ${files}: an ID it retired became the one that stayed, or a name took the roster's spelling. They are committed with the registry; look over the diff.`);
}
