/** Shared test helpers: the offline fixture corpora, the cron run over them, and the synthetic Game builder. */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, vi } from 'vitest';

import { readManifest } from '../../src/ingest/pipeline/corpus';
import { resolveFile, runtimeImports, specifierBase } from './import-graph';
import type { ClubAffiliation, ClubsFile, ClubsView } from '../../src/domain/clubs/clubs-schema';
import { PlayerStatsFileSchema, type PlayerStatsFile } from '../../src/domain/players/player-stats-schema';
import type { TeamRostersFile } from '../../src/domain/players/team-rosters-schema';
import { describeDrift, getRosterDrift } from '../../src/domain/players/roster-drift';
import { loadSnapshot } from '../../src/domain/snapshot/snapshot-load';
import { ScheduleResponseSchema, type ScheduleRow } from '../../src/ingest/sources/maxpreps/payload';
import { TEAMS } from '../../src/catalog/teams/teams';
import type { DivisionId, LeagueId } from '../../src/model/ids';
import type { Snapshot } from '../../src/model/snapshot';

export const REPO = path.resolve(import.meta.dirname, '..', '..');
/** The original SCVAL capture directory (2026-09-29), now also the `scval` corpus (its manifest.json). */
export const FIXTURE_DIR = path.join(REPO, 'tests', 'fixtures', 'maxpreps');
export const CORPUS_ROOT = path.join(REPO, 'tests', 'fixtures', 'corpus');
export const VARIANTS_DIR = path.join(CORPUS_ROOT, 'variants');

export type CorpusName = 'scval' | 'all-2026-10-02' | 'eal-2026-10-04' | 'socal-2026-10-06' | 'volleyball-2026-11-14' | 'val-soccer-2026-11-21';

/**
 * The EAL-only live capture (2026-10-04): the Eastern Athletic League's schedules, standings and si.com scoreboards.
 */
export const EAL_CORPUS: CorpusName = 'eal-2026-10-04';

/**
 * The Southern California live capture (2026-10-06T02:33Z, the evening of Oct 5 Pacific): the Sunset
 * and the San Diego Section's City, North County and Metro conferences, read with `--leagues
 * sunset,city,north-county,metro`, so the five NorCal leagues are "not fetched in this run"
 * (tests/ingest/pipeline/socal.test.ts).
 */
export const SOCAL_CORPUS: CorpusName = 'socal-2026-10-06';

/** The directory of a named corpus (DATA-SOURCES §5.5). */
export function corpusDir(corpus: CorpusName): string {
  return corpus === 'scval' ? FIXTURE_DIR : path.join(CORPUS_ROOT, corpus);
}

/** A variant overlay directory by name (`leland-feed-503`), or a path as given. */
export function variantDir(variant: string): string {
  return variant.includes('/') ? path.resolve(variant) : path.join(VARIANTS_DIR, variant);
}

/** Every captured SCVAL schedule row, exactly as the 15 live requests would return them. */
export function allScheduleRows(): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  for (const file of readdirSync(FIXTURE_DIR).filter((f) => f.startsWith('sched-')).sort()) {
    const raw = JSON.parse(readFileSync(path.join(FIXTURE_DIR, file), 'utf8')) as unknown;
    rows.push(...ScheduleResponseSchema.parse(raw).data);
  }
  return rows;
}

/**
 * Every schedule row of a corpus, feed by feed in registry order (optionally one league's teams
 * only), parsed but otherwise exactly as the live requests return them (TBA rows included).
 */
export function corpusRows(corpus: CorpusName, opts: { league?: LeagueId } = {}): ScheduleRow[] {
  const dir = corpusDir(corpus);
  const manifest = readManifest(dir);
  const rows: ScheduleRow[] = [];
  for (const team of TEAMS) {
    if (opts.league && team.league !== opts.league) continue;
    const file = manifest.files[`maxpreps/schedule/${team.slug}`];
    if (typeof file !== 'string') continue;
    const raw = JSON.parse(readFileSync(path.resolve(dir, file), 'utf8')) as unknown;
    rows.push(...ScheduleResponseSchema.parse(raw).data);
  }
  return rows;
}

