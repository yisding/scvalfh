/**
 * End to end: the real cron script (`scripts/refresh/fetch-data.ts --fixtures …`, with the real official
 * and si.com steps) over the two committed corpora (DATA-SOURCES §5.5):
 *   - the SCVAL corpus (2026-09-29): every registry team in the snapshot, every other league frozen
 *     "not fetched in this run" — never an abort;
 *   - the all-2026-10-02 corpus: per-league counts, LeagueHealth, the 56 MaxPreps resources in live-shaped
 *     order (and never the Mission league), the summary line. The tables that run publishes (the §7.9 PCAL and
 *     MCAL tables, with si.com and without) are held once, in tests/ingest/pipeline/data-multileague.test.ts.
 *     Its manifest names four leagues: the leagues added to the registry later are frozen "not fetched in
 *     this run" there, so the run asks for its own leagues' metas, tables and schedules only.
 *   The registry's size and its list of leagues are read from the config, so a school or a league added to it
 *   changes nothing here; the numbers stated are the corpora's own.
 * Plus the CLI behaviours kept from today's script: stable output, --dry-run, unknown flags, the
 * season-window guard, the empty-feed guard, never-0-0.
 */

import { existsSync, readFileSync } from 'node:fs';

import { beforeAll, describe, expect, it } from 'vitest';

import { ALL_DIVISIONS, LEAGUES, getLeague } from '../../src/catalog/leagues/leagues';
import { seasonWindowBounds } from '../../src/catalog/leagues/league-rules';
import type { SnapshotMeta } from '../../src/ingest/pipeline/contract';
import { readManifest } from '../../src/ingest/pipeline/corpus';
import { inSeasonWindow } from '../../src/ingest/pipeline/steps/window-step';
import { SPORT_SEASON_ID } from '../../src/catalog/sports/current-season';
import { loadSnapshot, parseSnapshot } from '../../src/domain/snapshot/snapshot-load';
import { FETCHABLE_TEAMS, TEAMS } from '../../src/catalog/teams/teams';
import type { Snapshot } from '../../src/model/snapshot';
import { GOLDEN_SNAPSHOT, corpusDir, corpusSnapshotPath, runFixtureCli, type CliRun } from '../support/helpers';
import { writeTempVariant } from '../pipeline/support/run-corpus';

/**
 * The freeze reason of a league not in this run (src/ingest/pipeline/steps/guards-step.ts notInRunReason): '<SHORT> was
 * not fetched in this run.', and for the LA independents, whose short name is an adjective,
 * the group by name with a plural verb (DESIGN §24.9).
 */
function notFetchedReason(id: Parameters<typeof getLeague>[0]): string {
  return id === 'independents'
    ? 'The LA independents were not fetched in this run.'
    : `${getLeague(id).shortName} was not fetched in this run.`;
}

const MISSION_LEAGUE_ID = '6e1f97d4-5211-4d98-bf59-282cd754bc5c';
/** The run's summary line: twelve numbers, then every league of the config with its state, in config order. */
const SUMMARY_RE = new RegExp(
  '^summary: teams (\\d+) · games (\\d+) \\(league (\\d+)\\) · finals (\\d+) · pending (\\d+) · backfilled (\\d+) · mismatches (\\d+)' +
    ' · sources ok (\\d+)\\/(\\d+) · requests maxpreps:(\\d+) sblive:(\\d+) official:(\\d+)' +
    ` · leagues ${LEAGUES.map((l) => `${l.id}:(\\w+)`).join(' ')}$`,
  'm',
);
/** The states the summary line ends with, as `id:state`. */
const summaryStates = (m: RegExpExecArray): string[] => LEAGUES.map((l, i) => `${l.id}:${m[13 + i]}`);

/** `id:state` for every league of the config: 'fresh' for the leagues of a run, 'frozen' for the rest. */
const statesOf = (inRun: readonly string[]): string[] => LEAGUES.map((l) => `${l.id}:${inRun.includes(l.id) ? 'fresh' : 'frozen'}`);
const teamsOf = (league: string): number => TEAMS.filter((t) => t.league === league).length;

