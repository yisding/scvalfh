/**
 * The run (src/ingest/pipeline/run.ts) with no-op official and si.com steps: the season-window guard, the bootstrap abort,
 * the request shape of a full corpus run, a `sources` order that does not depend on the transport, `--leagues`, a stale
 * reported table, and the two steps that may fail without failing the run. The all-2026-10-02 corpus names four leagues in
 * its manifest: the EAL (added later) is not in its runs and is frozen "not fetched".
 */

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { DATA_QUALITY } from '../../../src/catalog/leagues/config/data-quality';
import { monthDay } from '../../../src/core/dates';
import { ALL_DIVISIONS, LEAGUES, getDivision } from '../../../src/catalog/leagues/leagues';
import { seasonWindowBounds } from '../../../src/catalog/leagues/league-rules';
import { RunAbort } from '../../../src/ingest/pipeline/contract';
import type { Transport } from '../../../src/ingest/pipeline/contract';
import { loadCorpus } from '../../../src/ingest/pipeline/corpus';
import { stepStandings } from '../../../src/ingest/pipeline/steps/standings-step';
import { FixtureTransport } from '../../../src/ingest/pipeline/transport';
import { ALL_SEASON_ID, SPORT_SEASON_ID } from '../../../src/catalog/sports/current-season';
import { CIFSS_SECTIONS } from '../../../src/ingest/sources/cifss';
import { SDS_BRACKETS_FILE } from '../../../src/store/postseason/sds-brackets-file';
import { stableStringify } from '../../../src/core/stable-json';
import { FETCHABLE_TEAMS, TEAMS } from '../../../src/catalog/teams/teams';
import { game } from '../../support/game-builder';
import { REPO, corpusDir } from '../../support/helpers';
import { runCorpus, snapshotOf, writeTempVariant } from '../../pipeline/support/run-corpus';
import { SILENT_SINK, createPipelineContext } from '../../../src/ingest/pipeline/context';
import { emptyRunState } from '../../../src/ingest/pipeline/state';
import { parseRunArgs } from '../../../src/ingest/pipeline/cli';

const MISSION = Object.keys(DATA_QUALITY.ignoredMaxprepsLeagueIds)[0];
const opts = { cwd: REPO, now: '2026-10-02T15:00:00.000Z' };
/** The four Southern California leagues: in no NorCal corpus, so frozen "not fetched in this run". */
const SOCAL_FROZEN: Array<[string, string]> = ['sunset', 'city', 'north-county', 'metro', 'independents'].map((id) => [id, 'frozen']);
const tmpOut = () => path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-out-')), 'snapshot.json');

function bootstrapHtml(ssid: string): string {
  const data = { query: { ssid, allSeasonId: ALL_SEASON_ID, gendersport: 'girls,fieldhockey' } };
  return `<html><script id="__NEXT_DATA__" crossorigin="anonymous" type="application/json">${JSON.stringify(data)}</script></html>`;
}

describe('step 01: the season window', () => {
  it('outside the sections’ window it logs "out of season" and returns nothing to write; --force runs anyway', async () => {
    const { start, end } = seasonWindowBounds();
    /** Noon Pacific, `days` from a day of the window. */
    const at = (dateKey: string, days: number) => new Date(Date.parse(`${dateKey}T20:00:00.000Z`) + days * 86_400_000).toISOString();
    for (const outside of [at(start, -14), at(end, 14)]) {
      const run = await runCorpus({ corpus: 'scval', fetchedAt: outside });
      expect(run.result, outside).toBeNull();
      expect(run.ctx.logLines.join('\n')).toContain(`is outside ${monthDay(start)} – ${monthDay(end)} Pacific`);
      expect(run.ctx.logLines.some((l) => l.startsWith('maxpreps GET'))).toBe(false);
    }
    for (const inside of [at(start, 14), at(end, -14)]) {
      expect((await runCorpus({ corpus: 'scval', fetchedAt: inside })).result, inside).not.toBeNull();
    }
    expect((await runCorpus({ corpus: 'scval', fetchedAt: at(end, 14), extraArgs: ['--force'] })).result).not.toBeNull();
  });
});

