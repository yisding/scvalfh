#!/usr/bin/env tsx
/**
 * The cron entry point (SPEC §7.12): a thin CLI over lib/pipeline/ — parse args → RunContext →
 * runPipeline → write outputs (the snapshot, its meta file and the claims file beside them). A run abort (RunAbort) exits 1 and writes nothing, so the previous
 * snapshot stays.
 *
 *   pnpm fetch-data                          live: the 131-request MaxPreps sweep (1 bootstrap + 14 league
 *                                            metas + 14 standings + 102 schedules, ≤3 concurrent, ≥500 ms
 *                                            apart; the San Diego Valley division and the Southern Section
 *                                            independents have no MaxPreps table and are not requested) plus the official, si.com, VNN and
 *                                            CCS sources
 *   pnpm fetch-data --fixtures <dir>         offline: a manifest-driven corpus (src/ingest/pipeline/corpus.ts)
 *   pnpm fetch-data --variant <dir>          … with a variant overlay (repeatable)
 *   pnpm fetch-data --capture <dir>          live, recording every response into a new corpus
 *   pnpm fetch-data --leagues scval,bval     fetch only these; the others are carried forward, frozen
 *   pnpm fetch-data --accept-regression bval skip the finals-regression guard for BVAL this run
 *   pnpm fetch-data --out <path> · --dry-run · --fetched-at <iso> · --force
 *   pnpm fetch-data --no-sblive · --sblive-full · --no-official (alias --no-scval) · --no-ccs · --no-vnn ·
 *                                            --no-cifss
 *
 * Modules load inside main() so that a config or registry invariant failing at import
 * (assertLeagues / assertRegistry, a ConfigError) is reported as an abort, not a crash.
 */

import { runCliIfMain } from '../lib/cli';

export async function main(argv: readonly string[]): Promise<number> {
  const { ConfigError } = await import('../../src/core/config-error');
  const { RunAbort } = await import('../../src/ingest/pipeline/contract');
  try {
    const run = await import('../../src/ingest/pipeline/run');
    const args = run.parseRunArgs(argv, { cwd: process.cwd(), now: new Date().toISOString() });
    if (args.help) {
      console.log(run.USAGE);
      return 0;
    }
    const { claimsPathOf } = await import('../../src/ingest/claims/file');
    const { stepOfficial } = await import('../../src/ingest/pipeline/steps/official-step');
    const { stepSblive } = await import('../../src/ingest/pipeline/steps/sblive-step');
    const { args: resolved, ctx } = run.prepareRun(args);
    const result = await run.runPipeline(ctx, { official: stepOfficial, sblive: stepSblive });
    if (result === null) return 0; // out of season: nothing fetched, nothing written
    if (resolved.dryRun) {
      ctx.log('dry run: nothing written');
      return 0;
    }
    const metaPath = run.writeOutputs(resolved.out, result);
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