/**
 * A raw MaxPreps standings response: 'da' / 'ec' are the 2026-09-29 SCVAL captures; a division id
 * reads the all-2026-10-02 corpus.
 */
export function standingsFixture(which: DivisionId | 'da' | 'ec'): unknown {
  const file =
    which === 'da' || which === 'ec'
      ? path.join(FIXTURE_DIR, `${which}.json`)
      : path.join(corpusDir('all-2026-10-02'), 'maxpreps', 'standings', `${which}.json`);
  return JSON.parse(readFileSync(file, 'utf8')) as unknown;
}

export interface BuildOptions {
  corpus?: CorpusName;
  /** Variant names under tests/fixtures/corpus/variants/, or paths. */
  variants?: readonly string[];
  /** Defaults to the corpus manifest's stamp. */
  fetchedAt?: string;
  extraArgs?: readonly string[];
  /** A snapshot file copied to `--out` before the run, so the run starts from it (readPrevious). */
  previous?: string;
}

export interface CliRun {
  /** The `--out` path (the meta file is beside it). */
  out: string;
  status: number | null;
  stdout: string;
  stderr: string;
  /** stdout + stderr (WARN lines go to stderr). */
  output: string;
}

/** The repo's tsx binary, which runs every TypeScript CLI of scripts/. */
export const TSX = path.join(REPO, 'node_modules', '.bin', 'tsx');

/**
 * Runs a repo script (a path relative to the repo, such as `scripts/refresh/fetch-rosters.ts`) under tsx
 * and returns what it printed. Never throws on a non-zero exit: callers assert on `status`. Only a
 * failure to spawn at all throws.
 */
export function runScript(
  script: string,
  args: readonly string[],
  opts: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Omit<CliRun, 'out'> {
  const res = spawnSync(TSX, [path.resolve(REPO, script), ...args], {
    cwd: opts.cwd ?? REPO,
    env: opts.env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (res.error) throw res.error;
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, output: `${res.stdout}${res.stderr}` };
}

/**
 * Runs the real cron script (`scripts/refresh/fetch-data.ts --fixtures …`) over a corpus into a fresh temp
 * directory and returns what it printed. Never throws on a non-zero exit: callers assert on `status`.
 */
export function runFixtureCli(opts: BuildOptions = {}): CliRun {
  const corpus = opts.corpus ?? 'scval';
  const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-'));
  const out = path.join(dir, 'snapshot.json');
  if (opts.previous) copyFileSync(opts.previous, out);
  const fetchedAt = opts.fetchedAt ?? readManifest(corpusDir(corpus)).fetchedAt;
  const run = runScript('scripts/refresh/fetch-data.ts', [
    '--fixtures',
    corpusDir(corpus),
    ...(opts.variants ?? []).flatMap((v) => ['--variant', variantDir(v)]),
    '--out',
    out,
    '--fetched-at',
    fetchedAt,
    ...(opts.extraArgs ?? []),
  ]);
  return { out, ...run };
}

/**
 * Build a snapshot from a corpus by running the real cron script into a fresh temp directory.
 * Returns the snapshot's path (the meta file is beside it). Throws, with the script's output, when
 * the run exits non-zero. A string argument is the legacy form: the SCVAL corpus at that `fetchedAt`.
 */
export function buildFixtureSnapshot(opts: BuildOptions | string = {}): string {
  const o: BuildOptions = typeof opts === 'string' ? { fetchedAt: opts } : opts;
  const run = runFixtureCli(o);
  if (run.status !== 0) {
    throw new Error(`tests/support/helpers.ts: scripts/refresh/fetch-data.ts exited ${run.status}\n${run.output}`);
  }
  return run.out;
}

// ---------------------------------------------------------------- the cached corpus snapshot

/** Every file under `dir` (recursively) as `path:mtimeMs:size`, sorted. */
function treeStamp(dir: string): string[] {
  // A folder that moved must fail here: an empty stamp would let a changed pipeline reuse a snapshot built by the old
  // one.
  if (!existsSync(dir)) throw new Error(`tests/support/helpers.ts: ${dir} is part of the corpus cache key and does not exist`);
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    const st = statSync(file);
    out.push(`${path.relative(REPO, file)}:${st.mtimeMs}:${st.size}`);
  }
  return out.sort();
}

/** Every file under `dir` (recursively) as `path:sha256`, sorted. */
function treeContentHashes(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    out.push(`${path.relative(REPO, file)}:${contentHash(file)}`);
  }
  return out.sort();
}

