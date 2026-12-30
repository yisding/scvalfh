#!/usr/bin/env tsx
/**
 * Whether a refetched kept copy of the club rosters says anything the committed one does not, for a refresh by hand: the
 * weekly one asks the same rule (scripts/refresh/club-rosters/judge.ts; src/ingest/club-rosters/club-rosters-change.ts).
 *
 *   pnpm club-rosters-changed <committed copy> <refetched copy>
 *
 * Prints one line, and exits 0 on each:
 *   unchanged: ...   the two differ at most in the read's time and the notes' dates: nothing to commit
 *   changed: ...     a roster, a team or a count differs: commit it
 *   refused: ...     more than a tenth of the teams a league listed in the committed copy are not listed now (absent, or
 *                    carried forward as no longer in the league's list): a feed that answered short, not committed. A team
 *                    the source lists with nobody on it (carried as emptied) is not counted: that is a club emptying its
 *                    roster before a new season, which is committed and counted in the line
 * A file that is not the kept copy's shape fails (exit 1). Reads and reports only.
 */

import { readFileSync } from 'node:fs';

import { validateData } from '../../src/core/schema-primitives';
import { ClubRostersFileSchema } from '../../src/ingest/club-rosters/club-rosters';
import { verdictOn } from '../../src/ingest/club-rosters/club-rosters-change';
import { runCliIfMain } from '../lib/cli';

const USAGE = 'Usage: pnpm club-rosters-changed <committed copy> <refetched copy>';

const load = (file: string) => validateData('club-rosters', ClubRostersFileSchema, JSON.parse(readFileSync(file, 'utf8')));

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  if (argv.length !== 2 || argv.some((a) => a.startsWith('-'))) {
    console.error(USAGE);
    return 2;
  }
  const { kind, line } = verdictOn(load(argv[0]), load(argv[1]));
  console.log(`${kind}: ${line}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
