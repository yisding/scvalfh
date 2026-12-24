/**
 * The fetch-data command line and the files beside a run (src/ingest/pipeline/cli.ts, run-files.ts): the flags, the
 * previous snapshot a run starts from, and the output files.
 */

import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { LEAGUES } from '../../../src/catalog/leagues/leagues';
import { RunAbort, resourcePath, type SnapshotMeta, type Transport } from '../../../src/ingest/pipeline/contract';
import { SILENT_SINK } from '../../../src/ingest/pipeline/context';
import { runPipeline } from '../../../src/ingest/pipeline/run';
import { metaPathOf, readPrevious, writeOutputs } from '../../../src/ingest/pipeline/run-files';
import { parseRunArgs, prepareRun } from '../../../src/ingest/pipeline/cli';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import { stableStringify } from '../../../src/core/stable-json';
import { FETCHABLE_TEAMS, TEAMS } from '../../../src/catalog/teams/teams';
import type { Snapshot } from '../../../src/model/snapshot';
import { GOLDEN_SNAPSHOT, REPO, corpusDir, final2026SnapshotRaw, variantDir } from '../../support/helpers';
import { NOOP_STEPS } from '../../pipeline/support/noop-steps';
import { runCorpus } from '../../pipeline/support/run-corpus';

const opts = { cwd: REPO, now: '2026-10-02T15:00:00.000Z' };
/** The four Southern California leagues: in no NorCal corpus, so frozen "not fetched in this run". */
const SOCAL_FROZEN: Array<[string, string]> = ['sunset', 'city', 'north-county', 'metro', 'independents'].map((id) => [id, 'frozen']);
const tmpOut = () => path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-out-')), 'snapshot.json');

describe('parseRunArgs (§7.12 flags)', () => {
  it('parses every flag', () => {
    const a = parseRunArgs(
      [
        '--fixtures', 'tests/fixtures/maxpreps', '--variant', 'v1', '--variant', 'v2', '--out', 'x/s.json', '--dry-run',
        '--fetched-at', '2026-10-02T15:00:00.000Z', '--force', '--leagues', 'bval,scval', '--accept-regression', 'bval',
        '--accept-regression', 'pcal,mcal', '--no-sblive', '--sblive-full', '--no-scval', '--no-ccs', '--no-vnn', '--no-cifss',
      ],
      opts,
    );
    expect(a).toMatchObject({
      fixtures: path.join(REPO, 'tests/fixtures/maxpreps'),
      variants: [path.join(REPO, 'v1'), path.join(REPO, 'v2')],
      out: path.join(REPO, 'x/s.json'),
      dryRun: true,
      fetchedAt: '2026-10-02T15:00:00.000Z',
      force: true,
      leagues: ['bval', 'scval'],
      acceptRegression: ['bval', 'pcal', 'mcal'],
      sblive: false,
      sbliveFull: true,
      official: false,
      ccs: false,
      vnn: false,
      cifss: false,
      capture: null,
    });
    expect(parseRunArgs(['--no-official'], opts).official).toBe(false);
  });

  it('defaults: live run stamped now, data/field-hockey/snapshot.json, every source on; offline leaves the stamp to the corpus', () => {
    const live = parseRunArgs([], opts);
    expect(live).toMatchObject({ fixtures: null, fetchedAt: '2026-10-02T15:00:00.000Z', leagues: null, sblive: true, official: true });
    expect(live.out).toBe(path.join(REPO, 'data', 'field-hockey', 'snapshot.json'));
    expect(parseRunArgs(['--fixtures', 'x'], opts).fetchedAt).toBe('');
  });

  it('refuses unknown flags, unknown leagues and incompatible combinations', () => {
    expect(() => parseRunArgs(['--nope'], opts)).toThrow('unknown flag: --nope');
    expect(() => parseRunArgs(['--leagues', 'scval,ccs'], opts)).toThrow(/unknown league ccs/);
    expect(() => parseRunArgs(['--variant', 'v'], opts)).toThrow(/--variant needs --fixtures/);
    expect(() => parseRunArgs(['--fixtures', 'x', '--capture', 'y'], opts)).toThrow(/cannot be combined/);
    expect(() => parseRunArgs(['--fetched-at', 'yesterday'], opts)).toThrow(/not an ISO timestamp/);
    expect(() => parseRunArgs(['--out'], opts)).toThrow(/needs a value/);
  });
});

