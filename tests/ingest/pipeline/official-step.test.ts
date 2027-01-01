/**
 * src/ingest/pipeline/steps/official-step.ts over the 2026-10-02 corpus: the revision and changes checks, the SCVAL
 * carry, and a bundled file that fails.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EXCLUSIONS } from '../../../src/domain/corrections/ledger';
import { LEAGUES } from '../../../src/catalog/leagues/leagues';
import { normalizeGames } from '../../../src/ingest/sources/maxpreps/games';
import { applyExclusions } from '../../../src/ingest/claims/exclusions';
import { FixtureMissing, TransportError, resourcePath, type ResourceKey, type RunContext, type Transport } from '../../../src/ingest/pipeline/contract';
import { stepOfficial } from '../../../src/ingest/pipeline/steps/official-step';
import { ScheduleResponseSchema } from '../../../src/ingest/sources/maxpreps/payload';
import type { Game } from '../../../src/model/game';
import type { LeagueId } from '../../../src/model/ids';
import type { LeagueRunState, SourceStatus } from '../../../src/model/run-report';
import type { Snapshot } from '../../../src/model/snapshot';
import { REPO, corpusDir } from '../../support/helpers';
import { testRunArgs } from '../../pipeline/support/run-args';

/** Lets one test break a bundle at load (the step's validation-failure path). */
const breakBundle = vi.hoisted(() => ({ league: null as string | null }));
vi.mock('../../../src/ingest/official/official-schema', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../../src/ingest/official/official-schema')>();
  return {
    ...mod,
    loadBundledFixtures: (league: string, root?: string) => {
      const fixtures = mod.loadBundledFixtures(league, root);
      return breakBundle.league === league ? fixtures.slice(1) : fixtures;
    },
  };
});

const CORPUS = corpusDir('all-2026-10-02');
const FETCHED_AT = '2026-10-02T15:00:00.000Z';
const TODAY = '2026-10-02';

function corpusGames(): Game[] {
  const dir = path.join(CORPUS, 'maxpreps', 'schedule');
  const rows = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => ScheduleResponseSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as unknown).data);
  return applyExclusions(normalizeGames(rows, { fetchedAt: FETCHED_AT }).games, EXCLUSIONS).games;
}

interface Recorded {
  ctx: RunContext;
  sources: SourceStatus[];
  degraded: Array<{ league: LeagueId; state: Exclude<LeagueRunState, 'fresh'>; reason: string; cause?: string }>;
  warnings: string[];
}

function corpusTransport(overrides: Record<string, string | number | null> = {}): Transport {
  const manifest = JSON.parse(readFileSync(path.join(CORPUS, 'manifest.json'), 'utf8')) as {
    files: Record<string, string | number>;
  };
  return {
    mode: 'fixture',
    async get(key: ResourceKey) {
      const p = resourcePath(key);
      const entry = p in overrides ? overrides[p] : manifest.files[p];
      if (entry === undefined || entry === null) throw new FixtureMissing(key);
      if (typeof entry === 'number') throw new TransportError(`HTTP ${entry}`, `fixture:${p}`, entry);
      if (p in overrides) return { url: `fixture:${p}`, httpStatus: 200, body: entry };
      return { url: `fixture:${p}`, httpStatus: 200, body: readFileSync(path.join(CORPUS, entry), 'utf8') };
    },
  };
}

function makeCtx(opts: {
  transport?: Transport;
  previous?: Snapshot | null;
  leagues?: LeagueId[];
  official?: boolean;
} = {}): Recorded {
  const sources: SourceStatus[] = [];
  const degraded: Recorded['degraded'] = [];
  const warnings: string[] = [];
  const args = testRunArgs({
    fixtures: CORPUS, fetchedAt: FETCHED_AT, leagues: opts.leagues ?? null,
    sblive: false, official: opts.official ?? true, ccs: false, vnn: false,
  });
  const ctx: RunContext = {
    args,
    fetchedAt: FETCHED_AT,
    today: TODAY,
    previous: opts.previous ?? null,
    transport: opts.transport ?? corpusTransport(),
    source: (row) => void sources.push(row),
    degrade: (league, state, reason, cause) => void degraded.push({ league, state, reason, cause }),
    drop: () => undefined,
    leaguesInRun: () => opts.leagues ?? LEAGUES.map((l) => l.id),
    log: () => undefined,
    warn: (line) => void warnings.push(line),
  };
  return { ctx, sources, degraded, warnings };
}

