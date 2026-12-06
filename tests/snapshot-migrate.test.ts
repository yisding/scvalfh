/**
 * v1 → v2 in memory (SPEC §4.3): the committed SCVAL-only snapshot keeps loading. And the "league
 * added" upgrade (v2 → v2): a file written before the EAL existed keeps loading too, and so does a
 * NorCal file written before the Sunset and the three San Diego leagues (and their two sections).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { sideOutcome } from '../lib/format';
import { ccsBracketGames } from '../lib/postseason/ccs-bracket';
import { isUnsettledLevelFinal, settleLevelFinal } from '../lib/postseason/level-final';
import { requireCcs } from '../lib/league-config/sections';
import { LEAGUES, leaguesInRegion } from '../lib/leagues';
import { buildSeason } from '../lib/snapshot/season-build';
import {
  addConfiguredLeagues,
  countsOf,
  hasLegacyChampionshipFlag,
  isSnapshotV1,
  lacksConfiguredLeagues,
  migrateV1ToV2,
  needsPlayoffGames,
  needsReclassification,
  needsRecordedResults,
  rebuildPlayoffGames,
  reclassify,
  renameChampionshipFlag,
} from '../lib/snapshot/snapshot-migrate';
import { loadSnapshot, parseSnapshot } from '../lib/snapshot/snapshot-load';
import { stableStringify } from '../lib/stable-json';
import { buildCrossCheck } from '../lib/standings/cross-check';
import { computeStandings, divisionGames } from '../lib/standings/engine';
import { TEAMS, teamsInLeague } from '../lib/teams';
import type { Game, ReportedRecord, Snapshot, TeamId } from '../lib/types';
import { game } from './game-builder';
import { VARIANTS_DIR } from './helpers';

const GOLDEN = path.join(import.meta.dirname, 'golden');
const readV1 = (): Record<string, unknown> =>
  JSON.parse(readFileSync(path.join(GOLDEN, 'snapshot-2026-10-02.v1.json'), 'utf8')) as Record<string, unknown>;
const golden = JSON.parse(readFileSync(path.join(GOLDEN, 'scval-committed.json'), 'utf8')) as {
  standings: unknown[];
};

const v1 = readV1();
const v1Games = v1.games as Array<Game & { official?: { scheduledDate: string } }>;
const migrated: Snapshot = parseSnapshot(migrateV1ToV2(readV1()));
const SCVAL = ['de-anza', 'el-camino'];

describe('isSnapshotV1', () => {
  it('recognises v1 and nothing else', () => {
    expect(isSnapshotV1(readV1())).toBe(true);
    expect(isSnapshotV1(migrated)).toBe(false);
    expect(isSnapshotV1(null)).toBe(false);
    expect(isSnapshotV1({ season: { leagues: [] } })).toBe(false);
    expect(() => migrateV1ToV2(migrated)).toThrow(/not a v1 snapshot/);
  });

  it('does not mutate its input', () => {
    const raw = readV1();
    const before = JSON.stringify(raw);
    migrateV1ToV2(raw);
    expect(JSON.stringify(raw)).toBe(before);
  });
});

describe('migrateV1ToV2 on the committed v1 golden', () => {
  it('parses as v2 with the 102-team registry, in registry order', () => {
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.teams.map((t) => t.id)).toEqual(TEAMS.map((t) => t.id));
    expect(migrated.teams).toHaveLength(102);
    expect(migrated.standings).toHaveLength(102);
    expect(migrated.fetchedAt).toBe(v1.fetchedAt);
  });

  it('keeps the SCVAL standings rows byte-identical', () => {
    expect(stableStringify(migrated.standings.filter((s) => SCVAL.includes(s.division)))).toBe(
      stableStringify(golden.standings),
    );
  });

  it('gives every new team a "no results reported" row, listed last', () => {
    for (const s of migrated.standings.filter((r) => !SCVAL.includes(r.division))) {
      expect(s.hasReportedResults, s.slug).toBe(false);
      expect(s.computed.gp, s.slug).toBe(0);
      expect(s.reported).toBeNull();
      // NorCal rows say 'results reported'; a 'site'-ordered SoCal row says 'games counted' (lib/standings/engine.ts
      // tiebreakNote: SoCal copy avoids the word 'results').
      expect(s.tiebreak.note, s.slug).toMatch(
        /^No (division|league) (results reported|games counted) for /,
      );
    }
    const leigh = migrated.standings.find((s) => s.slug === 'leigh')!;
    expect(leigh.tiebreak.note).toMatch(/^No division results reported for Leigh, so it is listed last; Mt\. Hamilton order/);
    const carmel = migrated.standings.find((s) => s.slug === 'carmel')!;
    expect(carmel.tiebreak.note).toMatch(/^No league results reported for Carmel, so it is listed last; PCAL order/);
  });

  it('re-resolves sides: Leigh now carries slug leigh', () => {
    const before = v1Games.filter((g) => g.home.name === 'Leigh' || g.away.name === 'Leigh');
    expect(before.length).toBeGreaterThan(0);
    for (const g of before) {
      expect([g.home.slug, g.away.slug]).not.toContain('leigh');
      const after = migrated.games.find((m) => m.contestId === g.contestId)!;
      const side = after.home.name === 'Leigh' ? after.home : after.away;
      expect(side.slug).toBe('leigh');
      expect(after.leagueDivision).toBeNull(); // an SCVAL opponent: never same-division
    }
    // A San Diego opponent is a registry side now too, in no table with its SCVAL opponent.
    const scripps = migrated.games.filter((g) => g.home.name === 'Scripps Ranch' || g.away.name === 'Scripps Ranch');
    expect(scripps.length).toBeGreaterThan(0);
    for (const g of scripps) {
      expect([g.home.slug, g.away.slug]).toContain('scripps-ranch');
      expect([g.leagueDivision, g.countsFor]).toEqual([null, null]);
    }
  });

  it('adds placeholders, then classifies exactly as the pipeline does', () => {
    for (const g of migrated.games) {
      expect(g.contestTypes).toEqual({ home: null, away: null });
      expect(g.postseason).toBeNull();
      expect(g.countsFor).toBe(g.isLeague ? g.leagueDivision : null);
    }
  });

  it('upgrades the official stamps', () => {
    const stamped = migrated.games.filter((g) => g.official);
    expect(stamped).toHaveLength(v1Games.filter((g) => g.official).length);
    for (const g of stamped) {
      const o = g.official!;
      expect(o.division).toBe(g.leagueDivision);
      expect(o.source).toBe('scval-pdf');
      expect(o.fixtureId).toBe(`${o.division}:${o.scheduledDate}:${g.away.slug}@${g.home.slug}`);
      expect(o.pass).toBe(o.scheduledDate === g.dateKey ? 'same-date' : 'rescheduled');
    }
    expect(stamped.filter((g) => g.official!.pass === 'rescheduled')).toHaveLength(4);
  });

  it('upgrades the unmatched fixtures', () => {
    expect(migrated.officialFixtures).toEqual([
      {
        id: 'de-anza:2026-09-09:homestead@cupertino', league: 'scval', division: 'de-anza',
        dateKey: '2026-09-09', time: null, awayName: 'HOMESTEAD', homeName: 'CUPERTINO',
        awaySlug: 'homestead', homeSlug: 'cupertino', source: 'scval-pdf',
      },
      {
        id: 'de-anza:2026-10-05:cupertino@homestead', league: 'scval', division: 'de-anza',
        dateKey: '2026-10-05', time: null, awayName: 'CUPERTINO', homeName: 'HOMESTEAD',
        awaySlug: 'cupertino', homeSlug: 'homestead', source: 'scval-pdf',
      },
    ]);
  });

  it('builds the season from config with per-league windows', () => {
    expect(migrated.season.sections.map((s) => s.id)).toEqual(['ccs', 'ncs', 'ns', 'ss', 'sds']);
    expect(migrated.season.leagues.map((l) => [l.id, l.postseasonKind])).toEqual([
      ['scval', 'ccs-ladder'], ['bval', 'ccs-ladder'], ['pcal', 'ccs-ladder'], ['mcal', 'league-tournament'],
      ['eal', 'unbracketed-tournament'], ['sunset', 'no-postseason'], ['city', 'section-playoffs'],
      ['north-county', 'section-playoffs'], ['metro', 'section-playoffs'], ['independents', 'no-postseason'],
    ]);
    const scval = migrated.season.leagues[0].window;
    expect(scval.lastGame).toBe('2026-10-28T18:00:00');
    expect(migrated.season.window.firstGame).toBe('2026-08-24T16:00:00');
  });

  it('rebuilds the CCS block from config', () => {
    expect(migrated.playoffs!.keyDates.endOfLeagueSeason).toBe('2026-10-31');
    expect('crossover' in migrated.playoffs!.keyDates).toBe(false);
    expect(migrated.playoffs!.format.ccsDivisions).toEqual([
      { name: 'Division 1', seeds: [1, 8] },
      { name: 'Division 2', seeds: [9, 16] },
    ]);
    expect(migrated.playoffs!.format.autoQualifiers).toEqual({ scval: 7, bval: 4, pcal: 2, atLarge: 3, total: 16 });
    expect(migrated.playoffs!.bracketPublished).toBe(false);
  });

  it('gives SCVAL a fresh health row with real counted finals; the others degraded with the reason', () => {
    expect(migrated.leagueHealth.map((h) => h.leagueId)).toEqual(LEAGUES.map((l) => l.id));
    const [scval, ...others] = migrated.leagueHealth;
    expect(scval.state).toBe('fresh');
    expect(scval.lastFreshAt).toBe(migrated.fetchedAt);
    expect(scval.teamFeeds).toEqual({ total: 15, ok: 15, carried: 0, failed: 0 });
    for (const d of scval.divisions) {
      expect(d.countedFinals).toBe(divisionGames(migrated.games, d.divisionId).length);
      expect(d.countedFinals).toBeGreaterThan(0);
      expect(d.classification).toBe('contest-type');
      expect(d.reportedRows).toBe(d.divisionId === 'de-anza' ? 7 : 8);
    }
    for (const h of others) {
      const short = LEAGUES.find((l) => l.id === h.leagueId)!.shortName;
      expect(h.state).toBe('degraded');
      expect(h.lastFreshAt).toBeNull();
      expect(h.reasons).toEqual([
        h.leagueId === 'independents'
          ? 'No data for the LA independents in this snapshot yet: it was written before they were added.'
          : `No ${short} data in this snapshot yet: it was written before ${short} was added.`,
      ]);
      for (const d of h.divisions) {
        expect(d.countedFinals).toBe(0);
        expect(d.previousCountedFinals).toBeNull();
      }
    }
  });

  it('starts the new lists empty and recomputes the counts', () => {
    expect(migrated.dropped).toEqual([]);
    expect(migrated.supersededGames).toEqual({});
    expect(migrated.sbliveCrossCheck?.backfilled).toEqual([]);
    expect(migrated.counts.teams).toBe(102);
    expect(migrated.counts.games).toBe(migrated.games.length);
    expect(migrated.counts.leagueGames).toBe(migrated.games.filter((g) => g.countsFor !== null).length);
    expect(Object.keys(migrated.counts.byLeague)).toEqual(LEAGUES.map((l) => l.id));
    expect(migrated.counts.byLeague.scval.games).toBe(migrated.games.length);
    expect(migrated.counts.byLeague.bval.leagueGames).toBe(0);
  });
});

// ---------------------------------------------------------------- the "league added" upgrade (D15)

const EAL_SLUGS = new Set(teamsInLeague('eal').map((t) => t.slug));

/** The migrated golden as a four-league v2 file would have it: every EAL entry stripped. */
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
  const full = migrateV1ToV2(readV1()) as Snapshot;
  const stripped = withoutEal(full);

  it('recognises a v2 file whose leagues are a proper, in-order subsequence of the config', () => {
    expect(stripped.season.leagues.map((l) => l.id)).toEqual(['scval', 'bval', 'pcal', 'mcal', 'sunset', 'city', 'north-county', 'metro', 'independents']);
    // The golden has two Bella Vista games: the stripped file holds them as name-only opponents.
    expect(stripped.games.filter((g) => g.home.name === 'Bella Vista' || g.away.name === 'Bella Vista')).toHaveLength(2);
    expect(lacksConfiguredLeagues(stripped)).toBe(true);
    expect(lacksConfiguredLeagues(full)).toBe(false);
    expect(lacksConfiguredLeagues(readV1())).toBe(false);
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
  const full = migrateV1ToV2(readV1()) as Snapshot;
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

  it('loads the committed data/field-hockey/snapshot.json, whichever side of the amendment it was written on', () => {
    const committed = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'data', 'field-hockey', 'snapshot.json'), 'utf8')) as Snapshot;
    const predates = lacksConfiguredLeagues(committed);
    const loaded = loadSnapshot(committed);
    expect(loaded.teams).toHaveLength(102);
    expect(loaded.season.leagues.map((l) => l.id)).toEqual(LEAGUES.map((l) => l.id));
    if (!predates) return;
    // Written by the five-league site: NorCal stays byte-identical, and every game keeps its classification.
    const n = committed.season.leagues.length;
    expect(stableStringify(loaded.leagueHealth.slice(0, n))).toBe(stableStringify(committed.leagueHealth));
    expect(stableStringify(loaded.standings.slice(0, committed.standings.length))).toBe(stableStringify(committed.standings));
    expect(loaded.games.map((g) => [g.contestId, g.countsFor, g.postseason])).toEqual(
      committed.games.map((g) => [g.contestId, g.countsFor, g.postseason]),
    );
    // Its NorCal–San Diego games gain their San Diego slugs.
    const gained = loaded.games.filter((g, i) => (g.home.slug ?? null) !== (committed.games[i].home.slug ?? null)
      || (g.away.slug ?? null) !== (committed.games[i].away.slug ?? null));
    expect(gained.length).toBeGreaterThan(0);
    for (const g of gained) expect([g.home.slug, g.away.slug].some((x) => x !== null && SOCAL_SLUGS.has(x)), g.contestId).toBe(true);
  });
});