/** The leagues the all-2026-10-02 corpus was captured for (its manifest): every league but the EAL. */
const ALL_CORPUS_LEAGUES: readonly string[] = readManifest(corpusDir('all-2026-10-02')).leagues;

function readSnapshot(file: string): Snapshot {
  return parseSnapshot(JSON.parse(readFileSync(file, 'utf8')) as unknown);
}

function mustRun(run: CliRun): CliRun {
  if (run.status !== 0) throw new Error(`scripts/refresh/fetch-data.ts exited ${run.status}\n${run.output}`);
  return run;
}

// ---------------------------------------------------------------- the SCVAL corpus

describe('fetch-data --fixtures <the SCVAL corpus>', () => {
  let run: CliRun;
  let snapshot: Snapshot;

  beforeAll(() => {
    run = mustRun(runFixtureCli({ corpus: 'scval' }));
    snapshot = readSnapshot(run.out);
  });

  it('publishes every registry team; SCVAL fresh, the other leagues frozen "not fetched in this run" — no abort', () => {
    expect(run.status).toBe(0);
    expect(snapshot.fetchedAt).toBe('2026-09-29T15:00:00.000Z');
    expect(snapshot.teams.length).toBe(TEAMS.length);
    expect(snapshot.standings.length).toBe(TEAMS.length);
    expect(snapshot.leagueHealth.map((h) => `${h.leagueId}:${h.state}`)).toEqual(statesOf(['scval']));
    for (const h of snapshot.leagueHealth.filter((x) => x.leagueId !== 'scval')) {
      expect(h.reasons, h.leagueId).toEqual([notFetchedReason(h.leagueId)]);
      expect(h.lastFreshAt, h.leagueId).toBeNull();
    }
    // Frozen with no previous data: no league games of theirs (only the SCVAL feeds' games against
    // them), every row "no results reported".
    for (const l of LEAGUES.filter((x) => x.id !== 'scval')) {
      expect(snapshot.counts.byLeague[l.id].leagueGames, l.id).toBe(0);
    }
    expect(snapshot.standings.filter((s) => !s.hasReportedResults).length).toBe(TEAMS.length - teamsOf('scval'));
  });

  it('keeps the SCVAL numbers of today’s offline run', () => {
    expect(snapshot.games.length).toBe(158);
    expect(snapshot.counts.finals).toBe(80);
    expect(snapshot.counts.pending).toBe(3);
    expect(snapshot.counts.byLeague.scval).toMatchObject({ games: 158, leagueGames: 96, finals: 80, backfilled: 0 });
  });

  it('requests only SCVAL resources: the bootstrap, a meta and a table per division, a schedule per team', () => {
    const urls = run.output.split('\n').filter((l) => l.startsWith('maxpreps GET '));
    expect(urls.length).toBe(1 + 2 * getLeague('scval').divisions.length + teamsOf('scval'));
    expect(run.stdout).toMatch(SUMMARY_RE);
    const m = SUMMARY_RE.exec(run.stdout)!;
    expect(m[10]).toBe(String(urls.length));
    expect(summaryStates(m)).toEqual(statesOf(['scval']));
  });

  it('writes the meta file beside it, with per-league rows and the commit summary', () => {
    const metaPath = run.out.replace(/\.json$/, '.meta.json');
    expect(existsSync(metaPath)).toBe(true);
    const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as SnapshotMeta;
    expect(meta.fetchedAt).toBe(snapshot.fetchedAt);
    expect(meta.counts.games).toBe(snapshot.games.length);
    expect(meta.leagues.map((l) => `${l.id}:${l.state}`)).toEqual(statesOf(['scval']));
    expect(meta.commitSummary).toMatch(/BVAL frozen/);
  });

  it('writes stable, key-sorted JSON so a re-run produces an identical file', () => {
    const again = mustRun(runFixtureCli({ corpus: 'scval' }));
    const text = readFileSync(run.out, 'utf8');
    expect(readFileSync(again.out, 'utf8')).toBe(text);
    expect(text.endsWith('\n')).toBe(true);
    const keys = Object.keys(JSON.parse(text) as Record<string, unknown>);
    expect(keys).toEqual([...keys].sort());
  });

  it('computes the season window and the CCS key dates', () => {
    expect(snapshot.season.year).toBe('26-27');
    expect(snapshot.season.window.firstGame).toMatch(/^2026-08-24/);
    expect(snapshot.playoffs!.keyDates.endOfLeagueSeason).toBe('2026-10-31');
    expect(snapshot.playoffs!.keyDates.quarterfinals).toBe('2026-11-07');
    expect(snapshot.playoffs!.format.autoQualifiers).toEqual({ scval: 7, bval: 4, pcal: 2, atLarge: 3, total: 16 });
    expect(snapshot.playoffs!.bracketPublished).toBe(false);
  });
});

