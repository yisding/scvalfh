/**
 * A fixture keeps its id when a MaxPreps contest takes over the game another source published
 * (src/ingest/claims/supersede.ts): the contest's claim joins the fixture si.com's rule 2 created, the fixture records both
 * contest ids it was published under, and `supersededGames`, read off that history, is what the previous snapshot's
 * games give (src/ingest/pipeline/steps/assemble-step.ts supersededGamesOf).
 *
 * The scenario: a run of the all corpus publishes the Greenfield at Santa Catalina game of 9/4 as si.com's
 * `sblive:6541425`; the next run reads Santa Catalina's feed with that game's contest added.
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { claimsFileText, parseClaimsText } from '../../../src/ingest/claims/file';
import type { ClaimsFile, Fixture } from '../../../src/ingest/claims/types';
import { supersededGamesOf } from '../../../src/ingest/pipeline/steps/assemble-step';
import type { Snapshot } from '../../../src/model/snapshot';
import { snapshotOf } from '../../pipeline/support/run-corpus';
import { STEPS, asWritten, catalinaContestVariant } from '../../claims/support/fixtures';

const FILL = 'sblive:6541425';
/** The contest the added feed row gives the game (tests/fixtures/pipeline/santa-catalina-gre-0904-row.json). */
const CONTEST = '11111111-2222-4333-8444-555555555555';

const holding = (claims: ClaimsFile, contestId: string): Fixture | undefined =>
  claims.fixtures.find((f) => (f.published ?? []).some((p) => p.contestId === contestId));

let first: { snapshot: Snapshot; claims: ClaimsFile };
let next: { snapshot: Snapshot; claims: ClaimsFile };
beforeAll(async () => {
  const a = await snapshotOf({ steps: STEPS });
  const written = asWritten({ snapshot: a.snapshot, claims: a.run.result!.claims });
  first = { snapshot: written.previous, claims: written.claims };
  const b = await snapshotOf({ steps: STEPS, variants: [catalinaContestVariant()], ...written });
  next = { snapshot: b.snapshot, claims: parseClaimsText(claimsFileText(b.run.result!.claims)) };
});

describe('a MaxPreps contest that takes over an si.com rule-2 game', () => {
  it('joins the fixture the rule-2 game was published on, which keeps its id', () => {
    const before = holding(first.claims, FILL);
    expect(before?.claims.maxpreps).toBeUndefined();
    const after = holding(next.claims, CONTEST);
    expect(after?.id).toBe(before?.id);
    expect(after?.claims.maxpreps?.ref).toBe(CONTEST);
    expect(next.claims.fixtures.filter((f) => f.claims.maxpreps?.ref === CONTEST)).toHaveLength(1);
  });

  it('records every contest id the game was published under, in order', () => {
    expect(holding(next.claims, CONTEST)?.published?.map((p) => p.contestId)).toEqual([FILL, CONTEST]);
  });

  it('publishes supersededGames from the fixture’s history as the previous snapshot’s games give it', () => {
    expect(next.snapshot.supersededGames).toEqual({ [FILL]: CONTEST });
    expect(next.snapshot.supersededGames).toEqual(supersededGamesOf(next.snapshot.games, first.snapshot));
  });
});