describe('prepareRun and the outputs', () => {
  it('copies a variant’s previous snapshot to --out and starts from it (read in place on a dry run)', () => {
    const out = tmpOut();
    const args = parseRunArgs(['--fixtures', corpusDir('all-2026-10-02'), '--variant', variantDir('finals-regression'), '--out', out], opts);
    const prepared = prepareRun(args, SILENT_SINK);
    const shipped = path.join(variantDir('finals-regression'), 'previous-snapshot.json');
    expect(readFileSync(out, 'utf8')).toBe(readFileSync(shipped, 'utf8'));
    expect(prepared.ctx.previous?.fetchedAt).toBe('2026-10-02T03:00:00.000Z');
    expect(prepared.args.fetchedAt).toBe('2026-10-02T15:00:00.000Z');
    expect(prepared.args.leagues).toEqual(['scval', 'bval', 'pcal', 'mcal']);

    const dryOut = tmpOut();
    const dry = prepareRun({ ...args, out: dryOut, dryRun: true }, SILENT_SINK);
    expect(existsSync(dryOut)).toBe(false);
    expect(dry.previousFile).toBe(shipped);
  });

  it('a dry run records no --capture corpus; a real run does', () => {
    const live = (): Transport => ({ mode: 'live', get: async () => ({ url: '', httpStatus: 200, body: '' }) });
    const capture = path.join(tmpOut(), '..', 'capture');
    const dry = prepareRun(parseRunArgs(['--capture', capture, '--out', tmpOut(), '--dry-run'], opts), SILENT_SINK, live);
    expect(dry.ctx.transport.mode).toBe('live');
    expect(existsSync(capture)).toBe(false);
    const wet = prepareRun(parseRunArgs(['--capture', capture, '--out', tmpOut()], opts), SILENT_SINK, live);
    expect(wet.ctx.transport.mode).toBe('recording');
    expect(existsSync(capture)).toBe(true);
  });

  it('reads the previous snapshot through loadSnapshot (an older file, brought up to the current config)', () => {
    const args = parseRunArgs(['--fixtures', corpusDir('scval'), '--out', GOLDEN_SNAPSHOT, '--dry-run'], opts);
    const prepared = prepareRun(args, SILENT_SINK);
    expect(prepared.ctx.previous?.schemaVersion).toBe(2);
    // The 2026-10-02 file has no game URLs; loadSnapshot adds them, so this is the loaded file and not the raw one.
    expect(prepared.ctx.previous?.games.every((g) => typeof g.slug === 'string')).toBe(true);
    expect(prepared.ctx.previous?.teams.length).toBe(TEAMS.length);
    expect(prepared.ctx.previous?.season.leagues.map((l) => l.id)).toEqual(LEAGUES.map((l) => l.id));
  });

  it('writes stable JSON and the meta file beside it, with per-league rows and the commit summary', async () => {
    const args = parseRunArgs(['--fixtures', corpusDir('all-2026-10-02'), '--out', tmpOut()], opts);
    const prepared = prepareRun(args, SILENT_SINK);
    const result = await runPipeline(prepared.ctx, NOOP_STEPS);
    if (!result) throw new Error('no result');
    const metaPath = writeOutputs(args.out, result);
    expect(metaPath).toBe(metaPathOf(args.out));
    const text = readFileSync(args.out, 'utf8');
    expect(text.endsWith('\n')).toBe(true);
    const snapshot: Snapshot = loadSnapshot(JSON.parse(text) as unknown);
    expect(snapshot.schemaVersion).toBe(2);
    expect(text).toBe(stableStringify(snapshot));
    const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as SnapshotMeta;
    expect(meta.fetchedAt).toBe('2026-10-02T15:00:00.000Z');
    expect(meta.today).toBe('2026-10-02');
    expect(meta.commitSummary).toMatch(
      /^SCVAL \+\d+ finals · BVAL \+\d+ · PCAL \+\d+ · MCAL \+\d+ · EAL frozen \(not fetched\) · Sunset frozen \(not fetched\) · City frozen \(not fetched\) · North frozen \(not fetched\) · Metro frozen \(not fetched\) · LA frozen \(not fetched\)$/,
    );
    expect(meta.leagues.map((l) => [l.id, l.state])).toEqual([
      ['scval', 'fresh'],
      ['bval', 'fresh'],
      ['pcal', 'fresh'],
      ['mcal', 'fresh'],
      ['eal', 'frozen'],
      ...SOCAL_FROZEN,
    ]);
    expect(meta.requests).toEqual({ maxpreps: 56, sblive: 0, official: 0 });
    expect(typeof meta.contentHash).toBe('string');
  });

  it('never requests a resource of a league outside the run', async () => {
    const seen: string[] = [];
    await runCorpus({
      extraArgs: ['--leagues', 'pcal'],
      wrap: (t) => ({ mode: t.mode, get: async (key) => (seen.push(resourcePath(key)), t.get(key)) }),
    });
    expect(seen.filter((p) => p.startsWith('maxpreps/'))).toEqual([
      'maxpreps/bootstrap',
      'maxpreps/league-meta/pcal',
      'maxpreps/standings/pcal',
      ...FETCHABLE_TEAMS.filter((t) => t.league === 'pcal').map((t) => `maxpreps/schedule/${t.slug}`),
    ]);
  });
});

