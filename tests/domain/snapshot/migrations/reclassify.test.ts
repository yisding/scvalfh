/**
 * Upgrade "rules changed" (src/domain/snapshot/migrations/reclassify.ts), on the finished 2026 season (tests/support/
 * helpers.ts FINAL_2026_SNAPSHOT) as a pipeline with older rules would have written it.
 */

import { describe, expect, it } from 'vitest';

import { countsOf } from '../../../../src/domain/snapshot/counts';
import { needsReclassification, reclassify } from '../../../../src/domain/snapshot/migrations/reclassify';
import { loadSnapshot, parseSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import { stableStringify } from '../../../../src/core/stable-json';
import { buildCrossCheck } from '../../../../src/domain/standings/cross-check';
import { computeStandings } from '../../../../src/domain/standings/engine';
import { divisionGames } from '../../../../src/domain/standings/records';
import type { Game } from '../../../../src/model/game';
import type { ReportedRecord } from '../../../../src/model/standings';
import type { Snapshot } from '../../../../src/model/snapshot';
import type { TeamId } from '../../../../src/model/ids';
import { final2026SnapshotRaw } from '../../../support/helpers';

/** A file with its `schemaVersion` taken off: none of the upgrades is for one (the SCVAL-only site wrote those). */
function unversioned(file: object): Record<string, unknown> {
  const out: Record<string, unknown> = { ...file };
  delete out.schemaVersion;
  return out;
}

// ---------------------------------------------------------------- "rules changed" (DESIGN §24.11)

/**
 * The finished 2026 season as its last refresh wrote it (tests/support/helpers.ts FINAL_2026_SNAPSHOT): a frozen copy,
 * so no refresh of data/field-hockey/snapshot.json can change what these tests read.
 */
const COMMITTED = final2026SnapshotRaw() as Snapshot;

function reportedOf(s: Snapshot): Map<TeamId, ReportedRecord> {
  return new Map(s.standings.flatMap((r) => (r.reported ? [[r.teamId, r.reported] as const] : [])));
}

/**
 * `full` with `games` and the rows of `divisions` recomputed from them: a file the pipeline would have written over
 * those games.
 */
function rewritten(full: Snapshot, games: Game[], divisions: ReadonlySet<string>, classification: 'contest-type' | 'membership'): Snapshot {
  const fresh = computeStandings(games, { reported: reportedOf(full) });
  const standings = full.standings.map((r) => (divisions.has(r.division) ? fresh.find((x) => x.teamId === r.teamId && x.division === r.division)! : r));
  const leagueHealth = full.leagueHealth.map((h) => ({
    ...h,
    divisions: h.divisions.map((d) => (divisions.has(d.divisionId)
      ? { ...d, classification, countedFinals: divisionGames(games, d.divisionId).length }
      : d)),
  }));
  return { ...full, games, standings, crossCheck: buildCrossCheck(standings), leagueHealth, counts: countsOf(games, standings) };
}

/** The committed file as the flag-based Sunset (before §24.11) wrote it: only MaxPreps-flagged games count. */
function underSunsetFlag(full: Snapshot): Snapshot {
  const games = full.games.map((g): Game => (g.leagueDivision === 'sunset'
    ? { ...g, countsFor: g.isLeague && g.postseason === null ? 'sunset' : null }
    : g));
  return rewritten(full, games, new Set(['sunset']), 'contest-type');
}

describe('the "rules changed" upgrade (a v2 file written under the flag-based Sunset)', () => {
  // The committed file as the loader brings it up to today's rules (a league game named since, recorded results):
  // the file the pipeline would write now, which is what a flag-based Sunset file must load as.
  const CURRENT = JSON.parse(JSON.stringify(loadSnapshot(COMMITTED))) as Snapshot;
  const flagged = underSunsetFlag(CURRENT);

  it('is a different file that the schema rejects on countsFor', () => {
    const sunset = (s: Snapshot) => s.games.filter((g) => g.countsFor === 'sunset').length;
    expect(sunset(flagged)).toBeLessThan(sunset(CURRENT));
    expect(() => parseSnapshot(flagged)).toThrow(/countsFor null != classifyGame sunset/);
  });

  it('recognises a file whose games no longer classify as written, and nothing else', () => {
    expect(needsReclassification(flagged)).toBe(true);
    expect(needsReclassification(CURRENT)).toBe(false);
    expect(needsReclassification(unversioned(flagged))).toBe(false);
    expect(needsReclassification(null)).toBe(false);
    expect(needsReclassification({ ...CURRENT, games: 'nope' })).toBe(false);
    expect(() => reclassify(CURRENT)).toThrow(/need reclassifying/);
  });

  it('loads it as the file the pipeline writes today: a round trip to the same snapshot', () => {
    expect(stableStringify(loadSnapshot(flagged))).toBe(stableStringify(loadSnapshot(CURRENT)));
  });

  it('recomputes only the divisions whose games changed and does not mutate its input', () => {
    const before = JSON.stringify(flagged);
    const upgraded = reclassify(flagged) as Snapshot;
    expect(JSON.stringify(flagged)).toBe(before);
    const others = (s: Snapshot) => s.standings.filter((r) => r.division !== 'sunset');
    expect(stableStringify(others(upgraded))).toBe(stableStringify(others(flagged)));
    expect(stableStringify(upgraded.leagueHealth.filter((h) => h.leagueId !== 'sunset'))).toBe(
      stableStringify(flagged.leagueHealth.filter((h) => h.leagueId !== 'sunset')),
    );
    expect(upgraded.season.leagues.filter((l) => l.id !== 'sunset')).toEqual(flagged.season.leagues.filter((l) => l.id !== 'sunset'));
    expect(upgraded.games.map((g) => g.contestId)).toEqual(flagged.games.map((g) => g.contestId));
    const health = upgraded.leagueHealth.find((h) => h.leagueId === 'sunset')!.divisions[0];
    expect(health.classification).toBe('membership');
    expect(health.countedFinals).toBe(divisionGames(upgraded.games, 'sunset').length);
    // Kept as written: the counts that need a clock or a feed.
    const was = flagged.leagueHealth.find((h) => h.leagueId === 'sunset')!.divisions[0];
    expect([health.previousCountedFinals, health.missingLeaguePast, health.meta, health.reportedRows]).toEqual(
      [was.previousCountedFinals, was.missingLeaguePast, was.meta, was.reportedRows],
    );
  });

  it('re-tags a game whose postseason tag is stale (a crossover played inside a widened pairing window)', () => {
    // Before the SCVAL pairings had a window, a crossover played on Oct 29 was written with no tag (Mitty v
    // St. Ignatius) or with MaxPreps' playoff flag read as a CCS game (Valley Christian v Palo Alto).
    const crossovers = CURRENT.games.filter((g) => g.postseason?.kind === 'scval-crossover');
    expect(crossovers.length).toBeGreaterThan(0);
    const [untagged, ...rest] = crossovers;
    const games = CURRENT.games.map((g): Game => {
      if (g.contestId === untagged.contestId) return { ...g, postseason: null };
      if (rest[0] && g.contestId === rest[0].contestId) return { ...g, postseason: { kind: 'ccs', leagueId: 'scval', via: 'contest-type-4' } };
      return g;
    });
    const stale = { ...CURRENT, games };
    expect(needsReclassification(stale)).toBe(true);
    expect(stableStringify(loadSnapshot(stale))).toBe(stableStringify(loadSnapshot(CURRENT)));
  });

  it('moves a game whose teams changed division (Bonita and Chaminade, Sunset → the LA independents)', () => {
    // Before DESIGN §24.10 the file held Bonita–Chaminade as a Sunset game.
    const games = CURRENT.games.map((g): Game => (g.leagueDivision === 'independents' && g.postseason === null
      ? { ...g, leagueDivision: 'sunset', countsFor: 'sunset' }
      : g));
    expect(games.filter((g) => g.leagueDivision === 'sunset').length).toBeGreaterThan(CURRENT.games.filter((g) => g.leagueDivision === 'sunset').length);
    const stale = { ...CURRENT, games };
    expect(() => parseSnapshot(stale)).toThrow(/leagueDivision sunset but a side is not a member/);
    expect(needsReclassification(stale)).toBe(true);
    expect(stableStringify(loadSnapshot(stale))).toBe(stableStringify(loadSnapshot(CURRENT)));
  });
});