// ---------------------------------------------------------------- the all-league corpus

describe('fetch-data --fixtures <all-2026-10-02>', () => {
  let run: CliRun;
  let snapshot: Snapshot;

  beforeAll(() => {
    run = mustRun(runFixtureCli({ corpus: 'all-2026-10-02' }));
    snapshot = readSnapshot(run.out);
  });

  it('requests its leagues’ MaxPreps resources in live-shaped order, and never the Mission league', () => {
    const urls = run.output
      .split('\n')
      .filter((l) => l.startsWith('maxpreps GET '))
      .map((l) => l.slice('maxpreps GET '.length));
    // The corpus's leagues only: the bootstrap, then every division's meta, every division's table, every team's schedule.
    const divisions = ALL_DIVISIONS.filter((d) => ALL_CORPUS_LEAGUES.includes(d.leagueId));
    const teams = FETCHABLE_TEAMS.filter((t) => ALL_CORPUS_LEAGUES.includes(t.league));
    expect(urls.length).toBe(1 + 2 * divisions.length + teams.length);
    expect(urls[0]).toBe('https://www.maxpreps.com/ca/field-hockey/');
    const metas = urls.slice(1, 1 + divisions.length);
    const standings = urls.slice(1 + divisions.length, 1 + 2 * divisions.length);
    const schedules = urls.slice(1 + 2 * divisions.length);
    expect(metas).toEqual(divisions.map((d) => `https://production.api.maxpreps.com/leagues/${d.maxprepsLeagueId}/v1`));
    expect(standings).toEqual(
      divisions.map(
        (d) => `https://production.api.maxpreps.com/leagues/${d.maxprepsLeagueId}/standings/v1?sportseasonid=${SPORT_SEASON_ID}`,
      ),
    );
    expect(schedules.map((u) => new URL(u).searchParams.get('teamId'))).toEqual(teams.map((t) => t.id));
    // The EAL and the SoCal leagues are not in this corpus's run: none of their MaxPreps resources is
    // asked for (the Valley division has no table at all, so it has no id to look for).
    for (const d of ALL_DIVISIONS.filter((x) => !ALL_CORPUS_LEAGUES.includes(x.leagueId))) {
      if (d.maxprepsLeagueId !== null) expect(run.output).not.toContain(d.maxprepsLeagueId);
    }
    expect(run.output).not.toContain('/leagues/null/');
    expect(run.output).not.toContain(MISSION_LEAGUE_ID);
  });

  it('prints the summary line', () => {
    const line = SUMMARY_RE.exec(run.stdout);
    expect(line, run.stdout.slice(-2000)).not.toBeNull();
    const m = line!;
    expect(m[1]).toBe(String(TEAMS.length));
    expect(Number(m[2])).toBe(snapshot.games.length);
    expect(Number(m[3])).toBe(snapshot.counts.leagueGames);
    expect(Number(m[4])).toBe(snapshot.counts.finals);
    expect(m[6]).toBe('3');
    expect(Number(m[9])).toBe(snapshot.sources.length);
    expect(m[10]).toBe(String(run.output.split('\n').filter((l) => l.startsWith('maxpreps GET ')).length));
    expect(summaryStates(m)).toEqual(statesOf(ALL_CORPUS_LEAGUES));
  });

  it('publishes per-league counts', () => {
    expect(snapshot.teams.length).toBe(TEAMS.length);
    expect(snapshot.counts.teams).toBe(TEAMS.length);
    // The corpus's own leagues: what its feeds held on the day it was captured.
    expect(Object.fromEntries(ALL_CORPUS_LEAGUES.map((id) => [id, snapshot.counts.byLeague[id]]))).toEqual({
      scval: { teams: teamsOf('scval'), games: 158, leagueGames: 96, finals: 80, backfilled: 0 },
      bval: { teams: teamsOf('bval'), games: 116, leagueGames: 60, finals: 65, backfilled: 0 },
      pcal: { teams: teamsOf('pcal'), games: 56, leagueGames: 36, finals: 38, backfilled: 3 },
      mcal: { teams: teamsOf('mcal'), games: 86, leagueGames: 72, finals: 56, backfilled: 0 },
    });
    // The leagues not in the run: only the other feeds' games against their teams, and no league game. A game
    // between a corpus team and a registry team of a league outside the run has two registry sides, but only the
    // corpus side's feed is in the run. Each is kept once, from that feed, with countsFor null (a non-league game)
    // and its score as that feed reports it: nothing is invented for the other side, and nothing is dropped.
    const outside = LEAGUES.filter((l) => !ALL_CORPUS_LEAGUES.includes(l.id)).map((l) => l.id);
    for (const id of outside) {
      expect(snapshot.counts.byLeague[id], id).toMatchObject({ teams: teamsOf(id), leagueGames: 0, backfilled: 0 });
    }
    const leagueOf = new Map(TEAMS.map((t) => [t.slug, t.league]));
    const isOutside = (slug: string | null) => outside.includes(leagueOf.get(slug ?? '') ?? '');
    const crossRegion = snapshot.games.filter((g) => isOutside(g.home.slug) || isOutside(g.away.slug));
    expect(crossRegion.length).toBeGreaterThan(0);
    expect(new Set(crossRegion.map((g) => g.contestId)).size).toBe(crossRegion.length);
    for (const g of crossRegion) {
      expect(g.countsFor, g.contestId).toBeNull();
      expect(g.provenance.scores, g.contestId).toBe('maxpreps-api');
    }
    // Tamalpais v Del Norte (San Diego), Oct 16: now a registry pair, still one game.
    expect(crossRegion.find((g) => g.contestId.startsWith('a05bedf5'))).toMatchObject({
      home: { slug: 'tamalpais' },
      away: { slug: 'del-norte' },
      status: 'scheduled',
    });
    expect(snapshot.counts.leagueGames).toBe(snapshot.games.filter((g) => g.countsFor !== null).length);
  });

  it('publishes one LeagueHealth row per league, the corpus leagues fresh with every feed read, the EAL frozen', () => {
    expect(snapshot.leagueHealth.map((h) => h.leagueId)).toEqual(LEAGUES.map((l) => l.id));
    for (const h of snapshot.leagueHealth.filter((x) => !ALL_CORPUS_LEAGUES.includes(x.leagueId))) {
      expect(h.state, h.leagueId).toBe('frozen');
      expect(h.reasons, h.leagueId).toEqual([notFetchedReason(h.leagueId)]);
      expect(h.teamFeeds, h.leagueId).toEqual({ total: TEAMS.filter((t) => t.league === h.leagueId).length, ok: 0, carried: 0, failed: 0 });
    }
    // A division with no official schedule (EAL) reports its missing league results outside `official`.
    expect(snapshot.leagueHealth.find((h) => h.leagueId === 'eal')?.divisions).toMatchObject([
      { divisionId: 'eal', classification: 'contest-type', official: null, countedFinals: 0, missingLeaguePast: 0 },
    ]);
    for (const h of snapshot.leagueHealth.filter((x) => ALL_CORPUS_LEAGUES.includes(x.leagueId))) {
      const league = getLeague(h.leagueId);
      expect(h.state, h.leagueId).toBe('fresh');
      expect(h.reasons, h.leagueId).toEqual([]);
      expect(h.lastFreshAt, h.leagueId).toBe(snapshot.fetchedAt);
      const n = TEAMS.filter((t) => t.league === h.leagueId).length;
      expect(h.teamFeeds, h.leagueId).toEqual({ total: n, ok: n, carried: 0, failed: 0 });
      expect(h.divisions.map((d) => d.divisionId), h.leagueId).toEqual(league.divisions.map((d) => d.id));
      for (const d of h.divisions) {
        expect(d.meta, d.divisionId).toBe('ok');
        expect(d.reportedTable, d.divisionId).toBe('ok');
        expect(d.classification, d.divisionId).toBe(league.rules.classification);
        expect(d.official?.carried, d.divisionId).toBe(false);
        expect(d.official?.revisedUpstream, d.divisionId).toBe(false);
        expect(d.missingLeaguePast, d.divisionId).toBeUndefined();
      }
    }
    const div = (id: string) => snapshot.leagueHealth.flatMap((h) => h.divisions).find((d) => d.divisionId === id)!;
    // Official fixtures (§7.8): BVAL 60/60, PCAL 34/42 + 2 si.com fills, MCAL 72/72; SCVAL 96/98.
    expect(div('mt-hamilton').official).toMatchObject({ total: 30, matched: 30, missingPast: 0 });
    expect(div('santa-teresa').official).toMatchObject({ total: 30, matched: 30, missingPast: 2 });
    expect(div('pcal').official).toMatchObject({ total: 42, matched: 36, missingPast: 0 });
    expect(div('marin-county').official).toMatchObject({ total: 72, matched: 72, missingPast: 0 });
    expect((div('de-anza').official?.matched ?? 0) + (div('el-camino').official?.matched ?? 0)).toBe(96);
    expect(div('pcal').backfilled).toBe(3);
  });

  it('publishes the dropped contests: the Del Norte ghost duplicate, 5cf5e3df, the three TBA rows', () => {
    expect(snapshot.dropped.map((d) => `${d.reason} ${d.contestId.slice(0, 8)}`).sort()).toEqual([
      'excluded-by-config 5cf5e3df',
      'ghost-team 5b9ff911',
      'tba-opponent 55207683',
      'tba-opponent 64c8188b',
      'tba-opponent 64e0b2e5',
    ]);
  });

  it('never emits a score for a game that is not final', () => {
    for (const g of snapshot.games) {
      if (g.status === 'final') continue;
      expect(`${g.home.score}-${g.away.score}`, g.contestId).toBe('null-null');
    }
  });
});