describe('readPrevious', () => {
  /** A snapshot file as a run wrote it: the 2026 season's last (tests/fixtures/field-hockey-2026-final, frozen). */
  const written = () => final2026SnapshotRaw() as Snapshot;

  it('carries a snapshot written under an earlier classification rule instead of starting from nothing (DESIGN §24.11)', () => {
    // The file as the flag-based Sunset wrote it: its countsFor no longer match the rule.
    const stale = written();
    stale.games = stale.games.map((g) => (g.leagueDivision === 'sunset' ? { ...g, countsFor: g.isLeague ? 'sunset' : null } : g));
    const file = tmpOut();
    writeFileSync(file, JSON.stringify(stale), 'utf8');
    const warns: string[] = [];
    const previous = readPrevious(file, { log: () => {}, warn: (line) => warns.push(line) });
    expect(warns).toEqual([]);
    expect(previous).not.toBeNull();
    // As the current rule counts them (the file may itself predate a rule; loadSnapshot reclassifies it).
    const current = loadSnapshot(written()).games.filter((g) => g.countsFor === 'sunset');
    expect(current.length).toBeGreaterThan(0);
    expect(previous!.games.filter((g) => g.countsFor === 'sunset')).toHaveLength(current.length);
  });

  it('stops the run for a file of this season that no upgrade can load', () => {
    const file = tmpOut();
    writeFileSync(file, JSON.stringify({ ...written(), teams: [] }), 'utf8');
    const warns: string[] = [];
    const read = () => readPrevious(file, { log: () => {}, warn: (line) => warns.push(line) });
    expect(read).toThrow(RunAbort);
    expect(read).toThrow(/^previous snapshot .* could not be loaded: .*--discard-previous/);
    expect(warns).toEqual([]);
  });

  it('stops the run for a file that is not JSON', () => {
    const file = tmpOut();
    writeFileSync(file, '{"schemaVersion": 2, "games": [', 'utf8');
    expect(() => readPrevious(file, SILENT_SINK)).toThrow(RunAbort);
  });

  it('with --discard-previous, warns and starts from nothing instead', () => {
    const file = tmpOut();
    writeFileSync(file, JSON.stringify({ ...written(), teams: [] }), 'utf8');
    const warns: string[] = [];
    expect(readPrevious(file, { log: () => {}, warn: (line) => warns.push(line) }, true)).toBeNull();
    expect(warns).toHaveLength(1);
    expect(warns[0]).toMatch(/^WARN previous snapshot .* could not be loaded and --discard-previous was given, so nothing is carried: /);
    expect(parseRunArgs(['--discard-previous'], opts).discardPrevious).toBe(true);
    expect(parseRunArgs([], opts).discardPrevious).toBe(false);
  });

  it('starts from nothing, with no warning, when the file is another season\'s', () => {
    // The first run after a season object changes finds the finished season's snapshot at --out.
    const last = written();
    const file = tmpOut();
    writeFileSync(file, JSON.stringify({ ...last, season: { ...last.season, year: '25-26' } }), 'utf8');
    const lines: string[] = [];
    const warns: string[] = [];
    expect(readPrevious(file, { log: (line) => lines.push(line), warn: (line) => warns.push(line) })).toBeNull();
    expect(warns).toEqual([]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^previous: .* is the 25-26 season's and this run is 26-27's, so it starts from nothing$/);
    // Loadable or not: a file of another season is never this run's to repair.
    writeFileSync(file, JSON.stringify({ ...last, teams: [], season: { ...last.season, year: '25-26' } }), 'utf8');
    expect(readPrevious(file, SILENT_SINK)).toBeNull();
  });
});
