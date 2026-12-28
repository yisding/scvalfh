/**
 * Upgrade "league added" (src/domain/snapshot/migrations/configured-leagues.ts): a file written before the EAL existed
 * keeps loading, and so does a NorCal file written before the Sunset and the three San Diego leagues and their
 * sections.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { requireCcs } from '../../../../src/catalog/leagues/config/sections';
import { LEAGUES, leaguesInRegion } from '../../../../src/catalog/leagues/leagues';
import { addConfiguredLeagues, lacksConfiguredLeagues } from '../../../../src/domain/snapshot/migrations/configured-leagues';
import { loadSnapshot, parseSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import { stableStringify } from '../../../../src/core/stable-json';
import { TEAMS, teamsInLeague } from '../../../../src/catalog/teams/teams';
import type { Game } from '../../../../src/model/game';
import type { Snapshot } from '../../../../src/model/snapshot';
import { VARIANTS_DIR, final2026SnapshotRaw, readGoldenSnapshot } from '../../../support/helpers';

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

// ---------------------------------------------------------------- the "league added" upgrade (D15)

const EAL_SLUGS = new Set(teamsInLeague('eal').map((t) => t.slug));

/** The frozen snapshot as a four-league v2 file would have it: every EAL entry stripped. */
function withoutEal(full: Snapshot): Snapshot {
  const s = structuredClone(full);
  const unslug = (g: Game): Game => ({
    ...g,
    home: g.home.slug && EAL_SLUGS.has(g.home.slug) ? { ...g.home, slug: null } : g.home,
    away: g.away.slug && EAL_SLUGS.has(g.away.slug) ? { ...g.away, slug: null } : g.away,
  });
  const byLeague = { ...s.counts.byLeague };
  delete byLeague.eal;
  return {
    ...s,
    season: {
      ...s.season,
      sections: s.season.sections.filter((x) => x.id !== 'ns'),
      leagues: s.season.leagues.filter((l) => l.id !== 'eal'),
    },
    teams: s.teams.filter((t) => t.league !== 'eal'),
    games: s.games.map(unslug),
    standings: s.standings.filter((r) => r.division !== 'eal'),
    playoffs: { ...s.playoffs!, games: s.playoffs!.games.map(unslug) },
    leagueHealth: s.leagueHealth.filter((h) => h.leagueId !== 'eal'),
    crossCheck: s.crossCheck.filter((r) => !EAL_SLUGS.has(r.slug)),
    counts: { ...s.counts, teams: s.teams.length - EAL_SLUGS.size, byLeague },
  };
}

