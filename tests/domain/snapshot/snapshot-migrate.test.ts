/**
 * The upgrades a stored file gets when it is loaded (src/domain/snapshot/snapshot-migrate.ts), together: the frozen
 * 2026-10-02 snapshot needs them, and once loaded needs none. Each upgrade alone, on a file put back to how one from
 * before the change looked, is in ./migrations/.
 */

import { describe, expect, it } from 'vitest';

import { LEAGUES, leagueOfDivision } from '../../../src/catalog/leagues/leagues';
import { lacksConfiguredLeagues } from '../../../src/domain/snapshot/migrations/configured-leagues';
import { hasLegacyChampionshipFlag } from '../../../src/domain/snapshot/migrations/championship-flag';
import { needsPlayoffGames } from '../../../src/domain/snapshot/migrations/playoff-games';
import { needsReclassification } from '../../../src/domain/snapshot/migrations/reclassify';
import { needsRecordedResults } from '../../../src/domain/snapshot/migrations/recorded-results';
import { hasOldSchoolFacts } from '../../../src/domain/snapshot/migrations/school-facts';
import { loadSnapshot, parseSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import { TEAMS } from '../../../src/catalog/teams/teams';
import type { Snapshot } from '../../../src/model/snapshot';
import { readGoldenSnapshot } from '../../support/helpers';

/**
 * The frozen 2026-10-02 snapshot as loadSnapshot reads it today: current by construction, so a file cut from it
 * below is stale in the one way its test names.
 */
const frozen: Snapshot = loadSnapshot(readGoldenSnapshot());

describe('the frozen 2026-10-02 snapshot (the file the stale files in ./migrations/ are cut from)', () => {
  it('is a v2 file of its date (no game URLs, no recorded results), and nothing is left to upgrade once loaded', () => {
    const raw = readGoldenSnapshot();
    expect(raw.schemaVersion).toBe(2);
    expect(parseSnapshot(raw).games.every((g) => g.slug === undefined)).toBe(true);
    expect(needsRecordedResults(raw)).toBe(true);
    expect(frozen.games.every((g) => typeof g.slug === 'string')).toBe(true);
    expect(hasLegacyChampionshipFlag(frozen)).toBe(false);
    expect(lacksConfiguredLeagues(frozen)).toBe(false);
    expect(needsReclassification(frozen)).toBe(false);
    expect(needsRecordedResults(frozen)).toBe(false);
    expect(needsPlayoffGames(frozen)).toBe(false);
    expect(hasOldSchoolFacts(frozen)).toBe(false);
  });

  it('holds the whole registry, with results for the SCVAL alone', () => {
    expect(frozen.teams.map((t) => t.id)).toEqual(TEAMS.map((t) => t.id));
    expect(frozen.season.leagues.map((l) => l.id)).toEqual(LEAGUES.map((l) => l.id));
    expect(frozen.games).toHaveLength(158);
    expect(frozen.games.filter((g) => g.countsFor !== null).every((g) => leagueOfDivision(g.countsFor!).id === 'scval')).toBe(true);
    expect(frozen.leagueHealth.filter((h) => h.state !== 'degraded').map((h) => h.leagueId)).toEqual(['scval']);
  });

  it('loads to the same snapshot a second time', () => {
    expect(loadSnapshot(JSON.parse(JSON.stringify(frozen)))).toEqual(frozen);
  });
});