function contentHash(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

let pipelineJsonMemo: string[] | null = null;

/**
 * Every `.json` file in the runtime import closure of scripts/refresh/fetch-data.ts (the bracket files, the
 * official fixtures, …), sorted: the data the pipeline bundles rather than reads from the corpus.
 */
function pipelineJsonImports(): string[] {
  if (pipelineJsonMemo) return pipelineJsonMemo;
  const json = new Set<string>();
  const seen = new Set<string>();
  const stack = [path.join(REPO, 'scripts', 'refresh', 'fetch-data.ts')];
  while (stack.length > 0) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith('.json')) {
      json.add(file);
      continue;
    }
    if (!/\.(ts|tsx|js|mjs|jsx)$/.test(file)) continue;
    for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
      const base = specifierBase(spec, file, REPO);
      const target = base === null ? null : resolveFile(base);
      if (target && !seen.has(target)) stack.push(target);
    }
  }
  pipelineJsonMemo = [...json].sort();
  return pipelineJsonMemo;
}

/** The cache key of a corpus run: the corpus name and a hash of everything the run reads. */
function corpusSnapshotKey(corpus: CorpusName, extraArgs: readonly string[]): string {
  const manifest = path.join(corpusDir(corpus), 'manifest.json');
  const hash = createHash('sha256');
  hash.update(readFileSync(manifest));
  hash.update(`\0${JSON.stringify(extraArgs)}\0`);
  for (const line of [
    ...treeStamp(path.join(REPO, 'src')),
    ...treeStamp(path.join(REPO, 'data', 'field-hockey', 'official')),
    ...treeStamp(path.join(corpusDir(corpus))),
  ]) {
    hash.update(`${line}\n`);
  }
  for (const file of [path.join(REPO, 'scripts', 'refresh', 'fetch-data.ts'), path.join(REPO, 'scripts', 'lib', 'cli.ts')]) hash.update(`${file}:${statSync(file).mtimeMs}\n`);
  // Content, not mtimes: the JSON the pipeline imports, the lockfile, and the variant overlays.
  for (const file of [...pipelineJsonImports(), path.join(REPO, 'pnpm-lock.yaml')]) {
    hash.update(`${path.relative(REPO, file)}:${contentHash(file)}\n`);
  }
  for (const line of treeContentHashes(VARIANTS_DIR)) hash.update(`${line}\n`);
  hash.update(`SCVAL_SPORT=${process.env.SCVAL_SPORT ?? ''}\n`);
  return `${corpus}-${hash.digest('hex').slice(0, 16)}`;
}

const corpusSnapshotMemo = new Map<string, string>();

/**
 * The snapshot of a whole corpus run (the real cron script, the corpus's own `fetchedAt`), built once into os.tmpdir()
 * and reused afterwards — by later calls in this process and by later test files and runs. The cache key
 * (corpusSnapshotKey) hashes the manifest, the run's extra flags, the mtimes of src/**, scripts/refresh/fetch-data.ts,
 * scripts/lib/cli.ts and data/field-hockey/official/**, the contents of every JSON file the cron script imports (the
 * bracket files, the official fixtures, …), pnpm-lock.yaml and the corpus variants, and SCVAL_SPORT, so any change to
 * the pipeline, its data or the corpus rebuilds it. A test file that renders against a corpus points src/store/season/
 * at it with `stubCorpusSnapshot(corpus)` below (which stubs SCVAL_SNAPSHOT to this path and resets the module cache)
 * and then dynamically imports src/store/season. The meta file is beside it (`*.meta.json`).
 */
