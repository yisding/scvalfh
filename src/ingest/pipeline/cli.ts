/**
 * The command line of `pnpm fetch-data` (scripts/refresh/fetch-data.ts): the flags, and what they resolve to, a context
 * ready for `runPipeline`. A corpus sets the defaults a live run takes from the clock and the config: the stamp, the
 * leagues and the previous snapshot. Held by tests/ingest/pipeline/run.test.ts.
 */

import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

import { isLeagueId, LEAGUE_IDS } from '../../catalog/leagues/leagues';
import { DATA_DIR, HAS_MAXPREPS } from '../../catalog/sports/current';
import { localDateKey } from '../../core/dates';
import { claimsPathOf } from '../claims/file';
import { parseFetchedAtFlag, parseLeaguesFlag } from './cli-flags';
import { CONSOLE_SINK, createPipelineContext, PipelineContext, type LogSink } from './context';
import type { RunArgs, Transport } from './contract';
import { loadCorpus, type Corpus } from './corpus';
import { previousClaims, readPrevious } from './run-files';
import { FixtureTransport, LiveTransport, RecordingTransport } from './transport';

export const USAGE = `Usage: pnpm fetch-data [flags]

  --fixtures <dir>             offline: read a manifest-driven corpus instead of the network
  --variant <dir>              apply a variant overlay on top of --fixtures (repeatable)
  --capture <dir>              live: also record every response into a new corpus at <dir>
  --out <path>                 snapshot path (default data/<sport>/snapshot.json; the meta file goes beside it)
  --dry-run                    validate and report, write nothing (captures included)
  --fetched-at <iso>           pin the run's stamp (default: now; the corpus's stamp with --fixtures)
  --force                      run even outside the season window
  --leagues <a,b>              fetch only these leagues; the others are carried forward, frozen
  --accept-regression <a,b>    skip the finals-regression guard for these leagues, this run only
  --discard-previous           start from nothing when the previous snapshot cannot be loaded (a run stops otherwise)
  --no-sblive                  skip si.com
  --sblive-full                also read every si.com team page (manual, never the cron default)
  --no-official                skip the official schedule sources (alias: --no-scval)
  --no-ccs                     skip the CCS calendar and bracket poll
  --no-vnn                     skip the VNN school calendars
  --no-cifss                   skip the cifsshome.org score cross-check`;

export interface ParseOptions {
  cwd: string;
  /** The default `fetchedAt` for a live run (the CLI passes the wall clock; tests pin it). */
  now: string;
}

/**
 * Parses the flags of USAGE. `fetchedAt` is left as '' when not given and the run is offline, so the
 * caller can default it to the corpus's stamp. Throws on an unknown flag or a bad value.
 */
export function parseRunArgs(argv: readonly string[], opts: ParseOptions): RunArgs & { help: boolean } {
  const args: RunArgs & { help: boolean } = {
    fixtures: null,
    variants: [],
    capture: null,
    out: path.join(opts.cwd, DATA_DIR, 'snapshot.json'),
    dryRun: false,
    fetchedAt: '',
    force: false,
    leagues: null,
    acceptRegression: [],
    discardPrevious: false,
    // si.com and cifsshome.org cover high schools only: a build MaxPreps does not carry (the VAL's middle schools)
    // reads neither, whatever the flags say (below).
    sblive: HAS_MAXPREPS,
    sbliveFull: false,
    official: true,
    ccs: true,
    vnn: true,
    cifss: HAS_MAXPREPS,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = (): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new Error(`${arg} needs a value`);
      i += 1;
      return v;
    };
    switch (arg) {
      case '--fixtures': args.fixtures = path.resolve(opts.cwd, next()); break;
      case '--variant': args.variants.push(path.resolve(opts.cwd, next())); break;
      case '--capture': args.capture = path.resolve(opts.cwd, next()); break;
      case '--out': args.out = path.resolve(opts.cwd, next()); break;
      case '--dry-run': args.dryRun = true; break;
      case '--fetched-at': args.fetchedAt = parseFetchedAtFlag(next(), arg); break;
      case '--force': args.force = true; break;
      case '--leagues': args.leagues = parseLeaguesFlag(next(), arg); break;
      case '--accept-regression': args.acceptRegression.push(...parseLeaguesFlag(next(), arg)); break;
      case '--discard-previous': args.discardPrevious = true; break;
      case '--no-sblive': args.sblive = false; break;
      case '--sblive-full': args.sbliveFull = true; break;
      case '--no-official':
      case '--no-scval': args.official = false; break;
      case '--no-ccs': args.ccs = false; break;
      case '--no-vnn': args.vnn = false; break;
      case '--no-cifss': args.cifss = false; break;
      case '--help':
      case '-h': args.help = true; break;
      default: throw new Error(`unknown flag: ${arg}`);
    }
  }
  if (!HAS_MAXPREPS) {
    args.sblive = false;
    args.sbliveFull = false;
    args.cifss = false;
  }
  if (args.variants.length > 0 && args.fixtures === null) throw new Error('--variant needs --fixtures');
  if (args.capture !== null && args.fixtures !== null) throw new Error('--capture records a live run; it cannot be combined with --fixtures');
  if (args.fetchedAt === '' && args.fixtures === null) args.fetchedAt = opts.now;
  return args;
}