describe('step 02: the bootstrap', () => {
  it('a season id that differs from config is a run abort', async () => {
    const wrong = writeTempVariant({ 'maxpreps/bootstrap': { rel: 'boot.html', body: bootstrapHtml('8ae4cbab-caa1-4889-87a8-547fdaca9516') } });
    await expect(runCorpus({ variants: [wrong] })).rejects.toBeInstanceOf(RunAbort);
    await expect(runCorpus({ variants: [wrong] })).rejects.toThrow(/sportSeasonId changed/);
  });

  it('a matching page is an ok row; an unreadable one only warns; a missing one is skipped', async () => {
    const right = writeTempVariant({ 'maxpreps/bootstrap': { rel: 'boot.html', body: bootstrapHtml(SPORT_SEASON_ID) } });
    const ok = await snapshotOf({ variants: [right] });
    expect(ok.snapshot.sources[0]).toMatchObject({ kind: 'bootstrap', status: 'ok' });
    const broken = writeTempVariant({ 'maxpreps/bootstrap': 500 });
    const err = await snapshotOf({ variants: [broken] });
    expect(err.snapshot.sources[0]).toMatchObject({ kind: 'bootstrap', status: 'error', httpStatus: 500 });
    const missing = await snapshotOf();
    expect(missing.snapshot.sources[0]).toMatchObject({ kind: 'bootstrap', status: 'skipped', error: 'not in corpus' });
  });
});

describe('a full corpus run', () => {
  it('requests the 56 MaxPreps resources in live-shaped order and never the Mission league', async () => {
    const { run } = await snapshotOf();
    const lines = run.result?.logLines ?? [];
    const gets = lines.filter((l) => l.startsWith('maxpreps GET '));
    expect(gets.length).toBe(56);
    expect(gets.some((l) => l.includes(MISSION))).toBe(false);
    const summary = lines.find((l) => l.startsWith('summary: '));
    expect(summary).toMatch(
      /^summary: teams 102 · games \d+ \(league \d+\) · finals \d+ · pending \d+ · backfilled 0 · mismatches \d+ · sources ok \d+\/\d+ · requests maxpreps:56 sblive:0 official:0 · leagues scval:fresh bval:fresh pcal:fresh mcal:fresh eal:frozen sunset:frozen city:frozen north-county:frozen metro:frozen independents:frozen$/,
    );
  });

  it('writes one SourceStatus row per resource in the ledger’s order', async () => {
    const { snapshot, run } = await snapshotOf();
    const inRun = run.ctx.leaguesInRun();
    const labels = snapshot.sources.map((s) => s.label);
    const expected = ['season bootstrap'];
    for (const league of LEAGUES.filter((l) => inRun.includes(l.id))) {
      for (const d of league.divisions) expected.push(`${d.id} league metadata`);
      for (const d of league.divisions) expected.push(`${d.id} reported standings`);
      for (const t of FETCHABLE_TEAMS.filter((x) => x.league === league.id)) expected.push(`${t.slug} schedule`);
    }
    // VNN calendars in registry order, cifsshome.org by Section, then CCS and the San Diego bracket sheet's tabs
    // (the corpus has none: skipped rows).
    expected.push(...TEAMS.filter((t) => t.slug === 'palo-alto' || t.slug === 'los-gatos').map((t) => `${t.slug} school calendar`));
    expected.push(...CIFSS_SECTIONS.map((s) => `cifsshome.org ${s.name} field hockey`));
    expected.push('ccs calendar', 'ccs bracket');
    expected.push(...SDS_BRACKETS_FILE.divisions.map((d) => `sds bracket sheet ${d.id}`));
    expect(labels).toEqual(expected);
    const teamsInRun = FETCHABLE_TEAMS.filter((t) => inRun.includes(t.league));
    expect(expected.length).toBe(1 + ALL_DIVISIONS.filter((d) => inRun.includes(d.leagueId)).length * 2 + teamsInRun.length + 4 + CIFSS_SECTIONS.length + SDS_BRACKETS_FILE.divisions.length);
    expect(snapshot.sources.filter((s) => s.kind === 'team-schedule').map((s) => s.scope?.team)).toEqual(teamsInRun.map((t) => t.slug));
  });

  it('records the dropped contests (Del Norte ghost, excluded 5cf5e3df, the three TBA rows)', async () => {
    const { snapshot } = await snapshotOf();
    expect(snapshot.dropped.map((d) => [d.contestId.slice(0, 8), d.reason])).toEqual([
      ['5cf5e3df', 'excluded-by-config'],
      ['64c8188b', 'tba-opponent'],
      ['55207683', 'tba-opponent'],
      ['64e0b2e5', 'tba-opponent'],
      ['5b9ff911', 'ghost-team'],
    ]);
  });

  it('produces the same sources and snapshot whatever order the transport answers in', async () => {
    const jitter = (seed: number) => (t: Transport): Transport => {
      let s = seed;
      return {
        mode: t.mode,
        get: async (key) => {
          s = (s * 1103515245 + 12345) % 2147483648;
          await new Promise((r) => setTimeout(r, s % 7));
          return t.get(key);
        },
      };
    };
    const a = await snapshotOf({ wrap: jitter(1) });
    const b = await snapshotOf({ wrap: jitter(99) });
    expect(stableStringify(a.snapshot)).toBe(stableStringify(b.snapshot));
  });
});

