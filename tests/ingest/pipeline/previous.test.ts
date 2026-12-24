/** What a step asks of the previous run (src/ingest/pipeline/previous.ts). */

import { describe, expect, it } from 'vitest';

import { asOfStamp, hasPreviousData, lastFreshStamp } from '../../../src/ingest/pipeline/previous';
import type { Snapshot } from '../../../src/model/snapshot';

describe('the previous run', () => {
  it('formats the as-of stamp and knows when a league has previous data', () => {
    expect(asOfStamp('2026-09-29T14:02:00.000Z')).toBe('Tue Sep 29, 7:02 AM');
    const previous = {
      leagueHealth: [
        { leagueId: 'scval', lastFreshAt: '2026-10-01T14:00:00.000Z' },
        { leagueId: 'bval', lastFreshAt: null },
      ],
    } as unknown as Snapshot;
    expect(hasPreviousData(previous, 'scval')).toBe(true);
    expect(hasPreviousData(previous, 'bval')).toBe(false);
    expect(hasPreviousData(previous, 'pcal')).toBe(false);
    expect(hasPreviousData(null, 'scval')).toBe(false);
    expect(lastFreshStamp(previous, 'scval')).toBe('Thu Oct 1, 7:00 AM');
    expect(lastFreshStamp(previous, 'bval')).toBeNull();
    expect(lastFreshStamp(null, 'scval')).toBeNull();
  });
});