export interface PreparedRun {
  args: RunArgs;
  corpus: Corpus | null;
  /** The file the previous snapshot was read from (null: none). */
  previousFile: string | null;
  ctx: PipelineContext;
}

/**
 * Resolves the transport, the previous snapshot and the defaults that depend on the corpus, and
 * builds the context. A corpus's (or variant's) `previous` snapshot is copied to `--out` first so
 * the run starts from it (on a dry run it is read in place and nothing is written). A dry run
 * records no --capture corpus either, as fetch-rosters and fetch-player-stats do.
 */
export function prepareRun(raw: RunArgs, sink: LogSink = CONSOLE_SINK, live?: () => Transport): PreparedRun {
  const args: RunArgs = { ...raw, variants: [...raw.variants], acceptRegression: [...raw.acceptRegression] };
  let corpus: Corpus | null = null;
  let transport: Transport;
  if (args.fixtures !== null) {
    corpus = loadCorpus(args.fixtures, args.variants);
    if (args.fetchedAt === '') args.fetchedAt = corpus.fetchedAt;
    if (args.leagues === null) args.leagues = corpus.leagues.filter((id) => isLeagueId(id));
    transport = new FixtureTransport(corpus);
  } else {
    const inner = live ? live() : new LiveTransport({ onLog: (line) => sink.log(line) });
    transport =
      args.capture !== null && !args.dryRun
        ? new RecordingTransport(inner, args.capture, {
            id: `capture-${localDateKey(args.fetchedAt)}`,
            fetchedAt: args.fetchedAt,
            leagues: args.leagues ?? [...LEAGUE_IDS],
          })
        : inner;
  }

  let previousFile: string | null = args.out;
  // The claims file written beside the previous snapshot; null: none goes with it.
  let claimsFile: string | null = claimsPathOf(args.out);
  if (corpus?.previous) {
    if (args.dryRun) {
      previousFile = corpus.previous;
      claimsFile = corpus.previousClaims;
    } else {
      mkdirSync(path.dirname(args.out), { recursive: true });
      copyFileSync(corpus.previous, args.out);
      sink.log(`previous: started from ${path.relative(process.cwd(), corpus.previous)} (copied to ${path.relative(process.cwd(), args.out)})`);
      // A claims file already beside --out was written beside another snapshot: it goes, or the corpus's own replaces it.
      if (corpus.previousClaims) copyFileSync(corpus.previousClaims, claimsFile);
      else rmSync(claimsFile, { force: true });
    }
  }
  const previous = previousFile ? readPrevious(previousFile, sink, args.discardPrevious) : null;
  const claims = previous ? previousClaims(claimsFile, previous, sink) : null;
  const ctx = createPipelineContext({ args, transport, previous, sink, claims });
  return { args, corpus, previousFile: previous ? previousFile : null, ctx };
}
