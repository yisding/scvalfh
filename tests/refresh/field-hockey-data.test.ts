/**
 * What a field hockey refresh must leave true of data/field-hockey/snapshot.json beside what ./live-data.test.ts
 * holds for every sport: the pipeline drops every row the fixture ledger rejects (a scrimmage, a second MaxPreps row
 * beside the game it repeats), whatever MaxPreps posts, so none is among the stored games.
 *
 * Only that. Whether each fixture's contest is still the game the ledger states (src/domain/corrections/ledger.ts
 * `ledgerProblems`) depends on what MaxPreps posts next: the pipeline reports it in its run log, and
 * tests/domain/corrections/ledger.test.ts holds it for the snapshot as the 2026 season ended.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { rejectionOf } from '../../src/domain/corrections/ledger';
import type { Game } from '../../src/model/game';
import { checks } from './sport';

// The ledger imported here is the build's (field hockey when SCVAL_SPORT is unset), and the file is field hockey's.
describe.skipIf(!checks('field-hockey'))('field-hockey: the snapshot and the fixture ledger', () => {
  it('stores no contest the ledger rejects', () => {
    const file = path.join(import.meta.dirname, '..', '..', 'data', 'field-hockey', 'snapshot.json');
    const { games } = JSON.parse(readFileSync(file, 'utf8')) as { games: Game[] };
    const listed = new Set(games.map((g) => g.contestId));
    expect(games.filter((g) => rejectionOf(g, listed) !== undefined).map((g) => g.contestId)).toEqual([]);
  });
});