export function corpusSnapshotPath(corpus: CorpusName, opts: { extraArgs?: readonly string[] } = {}): string {
  const extraArgs = [...(opts.extraArgs ?? [])];
  const key = corpusSnapshotKey(corpus, extraArgs);

  const memo = corpusSnapshotMemo.get(key);
  if (memo && existsSync(memo)) return memo;

  const target = path.join(tmpdir(), `scvalfh-corpus-${key}.json`);
  const targetMeta = target.replace(/\.json$/, '.meta.json');
  if (!existsSync(target) || !existsSync(targetMeta)) {
    const built = buildFixtureSnapshot({ corpus, extraArgs });
    // Atomic publish: another test worker may be building the same key concurrently; both
    // results are identical, so whichever rename lands last is fine. The meta file goes first,
    // so a reader that sees the snapshot also sees its meta.
    renameSync(built.replace(/\.json$/, '.meta.json'), targetMeta);
    renameSync(built, target);
  }
  corpusSnapshotMemo.set(key, target);
  return target;
}

/**
 * Write a test-built snapshot to `snapshot.json` in a fresh temp directory (`scvalfh-<label>-…`) and
 * return its path, for a test to point SCVAL_SNAPSHOT at. The object goes through `loadSnapshot`
 * first, as src/store/season/ reads it, so a synthetic snapshot that would not load fails here, at its writer.
 */
export function writeTempSnapshot(snap: Snapshot, label: string): string {
  const file = path.join(mkdtempSync(path.join(tmpdir(), `scvalfh-${label}-`)), 'snapshot.json');
  writeFileSync(file, JSON.stringify(loadSnapshot(snap)));
  return file;
}

/**
 * Build data/field-hockey/player-stats.json from the 2026-10-02 stats captures (the SCVAL teams') by running the
 * real script, and return it; every other team is 'pending'. Tests that assert specific numbers
 * read this, never the committed file, which the scheduled refresh rewrites whenever a coach
 * enters a game.
 */
export function buildFixturePlayerStats(fetchedAt = '2026-10-02T14:00:00.000Z'): PlayerStatsFile {
  const out = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-stats-')), 'player-stats.json');
  const run = runScript('scripts/refresh/fetch-player-stats.ts', [
    '--fixtures',
    FIXTURE_DIR,
    // The captures are SCVAL's; the other leagues' teams come out as 'pending'.
    '--leagues',
    'scval',
    '--out',
    out,
    '--fetched-at',
    fetchedAt,
  ]);
  if (run.status !== 0) {
    throw new Error(`tests/support/helpers.ts: scripts/refresh/fetch-player-stats.ts exited ${run.status}\n${run.output}`);
  }
  return PlayerStatsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')) as unknown);
}

/**
 * Points src/store/season/ at a corpus snapshot for the whole test file: a beforeAll stubs SCVAL_SNAPSHOT
 * with corpusSnapshotPath(corpus) (building it if no cached copy is current) and resets the module
 * registry, and an afterAll restores the variable and resets it again. Call it at the top of the
 * file, before the file's own beforeAll, which then dynamically imports src/store/season/ and its readers.
 */
export function stubCorpusSnapshot(corpus: CorpusName): void {
  stubSnapshotFile(() => corpusSnapshotPath(corpus));
}

/**
 * Field hockey's snapshot of 2026-10-02, frozen: SCVAL's real results of that day (158 games) in a v2 file, with
 * every other league present as registry teams with no league results and a `degraded` health row. It is what the
 * v1 → v2 migration made of the SCVAL-only site's last v1 snapshot, written out once on 2026-12-06, the day the
 * migration was removed; its SCVAL rows are the golden's (tests/domain/snapshot/golden.test.ts, which recomputes them).
 *
 * A stored file of its date, like any committed snapshot: read it through `loadSnapshot` (which brings it up to
 * the current config), or `parseSnapshot` it when a test is about the file as written.
 */
export const GOLDEN_SNAPSHOT = path.join(REPO, 'tests', 'golden', 'snapshot-2026-10-02.json');