describe('stepOfficial over the corpus', () => {
  const games = corpusGames();
  beforeEach(() => {
    breakBundle.league = null;
  });

  it('matches every league, checks every revision, and degrades nothing', async () => {
    const rec = makeCtx();
    const res = await stepOfficial(rec.ctx, games);
    expect(res.degradedDivisions.size).toBe(0);
    expect(res.revisedUpstream.size).toBe(0);
    expect(res.carriedDivisions.size).toBe(0);
    expect(rec.degraded).toEqual([]);
    expect(res.games).toHaveLength(games.length);
    const stamped = (source: string) => res.games.filter((g) => g.official?.source === source).length;
    expect(stamped('bval-docx')).toBe(60);
    expect(stamped('pcal-pdf')).toBe(34);
    expect(stamped('mcal-pdf')).toBe(72);
    expect(stamped('scval-pdf')).toBeGreaterThan(0);
    expect(res.unmatched.filter((f) => f.league === 'pcal')).toHaveLength(8);
    expect(res.unmatched.filter((f) => f.league === 'bval' || f.league === 'mcal')).toEqual([]);

    const rows = rec.sources.map((r) => [r.kind, r.scope?.division ?? r.scope?.league, r.status]);
    expect(rows).toEqual([
      ['official-schedule', 'de-anza', 'ok'],
      ['official-schedule', 'el-camino', 'ok'],
      ['standings-index', 'scval', 'skipped'],
      ['official-schedule', 'mt-hamilton', 'ok'],
      ['official-schedule', 'santa-teresa', 'ok'],
      ['official-revision-check', 'mt-hamilton', 'ok'],
      ['official-revision-check', 'santa-teresa', 'ok'],
      ['official-schedule', 'pcal', 'ok'],
      ['official-revision-check', 'pcal', 'ok'],
      ['official-schedule', 'marin-county', 'ok'],
      ['official-revision-check', 'marin-county', 'ok'],
      ['official-revision-check', 'mcal', 'ok'],
    ]);
    // Only the SCVAL divisions are live PDFs; no bundled division is ever "missing".
    expect(rec.sources.find((r) => r.kind === 'standings-index')?.error).toBe('not in corpus');
  });

  it('a revised BVAL document is read live and its fixtures used: no warning, no stale row, no league reason', async () => {
    // The revision moves Leigh @ Gilroy (Sep 17) to a 4pm start.
    const revised = readFileSync(path.join(REPO, 'tests', 'fixtures', 'official', 'bval-sched-A.txt'), 'utf8')
      .replace(/^Leigh @ Gilroy$/m, 'Leigh @ Gilroy 4pm');
    const rec = makeCtx({
      transport: corpusTransport({ 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n`, 'official/text/mt-hamilton': revised }),
    });
    const res = await stepOfficial(rec.ctx, games);
    expect(res.revisedUpstream.size).toBe(0);
    expect(rec.degraded).toEqual([]);
    expect(rec.warnings.filter((w) => w.includes('mt-hamilton'))).toEqual([]);
    expect(rec.sources.find((r) => r.kind === 'official-revision-check' && r.scope?.division === 'mt-hamilton')?.status).toBe('ok');
    expect(rec.sources.find((r) => r.kind === 'official-schedule' && r.scope?.division === 'mt-hamilton')).toMatchObject({
      status: 'ok', rowCount: 30, label: expect.stringContaining('live document'),
    });
    const moved = res.fixtures?.find((f) => f.id === 'mt-hamilton:2026-09-17:leigh@gilroy');
    expect(moved?.time).toBe('16:00');
    expect(res.fixtures?.filter((f) => f.division === 'mt-hamilton')).toHaveLength(30);
    expect(res.games.filter((g) => g.official?.division === 'mt-hamilton')).toHaveLength(30);
  });

  it('a revised document that cannot be read: ONE warning, stale row, revisedUpstream, league reason — bundled fixtures still used', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n` }) });
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.revisedUpstream]).toEqual(['mt-hamilton']);
    const reason = 'BVAL revised the Mt. Hamilton schedule after our copy (revised 9/20/26); official dates may be out of date.';
    expect(rec.sources.find((r) => r.kind === 'official-revision-check' && r.scope?.division === 'mt-hamilton')).toMatchObject({
      status: 'stale', error: reason, id: 'bval-docx',
    });
    expect(rec.degraded).toEqual([{ league: 'bval', state: 'partial', reason, cause: 'upstream revised' }]);
    expect(rec.warnings.filter((w) => w.includes('mt-hamilton'))).toEqual([
      `mt-hamilton: ${reason} (the new document could not be read: not in corpus)`,
    ]);
    expect(res.games.filter((g) => g.official?.division === 'mt-hamilton')).toHaveLength(30);
  });

  it('a revised BVAL document that does not parse keeps the bundled copy, with the parse error in its one warning', async () => {
    const rec = makeCtx({
      transport: corpusTransport({ 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n`, 'official/text/mt-hamilton': 'not a schedule' }),
    });
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.revisedUpstream]).toEqual(['mt-hamilton']);
    const mine = rec.warnings.filter((w) => w.includes('mt-hamilton'));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatch(/the new document could not be read: no "GAME TIMES:" line/);
    expect(res.fixtures?.filter((f) => f.division === 'mt-hamilton')).toHaveLength(30);
  });

  it('a division last read live keeps those dates while its document cannot be read, and takes the bundled copy back once it is that again', async () => {
    // The revision has Leigh @ Gilroy a day later than our copy.
    const revised = readFileSync(path.join(REPO, 'tests', 'fixtures', 'official', 'bval-sched-A.txt'), 'utf8').replace('Thursday, September 17th', 'Friday, September 18th');
    const changed = { 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n` };
    const stamps = (gs: readonly Game[]) => gs.filter((g) => g.official?.division === 'mt-hamilton').map((g) => [g.contestId, g.official]).sort();
    const row = (rec: Recorded) => rec.sources.find((r) => r.kind === 'official-schedule' && r.scope?.division === 'mt-hamilton');
    const run = async (overrides: Parameters<typeof corpusTransport>[0], fetchedAt: string, previous: Snapshot | null = null) => {
      const rec = makeCtx({ transport: corpusTransport(overrides), previous });
      const res = await stepOfficial({ ...rec.ctx, fetchedAt }, games);
      return { rec, res, published: { fetchedAt, games: res.games, officialFixtures: res.unmatched, sources: rec.sources } as unknown as Snapshot };
    };
    const live = await run({ ...changed, 'official/text/mt-hamilton': revised }, '2026-10-01T15:00:00.000Z');
    expect(live.res.games.some((g) => g.official?.fixtureId === 'mt-hamilton:2026-09-18:leigh@gilroy')).toBe(true);

    const unchecked = await run({ 'official/revision/mt-hamilton': 503 }, '2026-10-02T03:00:00.000Z', live.published);
    const unread = await run(changed, '2026-10-02T15:00:00.000Z', unchecked.published);
    for (const r of [unchecked, unread]) {
      expect(stamps(r.res.games)).toEqual(stamps(live.res.games));
      expect([...r.res.carriedDivisions]).toEqual(['mt-hamilton']);
      expect(r.res.readDivisions?.has('mt-hamilton')).toBe(false);
      expect(row(r.rec)).toMatchObject({ status: 'stale', label: expect.stringContaining('live document'), carriedFrom: '2026-10-01T15:00:00.000Z' });
      expect(r.res.games.filter((g) => g.official?.division === 'santa-teresa')).toHaveLength(30);
    }

    const back = await run({}, '2026-10-03T03:00:00.000Z', unread.published);
    expect(back.res.carriedDivisions.size).toBe(0);
    expect(row(back.rec)).toMatchObject({ status: 'ok', label: expect.stringContaining('bundled copy') });
    expect(stamps(back.res.games)).toEqual(stamps((await stepOfficial(makeCtx().ctx, games)).games));
  });

  it('a revised PCAL document names no division (single-division league)', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/revision/pcal': 'b'.repeat(64) }) });
    await stepOfficial(rec.ctx, games);
    expect(rec.degraded.map((d) => d.reason)).toEqual(['PCAL revised its schedule after our copy; official dates may be out of date.']);
  });

  it('an MCAL changes-page edit: stale row scoped to the league, marin-county revisedUpstream', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/changes/mcal': 'c'.repeat(64) }) });
    const res = await stepOfficial(rec.ctx, games);
    const reason = 'MCAL posted a schedule change after our copy; official dates may be out of date.';
    expect(rec.sources.find((r) => r.scope?.league === 'mcal' && r.scope.division === undefined)).toMatchObject({
      kind: 'official-revision-check', status: 'stale', error: reason,
    });
    expect([...res.revisedUpstream]).toEqual(['marin-county']);
    expect(rec.degraded).toEqual([{ league: 'mcal', state: 'partial', reason, cause: 'schedule changes posted' }]);
    expect(res.games.filter((g) => g.official?.division === 'marin-county')).toHaveLength(72);
  });

  it('a failed revision fetch is an error row and nothing else', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/revision/pcal': 503 }) });
    const res = await stepOfficial(rec.ctx, games);
    expect(rec.sources.find((r) => r.kind === 'official-revision-check' && r.scope?.division === 'pcal')).toMatchObject({
      status: 'error', httpStatus: 503,
    });
    expect(res.revisedUpstream.size).toBe(0);
    expect(rec.degraded).toEqual([]);
  });

  it('a bundle that fails validation degrades its divisions with the verbatim reason', async () => {
    breakBundle.league = 'pcal';
    const rec = makeCtx();
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.degradedDivisions]).toEqual(['pcal']);
    expect(rec.degraded).toEqual([
      {
        league: 'pcal', state: 'degraded',
        reason: "The official PCAL schedule file failed validation; league games are identified by MaxPreps' league flag this run.",
        cause: 'official file invalid',
      },
    ]);
    expect(rec.sources.find((r) => r.kind === 'official-schedule' && r.scope?.division === 'pcal')?.status).toBe('error');
    expect(res.games.some((g) => g.official?.division === 'pcal')).toBe(false);
    // The other leagues are untouched.
    expect(res.games.filter((g) => g.official?.division === 'marin-county')).toHaveLength(72);
  });

  it('carries the previous annotations of ONE failed SCVAL grid, per division', async () => {
    const first = await stepOfficial(makeCtx().ctx, games);
    const previous = {
      fetchedAt: '2026-10-01T15:00:00.000Z',
      games: first.games,
      officialFixtures: first.unmatched,
      sources: [],
    } as unknown as Snapshot;
    const rec = makeCtx({ transport: corpusTransport({ 'scval/pdf-text/de-anza': 503 }), previous });
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.carriedDivisions]).toEqual(['de-anza']);
    expect(rec.sources.find((r) => r.scope?.division === 'de-anza')).toMatchObject({
      status: 'stale', carriedFrom: '2026-10-01T15:00:00.000Z', httpStatus: 503,
    });
    expect(rec.sources.find((r) => r.scope?.division === 'el-camino')?.status).toBe('ok');
    const stamp = (gs: Game[], division: string) =>
      gs.filter((g) => g.leagueDivision === division && g.official).map((g) => [g.contestId, g.official!.fixtureId]).sort();
    expect(stamp(res.games, 'de-anza')).toEqual(stamp(first.games, 'de-anza'));
    expect(stamp(res.games, 'el-camino')).toEqual(stamp(first.games, 'el-camino'));
    expect(res.unmatched.filter((f) => f.division === 'de-anza')).toEqual(first.unmatched.filter((f) => f.division === 'de-anza'));
  });

  it('a grid that failed in the previous run too keeps the stamp of when it was last read', async () => {
    const first = await stepOfficial(makeCtx().ctx, games);
    const previous = {
      fetchedAt: '2026-10-01T15:00:00.000Z',
      games: first.games,
      officialFixtures: first.unmatched,
      sources: [
        {
          id: 'scval-pdf', kind: 'official-schedule', scope: { league: 'scval', division: 'de-anza' },
          label: 'De Anza official schedule (PDF)', url: 'https://example.invalid/de-anza.pdf',
          fetchedAt: '2026-10-01T15:00:00.000Z', status: 'stale', carriedFrom: '2026-09-30T15:00:00.000Z',
        },
      ],
    } as unknown as Snapshot;
    const rec = makeCtx({ transport: corpusTransport({ 'scval/pdf-text/de-anza': 503 }), previous });
    await stepOfficial(rec.ctx, games);
    expect(rec.sources.find((r) => r.scope?.division === 'de-anza')).toMatchObject({
      status: 'stale', carriedFrom: '2026-09-30T15:00:00.000Z',
    });
  });

  it('touches only the leagues in the run', async () => {
    const rec = makeCtx({ leagues: ['scval'] });
    const res = await stepOfficial(rec.ctx, games);
    expect(new Set(rec.sources.map((r) => r.scope?.league))).toEqual(new Set(['scval']));
    expect(res.games.some((g) => g.official && g.official.source !== 'scval-pdf')).toBe(false);
  });

  it('--no-official: no request is made, bundled fixtures are still matched', async () => {
    const transport: Transport = { mode: 'fixture', get: vi.fn(async (key: ResourceKey) => { throw new FixtureMissing(key); }) };
    const rec = makeCtx({ transport, official: false });
    const res = await stepOfficial(rec.ctx, games);
    expect(transport.get).not.toHaveBeenCalled();
    expect(res.games.filter((g) => g.official?.source === 'bval-docx')).toHaveLength(60);
    expect(rec.sources.filter((r) => r.status === 'skipped').map((r) => r.kind)).toEqual([
      'official-schedule', 'official-schedule', 'standings-index',
      'official-revision-check', 'official-revision-check', 'official-revision-check', 'official-revision-check', 'official-revision-check',
    ]);
  });
});
