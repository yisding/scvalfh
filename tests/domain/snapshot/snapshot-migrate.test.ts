/**
 * The upgrades a stored v2 file gets in memory when it is loaded (src/domain/snapshot/snapshot-migrate.ts), each tried
 * on a file put back to how one from before the change looked. The "league added" upgrade: a file written before
 * the EAL existed keeps loading, and so does a NorCal file written before the Sunset and the three San Diego
 * leagues (and their two sections). Then "rules changed", "bracket games", "recorded results" and "championship
 * flag renamed", each under its own heading.
 *
 * Two files are cut up for it, both frozen and both as loadSnapshot reads them today: the 2026-10-02 snapshot
 * (tests/support/helpers.ts GOLDEN_SNAPSHOT) and the finished 2026 season's (FINAL_2026_SNAPSHOT, `COMMITTED` below).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { byDateThenId } from '../../../src/domain/games/game-order';
import { sideOutcome } from '../../../src/domain/games/score';
import { ccsBracketGames } from '../../../src/domain/postseason/ccs-bracket-games';
import { isUnsettledLevelFinal, settleLevelFinal } from '../../../src/domain/postseason/tied-final';
import { requireCcs } from '../../../src/catalog/leagues/config/sections';
import { LEAGUES, leagueOfDivision, leaguesInRegion } from '../../../src/catalog/leagues/leagues';
import { buildSeason } from '../../../src/domain/snapshot/season-build';
import {
  addConfiguredLeagues,
  countsOf,
  hasLegacyChampionshipFlag,
  lacksConfiguredLeagues,
  needsPlayoffGames,
  needsReclassification,
  needsRecordedResults,
  rebuildPlayoffGames,
  reclassify,
  renameChampionshipFlag,
} from '../../../src/domain/snapshot/snapshot-migrate';
import { loadSnapshot, parseSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import { stableStringify } from '../../../src/core/stable-json';
import { buildCrossCheck } from '../../../src/domain/standings/cross-check';
import { computeStandings, divisionGames } from '../../../src/domain/standings/engine';
import { TEAMS, teamsInLeague } from '../../../src/catalog/teams/teams';
import type { Game } from '../../../src/model/game';
import type { ReportedRecord } from '../../../src/model/standings';
import type { Snapshot } from '../../../src/model/snapshot';
import type { TeamId } from '../../../src/model/ids';
import { game } from '../../support/game-builder';
import { VARIANTS_DIR, final2026SnapshotRaw, readGoldenSnapshot } from '../../support/helpers';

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

describe('the frozen 2026-10-02 snapshot (the file the stale files below are cut from)', () => {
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
    expect(stableStringify(loaded.leagueHealth.slice(0, 4))).toBe(stableStringify(raw.leagueHealth));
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

// ---------------------------------------------------------------- the Southern California leagues (DESIGN-socal §2.1.10)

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

// ---------------------------------------------------------------- "rules changed" (DESIGN §24.11)

/**
 * The finished 2026 season as its last refresh wrote it (tests/support/helpers.ts FINAL_2026_SNAPSHOT): a frozen copy, so no
 * refresh of data/field-hockey/snapshot.json can change what these tests read.
 */
const COMMITTED = final2026SnapshotRaw() as Snapshot;

function reportedOf(s: Snapshot): Map<TeamId, ReportedRecord> {
  return new Map(s.standings.flatMap((r) => (r.reported ? [[r.teamId, r.reported] as const] : [])));
}

/** `full` with `games` and the rows of `divisions` recomputed from them: a file the pipeline would have written over those games. */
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

