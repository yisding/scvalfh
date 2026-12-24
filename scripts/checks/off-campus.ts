#!/usr/bin/env tsx
/**
 * Prints the entries of one sport's off-campus table (src/domain/off-campus/) that no game of any level answers to: a
 * location note MaxPreps no longer has, a contest that is gone, is neutral or has another host or note, a season that is
 * over. A refresh makes such an entry and nothing breaks by it, so this is a list to tidy the table by, not a gate.
 *
 *   SCVAL_SPORT=basketball pnpm off-campus            one line per entry; exit 0
 */

import { SPORT_ID } from '../../src/catalog/sports/current';
import { offCampusProblems } from '../../src/domain/off-campus/off-campus';
import { getFreshmanGames } from '../../src/store/levels/freshman';
import { getJvGames } from '../../src/store/levels/jv';
import { getGames } from '../../src/store/season/games';
import { runCliIfMain } from '../lib/cli';

export function main(): number {
  const problems = offCampusProblems([...getGames(), ...getJvGames(), ...getFreshmanGames()]);
  for (const problem of problems) console.log(`${SPORT_ID} ${problem}`);
  console.log(`${SPORT_ID}: ${problems.length} off-campus ${problems.length === 1 ? 'entry' : 'entries'} no game answers to`);
  return 0;
}

runCliIfMain(import.meta.url, main);
