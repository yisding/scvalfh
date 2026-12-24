/**
 * SPEC §12.2 (end-to-end): the site read API (src/store/season/snapshot.ts) over the all-2026-10-02 corpus snapshot
 * built by the real pipeline — once with si.com (the cron default) and once with --no-sblive. §7.9
 * fixes the expected PCAL tables; the D2 corpus fills (6541425, 6543072 absent-fixture; 6499423
 * score-pending) are asserted here because they need the official step's unmatched fixtures and
 * the si.com step's backfill together. Every other si.com-sourced score would be a new,
 * uninvestigated input: the lists below are exact. This file is the one owner of the corpus run's PCAL and MCAL
 * tables (tests/data/fetch-data.test.ts runs the same corpus through the CLI and holds what is the CLI's).
 *
 * Every assertion message names the module that produces the value, so a failure is routed to its
 * owner. The corpus's manifest names four leagues: the EAL (added later) is frozen "not fetched in this
 * run", with its six teams and an empty table.
 */

import { readFileSync } from 'node:fs';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ALL_DIVISIONS, LEAGUES } from '../../../src/catalog/leagues/leagues';
import { readManifest } from '../../../src/ingest/pipeline/corpus';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { DivisionId, LeagueId } from '../../../src/model/ids';
import type { Snapshot } from '../../../src/model/snapshot';
import type { Standing } from '../../../src/model/standings';
import { corpusDir, corpusSnapshotPath } from '../../support/helpers';
import { importSeason, type Season } from '../../support/season';

type DataModule = Season;

interface Variant {
  name: 'si.com' | '--no-sblive';
  file: string;
  snapshot: Snapshot;
  data: DataModule;
}

const priorEnv = process.env.SCVAL_SNAPSHOT;
const variants: Variant[] = [];

async function load(name: Variant['name'], file: string): Promise<Variant> {
  process.env.SCVAL_SNAPSHOT = file;
  vi.resetModules();
  const data = (await importSeason()) as DataModule;
  const snapshot = loadSnapshot(JSON.parse(readFileSync(file, 'utf8')) as unknown);
  return { name, file, snapshot, data };
}

beforeAll(async () => {
  variants.push(await load('si.com', corpusSnapshotPath('all-2026-10-02')));
  variants.push(await load('--no-sblive', corpusSnapshotPath('all-2026-10-02', { extraArgs: ['--no-sblive'] })));
});

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

const withSblive = () => variants[0];
const withoutSblive = () => variants[1];

/** `slug place[=] pts` per row, in table order (`=` marks a shared place). */
function table(rows: readonly Standing[]): string[] {
  return rows.map((r) => `${r.slug} ${r.computed.place}${r.tiebreak.shared ? '=' : ''} ${r.computed.pts}`);
}

function rowsOf(v: Variant, league: LeagueId, division: DivisionId): Standing[] {
  if (!v.data.getLeagueSummary(league)?.divisions.some((d) => d.id === division)) {
    throw new Error(`src/store/season/leagues.ts getLeagueSummary('${league}'): no ${division} table`);
  }
  return v.data.getStandings(division);
}

const MCAL_TABLE = [
  'tamalpais 1 31',
  'university-sf 2 23',
  'redwood 3 22',
  'marin-catholic 4 20',
  'convent-sacred-heart 5 14',
  'lick-wilmerding 6 9',
  'marin-academy 7 6',
  'berkeley 8 5',
  'archie-williams 9 5',
];

const MCAL_SEEDS = ['tamalpais', 'university-sf', 'redwood', 'marin-catholic', 'convent-sacred-heart', 'lick-wilmerding'];