describe('--leagues', () => {
  it('fetches only the listed leagues (config order) and freezes the others', async () => {
    const { snapshot, run } = await snapshotOf({ extraArgs: ['--leagues', 'mcal,pcal'] });
    expect(run.ctx.leaguesInRun()).toEqual(['pcal', 'mcal']);
    const requested = run.result?.logLines.filter((l) => l.startsWith('maxpreps GET ')).length;
    expect(requested).toBe(1 + 2 + 2 + 7 + 9);
    expect(snapshot.leagueHealth.map((h) => [h.leagueId, h.state])).toEqual([
      ['scval', 'frozen'],
      ['bval', 'frozen'],
      ['pcal', 'fresh'],
      ['mcal', 'fresh'],
      ['eal', 'frozen'],
      ...SOCAL_FROZEN,
    ]);
    expect(snapshot.sources.some((s) => s.scope?.league === 'scval' || s.scope?.league === 'bval' || s.scope?.league === 'eal')).toBe(false);
  });

  it('defaults to the corpus manifest’s leagues offline', async () => {
    const { run } = await snapshotOf({ corpus: 'scval' });
    expect(run.ctx.leaguesInRun()).toEqual(['scval']);
    expect(run.result?.logLines.filter((l) => l.startsWith('maxpreps GET ')).length).toBe(1 + 2 + 2 + 15);
  });
});

describe('step 04: an unreadable reported table is a stale source, never an abort', () => {
  it('no previous copy: reportedTable missing, PCAL partial', async () => {
    const { snapshot } = await snapshotOf({ variants: ['pcal-standings-empty'] });
    const pcal = snapshot.leagueHealth.find((h) => h.leagueId === 'pcal');
    expect(pcal?.state).toBe('partial');
    expect(pcal?.divisions[0]).toMatchObject({ reportedTable: 'missing', reportedRows: null });
    expect(pcal?.reasons).toEqual([
      "MaxPreps' PCAL table could not be read this run, and there is no earlier copy to compare against. Scores and our computed table are current.",
    ]);
    expect(snapshot.sources.find((s) => s.label === 'pcal reported standings')).toMatchObject({ status: 'error', error: 'standings returned 0 rows' });
  });

  it('with a previous copy: carried, the row stale with carriedFrom', async () => {
    const previous = (await snapshotOf({ fetchedAt: '2026-09-29T14:02:00.000Z' })).snapshot;
    const { snapshot } = await snapshotOf({ variants: ['pcal-standings-empty'], previous });
    const pcal = snapshot.leagueHealth.find((h) => h.leagueId === 'pcal');
    expect(pcal?.state).toBe('partial');
    expect(pcal?.divisions[0]).toMatchObject({ reportedTable: 'carried', reportedRows: 7 });
    expect(pcal?.reasons).toEqual([
      "MaxPreps' PCAL table could not be read this run; the cross-check uses the copy from Tue Sep 29. Scores and our computed table are current.",
    ]);
    expect(snapshot.sources.find((s) => s.label === 'pcal reported standings')).toMatchObject({
      status: 'stale',
      carriedFrom: '2026-09-29T14:02:00.000Z',
    });
    expect(snapshot.standings.filter((s) => s.division === 'pcal').every((s) => s.reported !== null)).toBe(true);
  });
});

