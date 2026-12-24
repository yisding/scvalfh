/**
 * Which ledger is this build's sport's, and its duplicate rows: what can be read of the ledger with no team registry,
 * so that src/store/redirects/games.ts, which proxy.ts loads on a request, can. ./ledger.ts checks the ledger and is
 * where everything else reads it.
 */

import { bySport } from '../../catalog/sports/current';
import type { ContestId } from '../../model/ids';
import { BASKETBALL_LEDGER } from './basketball';
import { FIELD_HOCKEY_LEDGER } from './field-hockey';
import type { FixtureLedger } from './shape';
import { SOCCER_LEDGER } from './soccer';
import { VOLLEYBALL_LEDGER } from './volleyball';

/** A ledger with nothing in it: the VAL's, so far, and what a test passes to read a source as it is. */
export const EMPTY_LEDGER: FixtureLedger = { fixtures: [], rejected: {} };

/** This build's sport's ledger (src/catalog/sports/current.ts). */
export const LEDGER: FixtureLedger = bySport<FixtureLedger>({
  'field-hockey': FIELD_HOCKEY_LEDGER,
  soccer: SOCCER_LEDGER,
  basketball: BASKETBALL_LEDGER,
  volleyball: VOLLEYBALL_LEDGER,
  'val-soccer': EMPTY_LEDGER,
});

/** The contest each fixture of `ledger` keeps, by each of its duplicate rows. */
export function duplicateContests(ledger: FixtureLedger): Record<ContestId, ContestId> {
  const out: Record<ContestId, ContestId> = {};
  for (const { sources } of ledger.fixtures) {
    if (sources.maxpreps === undefined) continue;
    for (const second of Object.keys(sources.maxprepsDuplicates ?? {})) out[second] = sources.maxpreps;
  }
  return out;
}
