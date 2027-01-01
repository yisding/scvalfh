#!/usr/bin/env tsx
/**
 * Prints what one sport's off-campus table (src/domain/off-campus/) leaves for a person, over the games of every level:
 *
 *   - the location notes that seem to name another place than the host's campus and that the table does not have. Until
 *     someone reads one into it, the game's page shows the host's address;
 *   - the entries no game answers to: a note MaxPreps no longer has, a contest that is gone, is neutral or has another
 *     host or note, a season that is over.
 *
 * A refresh makes both and nothing breaks by them, so this is a list to read by, not a gate. With nothing to read it
 * prints nothing.
 *
 *   SCVAL_SPORT=basketball pnpm off-campus            one line per note or entry; exit 0
 *   pnpm off-campus --github                          also a `::warning` annotation for each note (the refreshes)
 */

import { SPORT_ID } from '../../src/catalog/sports/current';
import { offCampusProblems, unreadNotes } from '../../src/domain/off-campus/off-campus';
import { getFreshmanGames } from '../../src/store/levels/freshman';
import { getJvGames } from '../../src/store/levels/jv';
import { getGames } from '../../src/store/season/games';
import { annotate } from '../lib/annotate';
import { runCliIfMain } from '../lib/cli';

export function main(argv: readonly string[]): number {
  const unknown = argv.find((a) => a !== '--github');
  if (unknown !== undefined) throw new Error(`unknown argument ${unknown}`);
  const games = [...getGames(), ...getJvGames(), ...getFreshmanGames()];
  for (const note of unreadNotes(games)) {
    const line = `${SPORT_ID} note to read: ${note}`;
    console.log(line);
    if (argv.includes('--github')) annotate('warning', `A home game that may be elsewhere (${SPORT_ID})`, line);
  }
  for (const problem of offCampusProblems(games)) console.log(`${SPORT_ID} ${problem}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