describe('the "league added" upgrade (a v2 file written before the EAL existed)', () => {
  const full = structuredClone(frozen);
  const stripped = withoutEal(full);

  it('recognises a v2 file whose leagues are a proper, in-order subsequence of the config', () => {
    expect(stripped.season.leagues.map((l) => l.id)).toEqual(['scval', 'bval', 'pcal', 'mcal', 'sunset', 'city', 'north-county', 'metro', 'independents']);
    // The frozen snapshot has two Bella Vista games: the stripped file holds them as name-only opponents.
    expect(stripped.games.filter((g) => g.home.name === 'Bella Vista' || g.away.name === 'Bella Vista')).toHaveLength(2);
    expect(lacksConfiguredLeagues(stripped)).toBe(true);
    expect(lacksConfiguredLeagues(full)).toBe(false);
    expect(lacksConfiguredLeagues(unversioned(stripped))).toBe(false);
    expect(lacksConfiguredLeagues(null)).toBe(false);
    const reordered = { ...stripped, season: { ...stripped.season, leagues: [...stripped.season.leagues].reverse() } };
    expect(lacksConfiguredLeagues(reordered)).toBe(false);
    const unknown = { ...stripped, season: { ...stripped.season, leagues: [{ id: 'nope' }] } };
    expect(lacksConfiguredLeagues(unknown)).toBe(false);
    expect(() => addConfiguredLeagues(full)).toThrow(/lacks a configured league/);
  });

  it('loads it as if it had been written with the EAL: a round trip to the same snapshot', () => {
    expect(() => parseSnapshot(stripped)).toThrow(/snapshot failed validation/);
    expect(stableStringify(loadSnapshot(stripped))).toBe(stableStringify(loadSnapshot(full)));
  });

  it('leaves the existing leagues untouched and does not mutate its input', () => {
    const before = JSON.stringify(stripped);
    const upgraded = addConfiguredLeagues(stripped) as Snapshot;
    expect(JSON.stringify(stripped)).toBe(before);
    expect(stableStringify(upgraded.standings.filter((r) => r.division !== 'eal'))).toBe(stableStringify(stripped.standings));
    expect(stableStringify(upgraded.leagueHealth.filter((h) => h.leagueId !== 'eal'))).toBe(stableStringify(stripped.leagueHealth));
    // The EAL's rows land where config puts them: after MCAL's, before the Sunset's.
    const at = upgraded.standings.findIndex((r) => r.division === 'eal');
    expect(upgraded.standings.slice(at, at + 6).map((r) => r.slug)).toEqual([...EAL_SLUGS]);
    expect(upgraded.standings[at - 1].division).toBe('marin-county');
    expect(upgraded.standings[at + 6].division).toBe('sunset');
    const bv = upgraded.games.filter((g) => g.away.name === 'Bella Vista');
    expect(bv.map((g) => [g.away.slug, g.leagueDivision, g.countsFor])).toEqual([
      ['bella-vista', null, null], ['bella-vista', null, null],
    ]);
  });

  it('takes the CCS berth table afresh from config, so a CCS league added since the file was written has its key', () => {
    // A file written before a CCS league joined the config holds no berth count for it (the winter builds' snapshots
    // before the PAL and the SCCAL, 2026-11-21): simulated here by dropping BVAL's key as well as the EAL.
    const olderTable = Object.fromEntries(Object.entries(stripped.playoffs!.format.autoQualifiers).filter(([k]) => k !== 'bval'));
    const older = { ...stripped, playoffs: { ...stripped.playoffs!, format: { ...stripped.playoffs!.format, autoQualifiers: olderTable } } };
    expect(() => parseSnapshot(older)).toThrow(/autoQualifiers keys/);
    const upgraded = addConfiguredLeagues(older) as Snapshot;
    expect(upgraded.playoffs!.format.autoQualifiers).toEqual(requireCcs().autoQualifiers);
    expect(stableStringify(loadSnapshot(older))).toBe(stableStringify(loadSnapshot(full)));
  });

  it('loads the frozen four-league finals-regression snapshot with a degraded EAL row', () => {
    const file = path.join(VARIANTS_DIR, 'finals-regression', 'previous-snapshot.json');
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Snapshot;
    expect(raw.season.leagues.map((l) => l.id)).toEqual(['scval', 'bval', 'pcal', 'mcal']);
    expect(lacksConfiguredLeagues(raw)).toBe(true);
    const loaded = loadSnapshot(raw);
    expect(loaded.teams).toHaveLength(102);
    expect(loaded.season.sections.map((s) => s.id)).toEqual(['ccs', 'ncs', 'ns', 'ss', 'sds']);
    expect(loaded.leagueHealth.map((h) => h.leagueId)).toEqual(LEAGUES.map((l) => l.id));
    // The file counts a De Anza game of Sep 9 as missing though it is now set for Oct 8, after the file was written: the
    // load counts it by the day it is set for.
    const health = structuredClone(raw.leagueHealth);
    const deAnza = health[0].divisions.find((d) => d.divisionId === 'de-anza')!.official!;
    expect(deAnza.missingPast).toBe(7);
    deAnza.missingPast = 6;
    expect(stableStringify(loaded.leagueHealth.slice(0, 4))).toBe(stableStringify(health));
    expect(loaded.leagueHealth[4]).toEqual({
      leagueId: 'eal',
      state: 'degraded',
      lastFreshAt: null,
      reasons: ['No EAL data in this snapshot yet: it was written before EAL was added.'],
      divisions: [{
        divisionId: 'eal', meta: 'skipped', reportedTable: 'skipped', reportedRows: null,
        classification: 'contest-type', official: null, countedFinals: 0, previousCountedFinals: null, backfilled: 0,
      }],
      teamFeeds: { total: 6, ok: 0, carried: 0, failed: 0 },
    });
    for (const r of loaded.standings.filter((x) => x.division === 'eal')) {
      expect([r.computed.gp, r.reported, r.hasReportedResults], r.slug).toEqual([0, null, false]);
    }
  });
});

// ---------------------------------------------------------------- the Southern California leagues (DESIGN §24.7)

const SOCAL_LEAGUES = leaguesInRegion('socal').map((l) => l.id);
const SOCAL_DIVISIONS = new Set(leaguesInRegion('socal').flatMap((l) => l.divisions.map((d) => d.id)));
const SOCAL_SLUGS = new Set(TEAMS.filter((t) => SOCAL_LEAGUES.includes(t.league)).map((t) => t.slug));

/** A snapshot as the five-league NorCal site wrote it: no SoCal section, league, team, row or slug. */
function withoutSoCal(full: Snapshot): Snapshot {
  const s = structuredClone(full);
  const unslug = (g: Game): Game => ({
    ...g,
    home: g.home.slug && SOCAL_SLUGS.has(g.home.slug) ? { ...g.home, slug: null } : g.home,
    away: g.away.slug && SOCAL_SLUGS.has(g.away.slug) ? { ...g.away, slug: null } : g.away,
  });
  const byLeague = { ...s.counts.byLeague };
  for (const id of SOCAL_LEAGUES) delete byLeague[id];
  return {
    ...s,
    season: {
      ...s.season,
      sections: s.season.sections.filter((x) => x.id !== 'ss' && x.id !== 'sds'),
      leagues: s.season.leagues.filter((l) => !SOCAL_LEAGUES.includes(l.id)),
    },
    teams: s.teams.filter((t) => !SOCAL_LEAGUES.includes(t.league)),
    games: s.games.map(unslug),
    standings: s.standings.filter((r) => !SOCAL_DIVISIONS.has(r.division)),
    playoffs: { ...s.playoffs!, games: s.playoffs!.games.map(unslug) },
    leagueHealth: s.leagueHealth.filter((h) => !SOCAL_LEAGUES.includes(h.leagueId)),
    crossCheck: s.crossCheck.filter((r) => !SOCAL_SLUGS.has(r.slug)),
    counts: { ...s.counts, teams: s.teams.length - SOCAL_SLUGS.size, byLeague },
  };
}