describe('step 12: a division whose league publishes no schedule (EAL)', () => {
  it('has official null and counts its league games past their date with no result as missingLeaguePast', () => {
    const args = parseRunArgs(['--fixtures', corpusDir('all-2026-10-02'), '--out', tmpOut(), '--dry-run'], opts);
    const ctx = createPipelineContext({
      args: { ...args, fetchedAt: '2026-10-02T15:00:00.000Z', leagues: ['eal'] },
      transport: new FixtureTransport(loadCorpus(corpusDir('all-2026-10-02'))),
      previous: null,
      sink: SILENT_SINK,
    });
    const state = emptyRunState();
    state.games = [
      game({ home: 'Chico', away: 'Davis', date: '2026-09-28', hs: 1, as: 1, results: { home: 'W', away: 'L' } }),
      game({ home: 'Corning', away: 'Pleasant Valley', date: '2026-09-29', status: 'score-pending' }),
      game({ home: 'Chico', away: 'Corning', date: '2026-10-01', status: 'scheduled' }),
      game({ home: 'Davis', away: 'Lassen', date: '2026-09-20', status: 'postponed' }),
      game({ home: 'Lassen', away: 'Bella Vista', date: '2026-10-05', status: 'scheduled' }),
      game({ home: 'Lassen', away: 'Chico', date: '2026-09-15', hs: 0, as: 2, league: false }),
    ];
    expect(state.games.map((g) => g.countsFor)).toEqual(['eal', 'eal', 'eal', 'eal', 'eal', null]);
    const { leagueHealth } = stepStandings(ctx, state);
    const eal = leagueHealth.find((h) => h.leagueId === 'eal')!;
    // The two unreported games dated before today; never the postponed one, the future one or a non-league game.
    expect(eal.divisions).toMatchObject([{ divisionId: 'eal', classification: 'contest-type', official: null, countedFinals: 1, missingLeaguePast: 2 }]);
    // Only a division whose league publishes no schedule (official mode 'none': the EAL, the Sunset and
    // the seven San Diego divisions) carries the count; the SoCal ones are not in this run and have no
    // games here, so theirs is 0. Every fixture-backed division has no such field.
    for (const d of leagueHealth.filter((h) => h.leagueId !== 'eal').flatMap((h) => h.divisions)) {
      const none = getDivision(d.divisionId).official.mode === 'none';
      expect('missingLeaguePast' in d, d.divisionId).toBe(none);
      if (none) expect(d.missingLeaguePast, d.divisionId).toBe(0);
    }
  });
});

describe('steps 07-08 never abort the run', () => {
  it('a throwing official step degrades the official-fixtures leagues to contest-type; a throwing si.com step contributes nothing', async () => {
    const { snapshot, run } = await snapshotOf({
      steps: {
        official: async () => {
          throw new Error('boom');
        },
        sblive: async () => {
          throw new Error('bang');
        },
      },
    });
    expect(run.result?.logLines).toContain('WARN official step failed: boom');
    expect(run.result?.logLines).toContain('WARN si.com step failed: bang');
    expect(snapshot.leagueHealth.map((h) => [h.leagueId, h.state])).toEqual([
      ['scval', 'fresh'],
      ['bval', 'degraded'],
      ['pcal', 'degraded'],
      ['mcal', 'degraded'],
      ['eal', 'frozen'],
      ...SOCAL_FROZEN,
    ]);
    expect(snapshot.leagueHealth.find((h) => h.leagueId === 'pcal')?.reasons).toEqual([
      "The official PCAL schedule could not be applied this run; league games are identified by MaxPreps' league flag this run.",
    ]);
    expect(run.result?.meta.commitSummary).toMatch(/PCAL degraded \(official schedule not applied\)/);
    expect(snapshot.leagueHealth.find((h) => h.leagueId === 'pcal')?.divisions[0].classification).toBe('fallback-contest-type');
    expect(snapshot.counts.byLeague.pcal.leagueGames).toBeGreaterThan(0);
  });
});