// ---------------------------------------------------------------- CLI behaviours

describe('fetch-data: flags', () => {
  it('honours --dry-run by writing nothing', () => {
    const res = runFixtureCli({ corpus: 'scval', extraArgs: ['--dry-run'] });
    expect(res.status, res.output).toBe(0);
    expect(res.output).toMatch(/dry run: nothing written/);
    expect(existsSync(res.out)).toBe(false);
  });

  it('fails loudly on an unknown flag', () => {
    const res = runFixtureCli({ corpus: 'scval', extraArgs: ['--nope'] });
    expect(res.status).toBe(1);
    expect(res.output).toMatch(/unknown flag: --nope/);
  });

  it('honours --no-sblive / --no-official (alias --no-scval) / --no-ccs / --no-vnn', () => {
    const res = runFixtureCli({
      corpus: 'all-2026-10-02',
      extraArgs: ['--dry-run', '--no-sblive', '--no-scval', '--no-ccs', '--no-vnn'],
    });
    expect(res.status, res.output).toBe(0);
    expect(res.output).toMatch(/sblive: skipped \(--no-sblive\)/);
    expect(res.output).toMatch(/vnn: skipped \(--no-vnn\)/);
    expect(res.output).toMatch(/ccs: skipped \(--no-ccs\)/);
    const m = SUMMARY_RE.exec(res.stdout)!;
    expect(m[6], 'backfilled').toBe('0');
    expect(m.slice(11, 13), 'requests sblive / official').toEqual(['0', '0']);
  });
});

