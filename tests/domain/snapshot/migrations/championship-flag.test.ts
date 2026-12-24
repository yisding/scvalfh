/**
 * Upgrade "championship flag renamed" (src/domain/snapshot/migrations/championship-flag.ts).
 */

import { describe, expect, it } from 'vitest';

import { hasLegacyChampionshipFlag, renameChampionshipFlag } from '../../../../src/domain/snapshot/migrations/championship-flag';
import { loadSnapshot, parseSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import type { Snapshot } from '../../../../src/model/snapshot';
import { final2026SnapshotRaw, readGoldenSnapshot } from '../../../support/helpers';

/**
 * The frozen 2026-10-02 snapshot as loadSnapshot reads it today: current by construction, so a file cut from it
 * below is stale in the one way its test names.
 */
const frozen: Snapshot = loadSnapshot(readGoldenSnapshot());

/** A file with its `schemaVersion` taken off: none of the upgrades is for one (the SCVAL-only site wrote those). */
function unversioned(file: object): Record<string, unknown> {
  const out: Record<string, unknown> = { ...file };
  delete out.schemaVersion;
  return out;
}

describe('the "championship flag renamed" upgrade (a v2 file written before 2026-12-06)', () => {
  /** `frozen` as every build wrote it until then: each section's flag under field hockey's name, in its own place. */
  function legacy(full: Snapshot): Record<string, unknown> {
    const sections = full.season.sections.map((s) =>
      Object.fromEntries(Object.entries(s).map(([k, v]) => [k === 'holdsChampionship' ? 'holdsFieldHockeyChampionship' : k, v])),
    );
    return { ...structuredClone(full), season: { ...structuredClone(full.season), sections } };
  }

  it('is not asked of a current file, a file with no schemaVersion or anything that is not a snapshot', () => {
    expect(hasLegacyChampionshipFlag(frozen)).toBe(false);
    expect(hasLegacyChampionshipFlag(unversioned(legacy(frozen)))).toBe(false);
    expect(hasLegacyChampionshipFlag(null)).toBe(false);
    expect(hasLegacyChampionshipFlag({ schemaVersion: 2 })).toBe(false);
    expect(() => renameChampionshipFlag(frozen)).toThrow(/no section under the old championship flag/);
  });

  it('the schema refuses the old name, so the file loads only through the upgrade', () => {
    const old = legacy(frozen);
    expect(hasLegacyChampionshipFlag(old)).toBe(true);
    expect(() => parseSnapshot(old)).toThrow(/snapshot failed validation/);
    expect(() => loadSnapshot(old)).not.toThrow();
  });

  it('renames the key where it stands and moves nothing else: the upgraded file is the current one, byte for byte', () => {
    const old = legacy(frozen);
    const before = JSON.stringify(old);
    const renamed = renameChampionshipFlag(old);
    expect(JSON.stringify(renamed)).toBe(JSON.stringify(frozen));
    // Pure: the input is not edited.
    expect(JSON.stringify(old)).toBe(before);
    expect(loadSnapshot(old)).toEqual(loadSnapshot(structuredClone(frozen)));
  });

  it('keeps the values each section had', () => {
    const loaded = loadSnapshot(legacy(frozen));
    expect(loaded.season.sections.map((s) => [s.id, s.holdsChampionship])).toEqual(frozen.season.sections.map((s) => [s.id, s.holdsChampionship]));
    expect(loaded.season.sections.some((s) => 'holdsFieldHockeyChampionship' in s)).toBe(false);
  });

  it('a section holding both names keeps the new one', () => {
    const both = legacy(frozen);
    const sections = (both.season as { sections: Array<Record<string, unknown>> }).sections;
    sections[0] = { ...sections[0], holdsChampionship: !sections[0].holdsFieldHockeyChampionship };
    const renamed = renameChampionshipFlag(both) as { season: { sections: Array<Record<string, unknown>> } };
    expect(renamed.season.sections[0].holdsChampionship).toBe(sections[0].holdsChampionship);
    expect('holdsFieldHockeyChampionship' in renamed.season.sections[0]).toBe(false);
  });

  it('the finished 2026 season\'s file, written under the old name, loads with the new one', () => {
    // Each sport's committed snapshot is loaded by its own refresh's gate (tests/refresh/snapshot-file.test.ts).
    const raw = final2026SnapshotRaw();
    expect(hasLegacyChampionshipFlag(raw)).toBe(true);
    const sections = loadSnapshot(raw).season.sections as unknown as Array<Record<string, unknown>>;
    expect(sections.length).toBeGreaterThan(0);
    for (const s of sections) {
      expect(typeof s.holdsChampionship, String(s.id)).toBe('boolean');
      expect('holdsFieldHockeyChampionship' in s, String(s.id)).toBe(false);
    }
  });
});
