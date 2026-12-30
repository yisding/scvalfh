/**
 * A scratch repository with one sport's committed data, for the tests of scripts/refresh/season/: what a refresh read is
 * written over it, and a stand-in `pnpm` builds the registry and runs the tests.
 *
 * A file is a list of words, so a test says what is wrong with it: `build-players` does not build over a roster or stats
 * file that says `breaks-build`, the registry's own tests refuse a registry built from one that says `breaks-registry`,
 * and the gate refuses any file that says `breaks-gate`.
 */
import path from 'node:path';

import { commitAll, fakeCommands, fakeVitest, gitInit, put, scratchDir, textOf } from './shell';

export const SOCCER = {
  results: 'data/soccer/snapshot.json',
  jv: 'data/soccer/jv.json',
  freshman: 'data/soccer/freshman.json',
  stats: 'data/soccer/player-stats.json',
  rosters: 'data/soccer/rosters.json',
  jvRosters: 'data/soccer/jv-rosters.json',
  registry: 'data/players.json',
  identity: 'data/player-identity.json',
  commitments: 'data/commitments.json',
} as const;

/** The one test of the gate. */
const GATE_TEST = 'tests/refresh/pages.test.ts';

const PNPM = `echo "$*" >> "$CALLS"
has() { cat data/soccer/*.json data/players.json | grep -q "$1"; }
case "$*" in
  *build-players*)
    built="$(cat data/soccer/rosters.json data/soccer/jv-rosters.json data/soccer/player-stats.json data/player-identity.json | tr '\\n' ' ')"
    case "$built" in *breaks-build*) echo 'FAILED: registry: two players are one'; exit 1 ;; esac
    echo "built from $built" > data/players.json
    case "$built" in *re-keys*) echo re-keyed > data/commitments.json ;; esac ;;
  *players-registry.test.ts) if grep -q breaks-registry data/players.json; then echo 'AssertionError: expected one player'; exit 1; fi ;;
  *tests/refresh*) ${fakeVitest(GATE_TEST, 'has breaks-gate')} ;;
esac`;

/** The repository and its stand-ins. Every file says `committed`. */
export function seasonRepo(): { dir: string; bin: string; runnerTemp: string } {
  const root = scratchDir();
  const dir = path.join(root, 'repo');
  gitInit(dir);
  for (const file of Object.values(SOCCER)) put(dir, file, 'committed\n');
  put(dir, GATE_TEST, 'a test\n');
  commitAll(dir, 'base');
  return { dir, bin: fakeCommands(path.join(root, 'bin'), { pnpm: PNPM }), runnerTemp: path.join(root, 'temp') };
}

/** Why a run held a group back, as it noted it for the report; null when it did not. */
export const heldBack = (runnerTemp: string, group: string): string | null => textOf(path.join(runnerTemp, 'held-back', `${group}.txt`));