/** The frozen 2026-10-02 snapshot as raw JSON, a fresh copy on every call. */
export function readGoldenSnapshot(): Record<string, unknown> {
  return JSON.parse(readFileSync(GOLDEN_SNAPSHOT, 'utf8')) as Record<string, unknown>;
}

/**
 * The field hockey snapshot as the 2026 season ended: data/field-hockey/snapshot.json of 2026-12-06 (fetched
 * 2026-11-28, after the last postseason game), frozen. It holds what only a finished season has (league
 * tournaments, the CCS and San Diego brackets, the Super Regional, crossovers, si.com fills), so a test that needs
 * one of those reads it here and not from the committed snapshot, which a new season empties.
 */
export const FINAL_2026_SNAPSHOT = path.join(REPO, 'tests', 'fixtures', 'field-hockey-2026-final', 'snapshot.json');

/** FINAL_2026_SNAPSHOT as stored (JSON.parse of the file): hand it to loadSnapshot, or read its games as they are. */
export function final2026SnapshotRaw(): unknown {
  return JSON.parse(readFileSync(FINAL_2026_SNAPSHOT, 'utf8')) as unknown;
}

/**
 * stubCorpusSnapshot for FINAL_2026_SNAPSHOT: src/store/season/ serves the finished 2026 season for the whole test
 * file.
 */
export function stubFinal2026Snapshot(): void {
  stubSnapshotFile(() => FINAL_2026_SNAPSHOT);
}

function stubSnapshotFile(file: () => string): void {
  beforeAll(() => {
    vi.stubEnv('SCVAL_SNAPSHOT', file());
    vi.resetModules();
  }, 600_000);
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
}

/**
 * What a call to an overlay loader found wrong: the error it threw, else the roster drift it reported
 * (src/domain/players/roster-drift.ts), one `describeDrift` line each; '' when it loaded clean. A loader leaves a
 * record the roster no longer supports out instead of throwing, so this is how a test sees either kind of refusal.
 */
export function loadProblems(fn: () => unknown): string {
  const before = getRosterDrift().length;
  try {
    fn();
  } catch (err) {
    return (err as Error).message;
  }
  return getRosterDrift().slice(before).map(describeDrift).join('\n');
}

// ---------------------------------------------------------------- another sport's rosters and ties

/**
 * A sport's published squads (data/<sport>/team-rosters.json), read off disk: a run is one sport's build, a test may
 * need another's.
 */
export function publishedRosters(sport: string): TeamRostersFile {
  return JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'team-rosters.json'), 'utf8')) as TeamRostersFile;
}

/**
 * A sport's clubs.json as its pages read it (src/store/clubs/clubs.ts): each membership on its person's varsity row
 * this season, else her JV row, named as that row is; a person on neither, nowhere.
 */
export function clubsViewOf(sport: string): Pick<ClubsView, 'season' | 'clubs' | 'affiliations' | 'jvAffiliations'> {
  const disk = JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'clubs.json'), 'utf8')) as ClubsFile;
  const rosters = publishedRosters(sport);
  const home = (level: 'varsity' | 'jv') => {
    const out = new Map<string, { team: string; name: string }>();
    for (const t of rosters.teams) for (const p of t[level].players) if (p.playerId !== null && !out.has(p.playerId)) out.set(p.playerId, { team: t.slug, name: p.name });
    return out;
  };
  const varsity = home('varsity');
  const jv = home('jv');
  const affiliations: ClubAffiliation[] = [];
  const jvAffiliations: ClubAffiliation[] = [];
  for (const { playerId, name, ...tie } of disk.memberships) {
    void name;
    const row = varsity.get(playerId) ?? jv.get(playerId);
    if (!row) continue;
    (varsity.has(playerId) ? affiliations : jvAffiliations).push({ teamSlug: row.team, playerId, fullName: row.name, ...tie });
  }
  return { season: rosters.season, clubs: disk.clubs, affiliations, jvAffiliations };
}

// ---------------------------------------------------------------- synthetic games

/** The schema-valid synthetic Game builder lives in ./game-builder. */
export { game, type GameSpec } from './game-builder';