describe('the "bracket games" upgrade (playoffs.games derived from the tags, 2026-10-29)', () => {
  /**
   * The committed file with every CCS game it carries taken out, so `playoffs.games` derives to nothing: the daily
   * refresh runs this suite against the snapshot it has just fetched, and from CCS seeding (Mon Nov 2) on that file
   * lists the real bracket games, which must not move the counts these cases read.
   */
  const UNBRACKETED: Snapshot = (() => {
    const games = COMMITTED.games.filter((g) => g.postseason?.kind !== 'ccs');
    // A superseded id that now points at a CCS game would point at nothing: keep only the mappings still in `games`.
    const kept = new Set(games.map((g) => g.contestId));
    const supersededGames = Object.fromEntries(Object.entries(COMMITTED.supersededGames).filter(([, to]) => kept.has(to)));
    return {
      ...COMMITTED,
      games,
      supersededGames,
      season: buildSeason(games),
      playoffs: { ...COMMITTED.playoffs!, games: [] },
      counts: countsOf(games, COMMITTED.standings),
    };
  })();

  /** That file with one Saint Francis (SCVAL) v Leigh (BVAL) quarterfinal added to `games` and nothing in `playoffs.games`. */
  function withQuarterfinal(): { stale: Snapshot; extra: Game } {
    const extra = game({ home: 'leigh', away: 'saint-francis', date: '2026-11-07', league: false, contestTypes: { home: 1, away: 1 } });
    expect(extra.postseason).toEqual({ kind: 'ccs', leagueId: null, via: 'ccs-window' });
    const games = [...UNBRACKETED.games, extra];
    const stale: Snapshot = {
      ...UNBRACKETED,
      games,
      season: buildSeason(games),
      counts: countsOf(games, UNBRACKETED.standings),
    };
    return { stale, extra };
  }

  it('recognises a file whose playoffs.games is not the derivation, and nothing else', () => {
    const { stale } = withQuarterfinal();
    expect(needsPlayoffGames(stale)).toBe(true);
    expect(needsPlayoffGames(COMMITTED)).toBe(false);
    expect(needsPlayoffGames(unversioned(stale))).toBe(false);
    expect(needsPlayoffGames(null)).toBe(false);
    expect(needsPlayoffGames({ ...COMMITTED, playoffs: 'nope' })).toBe(false);
    expect(() => rebuildPlayoffGames(COMMITTED)).toThrow(/need rebuilding/);
  });

  it('rebuilds playoffs.games on load with the SAME game object, and moves nothing else', () => {
    const { stale, extra } = withQuarterfinal();
    const before = JSON.stringify(stale);
    const rebuilt = rebuildPlayoffGames(stale) as Snapshot;
    expect(JSON.stringify(stale)).toBe(before);
    expect(rebuilt.playoffs!.games).toHaveLength(1);
    expect(rebuilt.playoffs!.games[0]).toBe(rebuilt.games[rebuilt.games.length - 1]);
    expect(rebuilt.playoffs!.games[0].contestId).toBe(extra.contestId);
    expect(stableStringify({ ...rebuilt, playoffs: { ...rebuilt.playoffs!, games: [] } })).toBe(stableStringify(stale));
    const loaded = loadSnapshot(stale);
    expect(loaded.playoffs!.games.map((g) => g.contestId)).toEqual([extra.contestId]);
    expect(ccsBracketGames(loaded.games, requireCcs().keyDates).map((g) => g.contestId)).toEqual([extra.contestId]);
  });

  it('leaves a file with no bracket game alone, and the committed file too: loadSnapshot is a round trip', () => {
    expect(UNBRACKETED.playoffs!.games).toEqual([]);
    expect(needsPlayoffGames(UNBRACKETED)).toBe(false);
    // Loading records each final's result once and is a fixed point after that; no bracket game appears.
    const unbracketed = loadSnapshot(UNBRACKETED);
    expect(unbracketed.playoffs!.games).toEqual([]);
    expect(stableStringify(loadSnapshot(unbracketed))).toBe(stableStringify(unbracketed));
    // The committed file's playoffs.games is already the derivation, whatever bracket games it lists. Loading
    // it is a fixed point, and every final comes out with its recorded result (the "recorded results" upgrade).
    const loaded = loadSnapshot(COMMITTED);
    expect(stableStringify(loadSnapshot(loaded))).toBe(stableStringify(loaded));
    expect(needsRecordedResults(loaded)).toBe(false);
    for (const g of loaded.games) expect(g.result !== undefined, g.contestId).toBe(g.status === 'final');
    // No game's score moves on load except one a cited correction names, one whose si.com fill was undone, or one
    // whose sides a cited host correction swapped (the same two scores, mirrored).
    const byId = new Map(COMMITTED.games.map((g) => [g.contestId, g]));
    for (const g of loaded.games) {
      const was = byId.get(g.contestId);
      // A game an official source has and no feed lists (the fixture ledger’s listings, src/domain/corrections/) is not in the stored file.
      if (!was) {
        expect(g.contestId, g.contestId).toMatch(/^official:/);
        continue;
      }
      if (was.home.score === g.home.score && was.away.score === g.away.score) continue;
      if (g.provenance.hostCorrection && was.home.score === g.away.score && was.away.score === g.home.score) continue;
      expect(g.provenance.resultCorrection !== undefined || was.provenance.backfill !== undefined, g.contestId).toBe(true);
    }
  });
});