describe('both runs: the corpus leagues through src/store/season/', () => {
  it('serve every registry team, every corpus league fresh (the others frozen), and the configured division tables', () => {
    // The corpus was captured for the leagues its manifest names; the registry's size and its other leagues are the
    // config's, read from it here so a school or a league added to the registry changes nothing in this test.
    const inCorpus: readonly string[] = readManifest(corpusDir('all-2026-10-02')).leagues;
    for (const v of variants) {
      expect(v.data.getCounts().teams, `src/ingest/pipeline/steps/assemble-step.ts: teams [${v.name}]`).toBe(
        ALL_DIVISIONS.reduce((n, d) => n + d.expectedTeams, 0),
      );
      expect(
        v.data.getLeagueIds().map((l) => `${l}:${v.data.getLeagueHealth(l).state}`),
        `src/ingest/pipeline/steps/standings-step.ts: LeagueHealth states [${v.name}]`,
      ).toEqual(LEAGUES.map((l) => `${l.id}:${inCorpus.includes(l.id) ? 'fresh' : 'frozen'}`));
      for (const l of LEAGUES) {
        expect(
          v.data.getLeagueSummary(l.id)!.divisions.map((d) => `${d.id}:${d.heading ?? '-'}:${v.data.getStandings(d.id).length}`),
          `src/store/season/standings.ts getStandings [${v.name}] ${l.id}`,
        ).toEqual(l.divisions.map((d) => `${d.id}:${l.divisions.length === 1 ? '-' : d.label}:${d.expectedTeams}`));
      }
    }
  });

  it("the EAL, not in this corpus's run: no counted game, no missing league result", () => {
    for (const v of variants) {
      expect(v.data.getMissingOfficialResults('eal'), `src/domain/standings/missing.ts missingOfficialResults (via src/store/season/leagues.ts) [${v.name}]`).toEqual([]);
      const eal = v.data.getLeagueHealth('eal');
      expect(eal.divisions, `src/ingest/pipeline/steps/standings-step.ts: EAL DivisionHealth [${v.name}]`).toEqual([
        {
          divisionId: 'eal',
          meta: 'skipped',
          reportedTable: 'skipped',
          reportedRows: null,
          classification: 'contest-type',
          official: null,
          countedFinals: 0,
          previousCountedFinals: null,
          backfilled: 0,
          missingLeaguePast: 0,
        },
      ]);
      expect(v.snapshot.counts.byLeague.eal.leagueGames, `src/ingest/pipeline/steps/assemble-step.ts [${v.name}]`).toBe(0);
    }
  });

  it('MCAL table: Tamalpais first; Berkeley above Archie Williams (5 points each, BK won 3-1 on 9/22)', () => {
    for (const v of variants) {
      expect(table(rowsOf(v, 'mcal', 'marin-county')), `src/domain/standings/engine.ts computeStandings: MCAL table [${v.name}]`).toEqual(MCAL_TABLE);
      const bk = rowsOf(v, 'mcal', 'marin-county').find((r) => r.slug === 'berkeley');
      expect(bk?.tiebreak.shared, `src/domain/standings/engine.ts: Berkeley/Archie Williams tie resolved [${v.name}]`).toBe(false);
    }
  });

  it("getStandingContext('marin-county'): uneven games played (9 to 12 of 16), the rest still to play", () => {
    for (const v of variants) {
      const ctx = v.data.getStandingContext('marin-county');
      const bySlug = new Map(rowsOf(v, 'mcal', 'marin-county').map((r) => [r.slug, ctx.get(r.teamId)]));
      expect(
        [...bySlug].map(([slug, c]) => `${slug} ${c?.counted}/${c?.scheduled} left ${c?.remaining} max ${c?.maxPts}`),
        `src/store/season/standings.ts getStandingContext('marin-county') [${v.name}]`,
      ).toEqual([
        'tamalpais 12/16 left 4 max 43',
        'university-sf 9/16 left 7 max 44',
        'redwood 9/16 left 7 max 43',
        'marin-catholic 12/16 left 4 max 32',
        'convent-sacred-heart 12/16 left 4 max 26',
        'lick-wilmerding 10/16 left 6 max 27',
        'marin-academy 10/16 left 6 max 24',
        'berkeley 11/16 left 5 max 20',
        'archie-williams 11/16 left 5 max 20',
      ]);
      expect(v.data.getGamesPlayedSpread('marin-county'), `src/store/season/standings.ts getGamesPlayedSpread [${v.name}]`).toEqual({
        min: 9,
        max: 12,
        scheduled: 16,
      });
      expect([...ctx.values()].every((c) => c.missingPast === 0 && c.backfilled === 0), `src/store/season/snapshot.ts: MCAL missing/backfilled [${v.name}]`).toBe(true);
    }
  });

  it("getMissingOfficialResults('santa-teresa'): the two 10/01 games MaxPreps lists without a score", () => {
    for (const v of variants) {
      const rows = v.data.getMissingOfficialResults('santa-teresa');
      expect(
        rows.map((r) => `${r.kind} ${r.dateKey} ${r.awaySlug}@${r.homeSlug} ${r.game?.contestId ?? '-'}`),
        `src/domain/standings/missing.ts missingOfficialResults (via src/store/season/snapshot.ts) [${v.name}]`,
      ).toEqual([
        'missing 2026-10-01 prospect@del-mar 3c691d2c-7e22-46bf-9438-25db21df4640',
        'missing 2026-10-01 sobrato@live-oak be7bd768-4ae2-42a7-b88c-b8e7930b2290',
      ]);
      const st = v.snapshot.leagueHealth.find((h) => h.leagueId === 'bval')?.divisions.find((d) => d.divisionId === 'santa-teresa');
      expect(st?.official?.missingPast, `src/ingest/pipeline/steps/standings-step.ts: DivisionHealth.official.missingPast [${v.name}]`).toBe(2);
    }
  });

  it("getLeagueTournament('mcal'): seeds Tamalpais, University, Redwood, Marin Catholic, Convent, Lick-Wilmerding", () => {
    for (const v of variants) {
      const t = v.data.getLeagueTournament('mcal');
      expect(t.status, `src/domain/postseason/league-tournament.ts buildLeagueTournament: status [${v.name}]`).toBe('projected');
      expect(
        t.seeds.map((s) => s.seat.map((x) => x.slug).join('|')),
        `src/domain/postseason/league-tournament.ts buildLeagueTournament: seeds [${v.name}]`,
      ).toEqual(MCAL_SEEDS);
      expect(t.playInNeeded, `src/domain/postseason/league-tournament.ts: play-in [${v.name}]`).toBe('no');
    }
  });

  it('no MCAL score comes from si.com', () => {
    for (const v of variants) {
      const mcal = new Set(v.data.getTeams({ league: 'mcal' }).map((t) => t.id));
      const fromSblive = v.snapshot.games.filter(
        (g) => g.provenance.scores === 'sblive' && (mcal.has(g.home.teamId ?? '') || mcal.has(g.away.teamId ?? '')),
      );
      expect(fromSblive.map((g) => g.contestId), `src/ingest/crosscheck/backfill.ts: MCAL fills [${v.name}]`).toEqual([]);
      const health = v.snapshot.leagueHealth.find((h) => h.leagueId === 'mcal');
      expect(health?.divisions.map((d) => d.backfilled), `src/ingest/pipeline/steps/standings-step.ts: MCAL backfilled [${v.name}]`).toEqual([0]);
    }
  });
});

