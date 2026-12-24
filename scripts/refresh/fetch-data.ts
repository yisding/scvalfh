#!/usr/bin/env tsx
/**
 * The refresh every sport's schedule runs: arguments → context → runPipeline → the snapshot, its meta file and its
 * claims file. src/ingest/pipeline/run.ts lists what happens in between. A run abort exits 1 and writes nothing, so the
 * previous snapshot stays.
 *
 *   pnpm fetch-data                          live: every source of this build's sport
 *   pnpm fetch-data --fixtures <dir>         offline: a manifest-driven corpus (src/ingest/pipeline/corpus.ts)
 *   pnpm fetch-data --help                   every flag (src/ingest/pipeline/cli.ts USAGE)
 *
 * Modules load inside main() so that a config or registry invariant that fails at import (assertLeagues,
 * assertRegistry) is reported as an abort, not a crash.
 */

import { runCliIfMain } from '../lib/cli';

export async function main(argv: readonly string[]): Promise<number> {
  const { ConfigError } = await import('../../src/core/config-error');
  const { RunAbort } = await import('../../src/ingest/pipeline/contract');
  try {
    const { USAGE, parseRunArgs, prepareRun } = await import('../../src/ingest/pipeline/cli');
    const args = parseRunArgs(argv, { cwd: process.cwd(), now: new Date().toISOString() });
    if (args.help) {
      console.log(USAGE);
      return 0;
    }
    const { runPipeline } = await import('../../src/ingest/pipeline/run');
    const { writeOutputs } = await import('../../src/ingest/pipeline/run-files');
    const { claimsPathOf } = await import('../../src/ingest/claims/file');
    const { stepOfficial } = await import('../../src/ingest/pipeline/steps/official-step');
    const { stepSblive } = await import('../../src/ingest/pipeline/steps/sblive-step');
    const { args: resolved, ctx } = prepareRun(args);
    const result = await runPipeline(ctx, { official: stepOfficial, sblive: stepSblive });
    if (result === null) return 0; // out of season: nothing fetched, nothing written
    if (resolved.dryRun) {
      ctx.log('dry run: nothing written');
      return 0;
    }
    const metaPath = writeOutputs(resolved.out, result);
    const rel = (p: string) => p.replace(`${process.cwd()}/`, '');
    ctx.log(`wrote ${rel(resolved.out)}, ${rel(metaPath)} and ${rel(claimsPathOf(resolved.out))}`);
    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (err instanceof RunAbort || err instanceof ConfigError) {
      console.error(`ABORT (previous snapshot kept): ${message}`);
    } else {
      console.error(`FAILED: ${message}`);
    }
    return 1;
  }
}

runCliIfMain(import.meta.url, main);