describe('the "recorded results" upgrade: a level postseason final marked W and L is the marked side’s win (2026-11-13)', () => {
  // Saint Francis 1, Archbishop Mitty 1, the CCS Division 1 semifinal of Nov 11, 2026 (contest 7d6e0426), as the
  // snapshot of 2026-11-13 held it: a regulation tie with a result conflict, MaxPreps marking Saint Francis W.
  const template = COMMITTED.games.find((g) => g.postseason?.kind === 'ccs' && g.status === 'final' && g.home.slug !== null && g.away.slug !== null)!;
  const staleGame: Game = {
    ...template,
    home: { ...template.home, score: 1, result: 'W' },
    away: { ...template.away, score: 1, result: 'L' },
    decider: 'REG',
    otPeriods: 0,
    isOt: false,
    provenance: {
      ...template.provenance,
      resultConflict: `MaxPreps marks ${template.home.name} W and ${template.away.name} L on a 1-1 score.`,
    },
  };
  const base = loadSnapshot(COMMITTED);
  const STALE = {
    ...base,
    games: base.games.map((g) => (g.contestId === staleGame.contestId ? staleGame : g)),
    playoffs: { ...base.playoffs!, games: base.playoffs!.games.map((g) => (g.contestId === staleGame.contestId ? staleGame : g)) },
  };

  it('settles the game, in games and in playoffs.games, and drops the flag contradiction', () => {
    expect(needsRecordedResults(STALE)).toBe(true);
    const loaded = loadSnapshot(STALE);
    const game = loaded.games.find((g) => g.contestId === staleGame.contestId)!;
    expect(game.decider).toBe('SO');
    expect(game.provenance.resultConflict).toBeUndefined();
    expect(game.result).toMatchObject({ winner: 'home', ending: 'unstated', certainty: 'reported' });
    expect([game.home.score, game.away.score]).toEqual([1, 1]);
    expect(sideOutcome(game, 'home')).toBe('W');
    expect(sideOutcome(game, 'away')).toBe('L');
    expect(loaded.playoffs!.games.find((g) => g.contestId === staleGame.contestId)?.decider).toBe('SO');
    expect(needsRecordedResults(loaded)).toBe(false);
  });

  it('recomputes the two teams’ overall records and leaves every other division’s rows byte-identical', () => {
    const loaded = loadSnapshot(STALE);
    const row = (s: typeof loaded, slug: string | null) => s.standings.find((r) => r.slug === slug)!;
    const homeRow = row(loaded, staleGame.home.slug);
    const awayRow = row(loaded, staleGame.away.slug);
    // The settled game is a win and a loss, never a tie, in the rows the engine rebuilt.
    const counted = (slug: string | null) =>
      loaded.games.filter((g) => g.status === 'final' && (g.home.slug === slug || g.away.slug === slug)).length;
    expect(homeRow.overall.w + homeRow.overall.l + homeRow.overall.t).toBe(counted(staleGame.home.slug));
    expect(homeRow.overall.last5.at(-1)).toBe('W');
    expect(awayRow.overall.last5.at(-1)).toBe('L');
    const touched = new Set([homeRow.division, awayRow.division]);
    expect(stableStringify(loaded.standings.filter((r) => !touched.has(r.division)))).toBe(
      stableStringify(STALE.standings.filter((r) => !touched.has(r.division))),
    );
  });

  it('leaves a level regular-season final marked W and L, and a level postseason final with no winner marked, as ties', () => {
    const regular: Game = { ...staleGame, postseason: null, contestTypes: { home: 1, away: 1 } };
    const unmarked: Game = { ...staleGame, home: { ...staleGame.home, result: 'T' }, away: { ...staleGame.away, result: 'T' } };
    const forfeit: Game = { ...staleGame, isForfeit: true, forfeitBy: 'away', decider: 'FORFEIT' };
    for (const g of [regular, unmarked, forfeit]) expect(isUnsettledLevelFinal(g), g.contestId).toBe(false);
    expect(settleLevelFinal(regular)).toBe(regular);
    expect(sideOutcome(regular, 'home')).toBe('T');
  });
});

