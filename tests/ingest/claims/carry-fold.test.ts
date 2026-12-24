/**
 * A carried contest from its stored claims (src/ingest/claims/resolve.ts resolveCarriedClaims): every MaxPreps game a run
 * publishes is its fixture's claims folded, the MaxPreps claim on the editor's day and host with what each other
 * source's claim says the last publication showed, classification cleared. So a contest the previous publication
 * lacks, and every contest of a run that has only the claims file, carries as the previous run published it.
 *
 * Checked over a run of the all corpus as written, and over the 2026 season's last snapshot (frozen, playoffs
 * included) with the claims a run seeds from it. The fields left out are run history, which assembly gives every game
 * from the previous snapshot: the slug, the aliases and `provenance.contentChangedAt`.
 */

import { describe, expect, it } from 'vitest';

import { ledgerEditor } from '../../../src/ingest/claims/editor';
import { claimsFromSnapshot } from '../../../src/ingest/claims/from-snapshot';
import { resolveCarriedClaims, withoutClassification } from '../../../src/ingest/claims/resolve';
import { ClaimStore } from '../../../src/ingest/claims/store';
import type { ClaimsFile } from '../../../src/ingest/claims/types';
import { GUID_RE } from '../../../src/domain/games/game-id';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { Snapshot } from '../../../src/model/snapshot';
import { final2026SnapshotRaw } from '../../support/helpers';
import { snapshotOf } from '../../pipeline/support/run-corpus';
import { STEPS, asWritten, sansHistory } from '../../claims/support/fixtures';

/** Each MaxPreps game of `snapshot` against its claims folded; returns how many were compared. */
function expectEveryContestFolds(snapshot: Snapshot, claims: ClaimsFile): number {
  const store = ClaimStore.fromFile(claims);
  const { view } = ledgerEditor(claims.fetchedAt);
  let compared = 0;
  for (const g of snapshot.games.filter((x) => GUID_RE.test(x.contestId))) {
    const id = store.fixtureOf('maxpreps', g.contestId);
    expect(id, g.contestId).toBeDefined();
    const folded = resolveCarriedClaims(store.get(id as string)!, view);
    expect(folded && sansHistory(folded), g.contestId).toEqual(sansHistory(withoutClassification(g)));
    compared += 1;
  }
  return compared;
}

describe('a MaxPreps game is its claims folded', () => {
  it('in a run of the all corpus, as written', async () => {
    const { snapshot, run } = await snapshotOf({ steps: STEPS });
    const written = asWritten({ snapshot, claims: run.result!.claims });
    expect(expectEveryContestFolds(written.previous, written.claims)).toBeGreaterThan(100);
  });

  it('in a finished season’s snapshot, with the claims seeded from it', () => {
    const snapshot = loadSnapshot(final2026SnapshotRaw());
    const seeded = claimsFromSnapshot(snapshot, ledgerEditor(snapshot.fetchedAt).view) as ClaimsFile;
    expect(expectEveryContestFolds(snapshot, seeded)).toBeGreaterThan(100);
  });
});
