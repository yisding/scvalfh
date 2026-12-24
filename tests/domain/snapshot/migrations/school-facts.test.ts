/**
 * Upgrade "school corrected" (src/domain/snapshot/migrations/school-facts.ts).
 */

import { describe, expect, it } from 'vitest';

import { TEAMS } from '../../../../src/catalog/teams/teams';
import { applySchoolFacts, hasOldSchoolFacts } from '../../../../src/domain/snapshot/migrations/school-facts';
import { loadSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import type { Snapshot } from '../../../../src/model/snapshot';
import { readGoldenSnapshot } from '../../../support/helpers';

/** The frozen 2026-10-02 snapshot as loadSnapshot reads it today: current by construction. */
const frozen: Snapshot = loadSnapshot(readGoldenSnapshot());

/** `frozen` with one field of its first team as a file from before a correction holds it. */
function stale(fields: Partial<Snapshot['teams'][number]>): Snapshot {
  const file = structuredClone(frozen);
  file.teams[0] = { ...file.teams[0]!, ...fields };
  return file;
}

describe('the "school corrected" upgrade', () => {
  it('is not asked of a current file, a file with no schemaVersion or anything that is not a snapshot', () => {
    expect(hasOldSchoolFacts(frozen)).toBe(false);
    expect(hasOldSchoolFacts({ ...stale({ city: 'Elsewhere' }), schemaVersion: undefined })).toBe(false);
    expect(hasOldSchoolFacts(null)).toBe(false);
    expect(hasOldSchoolFacts({ schemaVersion: 2 })).toBe(false);
    expect(() => applySchoolFacts(frozen)).toThrow(/every team has its school’s mascot and city/);
  });

  it.each([[{ mascot: 'Old Mascots' }], [{ city: 'Elsewhere' }]])('brings %o to the registry’s value and moves nothing else', (fields) => {
    const old = stale(fields);
    const before = JSON.stringify(old);
    expect(hasOldSchoolFacts(old)).toBe(true);
    expect(JSON.stringify(applySchoolFacts(old))).toBe(JSON.stringify(frozen));
    // Pure: the input is not edited.
    expect(JSON.stringify(old)).toBe(before);
    expect(loadSnapshot(old)).toEqual(frozen);
  });

  it('leaves a name alone, which the file’s games repeat, and a team the registry does not have', () => {
    expect(hasOldSchoolFacts(stale({ name: 'Another Name' }))).toBe(false);
    expect(hasOldSchoolFacts(stale({ id: 'no-such-team', mascot: 'Old Mascots' }))).toBe(false);
  });

  it('gives every team of a file captured earlier its school’s mascot and city', () => {
    expect(frozen.teams.map((t) => [t.slug, t.mascot, t.city])).toEqual(TEAMS.map((t) => [t.slug, t.mascot, t.city]));
  });
});