describe('the "recorded results" upgrade: a day and a league fixture the ledger states after the file was written (2026-12-22)', () => {
  // Santa Catalina's 2026 season in the frozen file: Salinas' visit dated Oct 29 with no score (played Oct 22), and
  // the league's Oct 6 game at Greenfield among the fixtures no source lists.
  const REMATCH = 'ee1b713f-7a4a-4601-90a2-f7e5e608ffd4';
  const raw = final2026SnapshotRaw() as Snapshot;
  const loaded = loadSnapshot(raw);
  const pcal = (s: Snapshot) => s.leagueHealth.flatMap((h) => h.divisions).find((d) => d.divisionId === 'pcal')!;

  it('moves the game to its day, with its result, in the file’s order, at the URL it was published at', () => {
    const before = raw.games.find((g) => g.contestId === REMATCH)!;
    const after = loaded.games.find((g) => g.contestId === REMATCH)!;
    expect([before.dateKey, before.status]).toEqual(['2026-10-29', 'score-pending']);
    expect([after.dateKey, after.isTimeTba, after.status, after.home.score, after.away.score]).toEqual(['2026-10-22', true, 'final', 1, 0]);
    expect(after.provenance.dateCorrection).toMatchObject({ maxprepsDateLocal: before.dateLocal, maxprepsTimeTba: before.isTimeTba });
    expect(after.official).toEqual({ ...before.official, pass: 'rescheduled' });
    expect(after.slug).toBe(before.slug);
    expect(loaded.games).toEqual([...loaded.games].sort(byDateThenId));
    expect(needsRecordedResults(loaded)).toBe(false);
  });

  it('counts the listed game as the league’s fixture: none is unmatched, none is missing', () => {
    expect(raw.officialFixtures!.map((f) => f.id)).toEqual(['pcal:2026-10-06:santa-catalina@greenfield']);
    expect(loaded.officialFixtures).toEqual([]);
    expect([pcal(raw).countedFinals, pcal(raw).official!.matched, pcal(raw).official!.missingPast]).toEqual([40, 41, 2]);
    expect([pcal(loaded).countedFinals, pcal(loaded).official!.matched, pcal(loaded).official!.missingPast]).toEqual([42, 42, 0]);
    const row = (slug: string) => loaded.standings.find((r) => r.division === 'pcal' && r.slug === slug)!.computed;
    expect(row('santa-catalina')).toMatchObject({ w: 3, l: 8, t: 1, pts: 10, place: 5 });
    expect(row('salinas')).toMatchObject({ w: 2, l: 9, t: 1, pts: 7, place: 6 });
  });
});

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