describe('fetch-data: the season-window guard', () => {
  // The step itself, either side of the window and with --force, runs in process in tests/ingest/pipeline/run.test.ts.
  it('exits 0 with "out of season" and touches nothing outside the sections’ window', () => {
    const { end } = seasonWindowBounds();
    const after = new Date(Date.parse(`${end}T20:00:00.000Z`) + 14 * 86_400_000).toISOString();
    const res = runFixtureCli({ corpus: 'scval', fetchedAt: after });
    expect(res.status, res.output).toBe(0);
    expect(res.output).toMatch(/out of season/);
    expect(res.output).not.toMatch(/summary:/);
    expect(existsSync(res.out)).toBe(false);
  });

  it('is in season from the first day of the window to the last, and on no day outside it', () => {
    const bounds = seasonWindowBounds();
    const shift = (dateKey: string, days: number) => new Date(Date.parse(`${dateKey}T12:00:00.000Z`) + days * 86_400_000).toISOString().slice(0, 10);
    expect([bounds.start, shift(bounds.start, 45), bounds.end].map((d) => inSeasonWindow(d, bounds))).toEqual([true, true, true]);
    expect([shift(bounds.start, -1), shift(bounds.end, 1)].map((d) => inSeasonWindow(d, bounds))).toEqual([false, false]);
  });
});