describe('with si.com (the cron default): D2 fills exactly three PCAL games', () => {
  it('PCAL table: STE 18, HOL 15, CAR 12, MON 9, SAL and CAT 4 (their 1-1 of Sep 30, from the ledger), GRE 0', () => {
    const rows = rowsOf(withSblive(), 'pcal', 'pcal');
    expect(table(rows), 'src/domain/standings/engine.ts computeStandings: PCAL table with si.com').toEqual([
      'stevenson 1 18',
      'hollister 2 15',
      'carmel 3 12',
      'monterey 4 9',
      'salinas 5= 4',
      'santa-catalina 5= 4',
      'greenfield 7 0',
    ]);
    expect(rows.find((r) => r.slug === 'salinas')?.tiebreak.resolvedBy, 'src/domain/standings/engine.ts: SAL/CAT tie below 2nd').toBe('no-rule');
  });

  it('publishes exactly three BackfillRows: 6541425 and 6543072 (absent-fixture), 6499423 (score-pending)', () => {
    const rows = withSblive().snapshot.sbliveCrossCheck?.backfilled ?? [];
    expect(
      rows.map((b) => `${b.rule} ${b.dateKey} ${b.label} ${b.contestId} si.com ${b.sbliveUrl.match(/\/games\/(\d+)-/)?.[1]} ${b.sblive.away}-${b.sblive.home}`),
      'src/ingest/crosscheck/backfill.ts: PCAL fills (BackfillRow list)',
    ).toEqual([
      'absent-fixture 2026-09-04 Greenfield at Santa Catalina sblive:6541425 si.com 6541425 0-1',
      'score-pending 2026-09-29 Carmel at Stevenson f06f9d76-c8a1-4358-b7a9-1c97c2d686f0 si.com 6499423 0-9',
      'absent-fixture 2026-09-30 Hollister at Greenfield sblive:6543072 si.com 6543072 3-1',
    ]);
    // Rules 2 and 3 replace no MaxPreps score (rule 4 would record MaxPreps' value here).
    expect(rows.map((b) => b.maxpreps), 'src/ingest/crosscheck/backfill.ts: BackfillRow.maxpreps').toEqual([null, null, null]);
  });

  it('the filled games are counted PCAL finals with si.com provenance; nothing else is si.com-sourced', () => {
    const { snapshot } = withSblive();
    const filled = snapshot.games.filter((g) => g.provenance.scores === 'sblive');
    expect(
      filled.map((g) => `${g.contestId} ${g.status} ${g.away.slug} ${g.away.score} @ ${g.home.slug} ${g.home.score} counts ${g.countsFor} ${g.provenance.backfill?.rule}`),
      'src/ingest/crosscheck/backfill/apply.ts applyBackfillDecision (classified by src/domain/games/classify.ts)',
    ).toEqual([
      'sblive:6541425 final greenfield 0 @ santa-catalina 1 counts pcal absent-fixture',
      'f06f9d76-c8a1-4358-b7a9-1c97c2d686f0 final carmel 0 @ stevenson 9 counts pcal score-pending',
      'sblive:6543072 final hollister 3 @ greenfield 1 counts pcal absent-fixture',
    ]);
    for (const g of filled.filter((x) => x.contestId.startsWith('sblive:'))) {
      expect(g.urls.maxpreps, `src/ingest/crosscheck/backfill.ts: ${g.contestId} urls.maxpreps`).toBeNull();
      expect(g.urls.sblive, `src/ingest/crosscheck/backfill.ts: ${g.contestId} urls.sblive`).toMatch(/^https:\/\/www\.si\.com\/high-school\/stats\/california\/field-hockey\/games\//);
      expect(g.official?.source, `src/ingest/crosscheck/backfill.ts: ${g.contestId} official stamp`).toBe('pcal-pdf');
    }
    const pcal = snapshot.leagueHealth.find((h) => h.leagueId === 'pcal')?.divisions[0];
    expect(pcal?.backfilled, 'src/ingest/pipeline/steps/standings-step.ts: PCAL DivisionHealth.backfilled').toBe(3);
    expect(snapshot.counts.byLeague.pcal.backfilled, 'src/ingest/pipeline/steps/assemble-step.ts: counts.byLeague.pcal.backfilled').toBe(3);
  });

  it('getStandingContext counts each team’s si.com-sourced games', () => {
    const v = withSblive();
    const ctx = v.data.getStandingContext('pcal');
    expect(
      rowsOf(v, 'pcal', 'pcal').map((r) => `${r.slug} ${ctx.get(r.teamId)?.backfilled} missing ${ctx.get(r.teamId)?.missingPast}`),
      'src/store/season/standings.ts getStandingContext(pcal) with si.com',
    ).toEqual([
      'stevenson 1 missing 0',
      'hollister 1 missing 0',
      'carmel 1 missing 0',
      'monterey 0 missing 0',
      'salinas 0 missing 0',
      'santa-catalina 1 missing 0',
      'greenfield 2 missing 0',
    ]);
  });
});

describe('with --no-sblive: no si.com input, so the three PCAL results stay missing', () => {
  it('PCAL table: STE 15, HOL 12 (head-to-head over CAR), CAR 12, MON 9, SAL 4, CAT 1 (their 1-1 of Sep 30, from the ledger), GRE 0', () => {
    const rows = rowsOf(withoutSblive(), 'pcal', 'pcal');
    expect(table(rows), 'src/domain/standings/engine.ts computeStandings: PCAL table without si.com').toEqual([
      'stevenson 1 15',
      'hollister 2 12',
      'carmel 3 12',
      'monterey 4 9',
      'salinas 5 4',
      'santa-catalina 6 1',
      'greenfield 7 0',
    ]);
    expect(rows.find((r) => r.slug === 'hollister')?.tiebreak.resolvedBy, 'src/domain/standings/engine.ts: HOL/CAR tie for 2nd').toBe('head-to-head');
  });

  it('publishes no si.com score and lists the three PCAL results as missing', () => {
    const v = withoutSblive();
    expect(v.snapshot.games.filter((g) => g.provenance.scores === 'sblive').length, 'src/ingest/pipeline/steps/sblive-step.ts: --no-sblive fills').toBe(0);
    expect(v.snapshot.sbliveCrossCheck, 'src/ingest/pipeline/steps/sblive-step.ts: --no-sblive cross-check').toBeUndefined();
    expect(
      v.data.getMissingOfficialResults('pcal').map((r) => `${r.kind} ${r.dateKey} ${r.awaySlug}@${r.homeSlug}`),
      'src/domain/standings/missing.ts missingOfficialResults (via src/store/season/snapshot.ts): PCAL without si.com',
    ).toEqual([
      'missing 2026-09-04 greenfield@santa-catalina',
      'missing 2026-09-29 carmel@stevenson',
      'missing 2026-09-30 hollister@greenfield',
    ]);
  });
});