// ---------------------------------------------------------------- "rules changed" (DESIGN §24.11)

const COMMITTED = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'data', 'field-hockey', 'snapshot.json'), 'utf8')) as Snapshot;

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
    expect(needsReclassification(readV1())).toBe(false);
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
    expect(needsPlayoffGames(readV1())).toBe(false);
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
      // A game an official source has and no feed lists (the fixture ledger’s listings, lib/fixtures/) is not in the stored file.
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

describe('the "championship flag renamed" upgrade (a v2 file written before 2026-12-06)', () => {
  /** `migrated` as every build wrote it until then: each section's flag under field hockey's name, in its own place. */
  function legacy(full: Snapshot): Record<string, unknown> {
    const sections = full.season.sections.map((s) =>
      Object.fromEntries(Object.entries(s).map(([k, v]) => [k === 'holdsChampionship' ? 'holdsFieldHockeyChampionship' : k, v])),
    );
    return { ...structuredClone(full), season: { ...structuredClone(full.season), sections } };
  }

  it('is not asked of a current file, a v1 file or anything that is not a snapshot', () => {
    expect(hasLegacyChampionshipFlag(migrated)).toBe(false);
    expect(hasLegacyChampionshipFlag(readV1())).toBe(false);
    expect(hasLegacyChampionshipFlag(null)).toBe(false);
    expect(hasLegacyChampionshipFlag({ schemaVersion: 2 })).toBe(false);
    expect(() => renameChampionshipFlag(migrated)).toThrow(/no section under the old championship flag/);
  });

  it('the schema refuses the old name, so the file loads only through the upgrade', () => {
    const old = legacy(migrated);
    expect(hasLegacyChampionshipFlag(old)).toBe(true);
    expect(() => parseSnapshot(old)).toThrow(/snapshot failed validation/);
    expect(() => loadSnapshot(old)).not.toThrow();
  });

  it('renames the key where it stands and moves nothing else: the upgraded file is the current one, byte for byte', () => {
    const old = legacy(migrated);
    const before = JSON.stringify(old);
    const renamed = renameChampionshipFlag(old);
    expect(JSON.stringify(renamed)).toBe(JSON.stringify(migrated));
    // Pure: the input is not edited.
    expect(JSON.stringify(old)).toBe(before);
    expect(loadSnapshot(old)).toEqual(loadSnapshot(structuredClone(migrated)));
  });

  it('keeps the values each section had', () => {
    const loaded = loadSnapshot(legacy(migrated));
    expect(loaded.season.sections.map((s) => [s.id, s.holdsChampionship])).toEqual(migrated.season.sections.map((s) => [s.id, s.holdsChampionship]));
    expect(loaded.season.sections.some((s) => 'holdsFieldHockeyChampionship' in s)).toBe(false);
  });

  it('a section holding both names keeps the new one', () => {
    const both = legacy(migrated);
    const sections = (both.season as { sections: Array<Record<string, unknown>> }).sections;
    sections[0] = { ...sections[0], holdsChampionship: !sections[0].holdsFieldHockeyChampionship };
    const renamed = renameChampionshipFlag(both) as { season: { sections: Array<Record<string, unknown>> } };
    expect(renamed.season.sections[0].holdsChampionship).toBe(sections[0].holdsChampionship);
    expect('holdsFieldHockeyChampionship' in renamed.season.sections[0]).toBe(false);
  });

  it('every committed snapshot, whichever name it was written under, loads', () => {
    for (const sport of ['field-hockey', 'soccer', 'basketball', 'volleyball', 'val-soccer']) {
      const raw = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'data', sport, 'snapshot.json'), 'utf8')) as unknown;
      const renamed = hasLegacyChampionshipFlag(raw) ? renameChampionshipFlag(raw) : raw;
      const sections = (renamed as { season: { sections: Array<Record<string, unknown>> } }).season.sections;
      expect(sections.length, sport).toBeGreaterThan(0);
      for (const s of sections) {
        expect(typeof s.holdsChampionship, `${sport} ${String(s.id)}`).toBe('boolean');
        expect('holdsFieldHockeyChampionship' in s, `${sport} ${String(s.id)}`).toBe(false);
      }
    }
  });
});