describe('fetch-data: carrying a failed team feed', () => {
  /**
   * A 200 with an empty schedule array is legitimate for a school that has published nothing, but
   * for a team we already hold games for it is an upstream blip: taking it at face value would
   * silently delete that team's non-league games.
   */
  it('treats an empty feed for a team we already have games for as a failure and carries its games', () => {
    const previousFile = corpusSnapshotPath('scval');
    const before = loadSnapshot(JSON.parse(readFileSync(previousFile, 'utf8')) as unknown);
    const cupertino = before.teams.find((t) => t.slug === 'cupertino')!;
    const mine = (s: Snapshot) =>
      s.games.filter((g) => g.home.teamId === cupertino.id || g.away.teamId === cupertino.id).map((g) => g.contestId).sort();
    expect(mine(before).length).toBeGreaterThan(0);

    const empty = writeTempVariant({
      'maxpreps/schedule/cupertino': {
        rel: 'maxpreps/schedule/cupertino.json',
        body: JSON.stringify({ status: 200, message: 'Success', data: [] }),
      },
    });
    const res = mustRun(
      runFixtureCli({ corpus: 'scval', variants: [empty], previous: previousFile, fetchedAt: '2026-09-29T16:00:00.000Z' }),
    );
    expect(res.output).toMatch(/WARN cupertino schedule failed: schedule feed returned 0 rows but the previous snapshot has \d+ games for this team/);

    const after = readSnapshot(res.out);
    expect(mine(after)).toEqual(mine(before));
    const row = after.sources.find((s) => s.kind === 'team-schedule' && s.scope?.team === 'cupertino');
    expect(row?.status).toBe('stale');
    expect(row?.error).toMatch(/carried forward from the previous snapshot/);
    const scval = after.leagueHealth.find((h) => h.leagueId === 'scval')!;
    expect(scval.state).toBe('partial');
    expect(scval.teamFeeds).toMatchObject({ total: teamsOf('scval'), carried: 1, failed: 1 });
  });
});

describe('fetch-data: the previous snapshot', () => {
  it('reads an older previous through loadSnapshot and starts a run from it', () => {
    // The frozen 2026-10-02 snapshot (tests/support/helpers.ts GOLDEN_SNAPSHOT) is read through loadSnapshot, which
    // brings it up to the current config; SCVAL's 09-29 feeds have fewer finals than that 10-02 copy.
    const res = runFixtureCli({
      corpus: 'scval',
      previous: GOLDEN_SNAPSHOT,
      extraArgs: ['--dry-run', '--leagues', 'scval'],
    });
    expect(res.output).not.toMatch(/previous snapshot .* could not be loaded/);
    // The previous run had more SCVAL finals: the regression guard sees them (frozen), and with
    // every league in the run frozen the run aborts — the systemic-outage rule, exit 1.
    expect(res.output).toMatch(/finals regression de-anza: /);
    expect(res.status).toBe(1);
    expect(res.output).toMatch(/ABORT \(previous snapshot kept\): systemic outage: every league in this run is frozen/);
  });
});