describe('the "league added" upgrade for the four Southern California leagues and their two sections', () => {
  const full = structuredClone(frozen);
  const norcal = withoutSoCal(full);

  it('recognises the five-league NorCal file and round-trips it to the nine-league snapshot', () => {
    expect(norcal.season.leagues.map((l) => l.id)).toEqual(['scval', 'bval', 'pcal', 'mcal', 'eal']);
    expect(norcal.season.sections.map((s) => s.id)).toEqual(['ccs', 'ncs', 'ns']);
    expect(norcal.teams).toHaveLength(49);
    expect(lacksConfiguredLeagues(norcal)).toBe(true);
    expect(() => parseSnapshot(norcal)).toThrow(/snapshot failed validation/);
    expect(stableStringify(loadSnapshot(norcal))).toBe(stableStringify(loadSnapshot(full)));
  });

  it('adds the two sections and four leagues in config order, each league degraded with the reason, NorCal untouched', () => {
    const before = JSON.stringify(norcal);
    const upgraded = addConfiguredLeagues(norcal) as Snapshot;
    expect(JSON.stringify(norcal)).toBe(before);
    expect(upgraded.season.sections.map((s) => s.id)).toEqual(['ccs', 'ncs', 'ns', 'ss', 'sds']);
    expect(upgraded.season.leagues.map((l) => l.id)).toEqual(LEAGUES.map((l) => l.id));
    expect(stableStringify(upgraded.season.leagues.slice(0, 5))).toBe(stableStringify(norcal.season.leagues));
    expect(stableStringify(upgraded.standings.slice(0, 49))).toBe(stableStringify(norcal.standings));
    expect(stableStringify(upgraded.leagueHealth.slice(0, 5))).toBe(stableStringify(norcal.leagueHealth));
    expect(upgraded.leagueHealth.slice(5).map((h) => [h.leagueId, h.state, h.reasons, h.divisions.map((d) => [d.divisionId, d.classification])])).toEqual([
      ['sunset', 'degraded', ['No Sunset data in this snapshot yet: it was written before Sunset was added.'], [['sunset', 'membership']]],
      ['city', 'degraded', ['No City data in this snapshot yet: it was written before City was added.'],
        [['city-western', 'membership'], ['city-eastern', 'membership']]],
      ['north-county', 'degraded', ['No North data in this snapshot yet: it was written before North was added.'],
        [['avocado', 'membership'], ['palomar', 'membership'], ['valley', 'membership']]],
      ['metro', 'degraded', ['No Metro data in this snapshot yet: it was written before Metro was added.'],
        [['metro-mesa', 'membership'], ['metro-south-bay', 'membership']]],
      ['independents', 'degraded', ['No data for the LA independents in this snapshot yet: it was written before they were added.'],
        [['independents', 'membership']]],
    ]);
    // The new rows carry no results; the Sunset's single rung still gives each a status.
    const added = upgraded.standings.slice(49);
    expect(added).toHaveLength(53);
    for (const r of added) expect([r.computed.gp, r.reported, r.hasReportedResults], r.slug).toEqual([0, null, false]);
    expect(new Set(added.filter((r) => r.division === 'sunset').map((r) => r.playoffStatus))).toEqual(new Set(['no-postseason']));
    // A Valley division row carries the null MaxPreps id config gives it.
    const valley = upgraded.season.leagues.find((l) => l.id === 'north-county')!.divisions.find((d) => d.id === 'valley')!;
    expect(valley.maxprepsLeagueId).toBeNull();
  });

  it('re-resolves the San Diego sides of NorCal games; those games stay in no table', () => {
    const upgraded = addConfiguredLeagues(norcal) as Snapshot;
    const crossRegion = upgraded.games.filter((g) => [g.home.slug, g.away.slug].some((x) => x !== null && SOCAL_SLUGS.has(x)));
    expect(crossRegion.length).toBeGreaterThan(0);
    for (const g of crossRegion) {
      expect([g.leagueDivision, g.countsFor], g.contestId).toEqual([null, null]);
      expect(g.home.slug !== null && g.away.slug !== null, g.contestId).toBe(true);
    }
  });

  it('loads the finished 2026 season\'s snapshot, which was written with all nine leagues', () => {
    const final = final2026SnapshotRaw() as Snapshot;
    expect(lacksConfiguredLeagues(final)).toBe(false);
    const loaded = loadSnapshot(final);
    expect(loaded.teams).toHaveLength(102);
    expect(loaded.season.leagues.map((l) => l.id)).toEqual(LEAGUES.map((l) => l.id));
  });
});
