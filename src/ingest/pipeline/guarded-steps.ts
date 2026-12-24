/**
 * The two steps a run is handed rather than built with (07 official, 08 si.com; contract.ts PipelineSteps), run so that
 * neither can fail it. A step records an upstream failure itself; one that THROWS has a bug, and the run logs it and
 * goes on without its contribution: every division classified by official fixtures falls back to contest types (never
 * membership alone) and its league is degraded with a reason, and si.com contributes nothing. A RunAbort still aborts.
 *
 * A step's decisions come with its result: the ones it recorded, else the ones read off the games it returned (a
 * stand-in step keeps the older game-list contract). A step whose games cannot be read as decisions broke that
 * contract, and is treated as one that threw.
 */

import { LEAGUES } from '../../catalog/leagues/leagues';
import type { Game, OfficialFixture } from '../../model/game';
import { decisionsFromOfficialStep } from '../claims/sources/official-claims';
import { decisionsFromSbliveStep, type SbliveStageDecisions } from '../claims/sources/sblive-claims';
import { carryCrossCheck } from '../crosscheck/sblive-crosscheck';
import type { PipelineContext } from './context';
import { RunAbort, type OfficialStep, type OfficialStepResult, type SbliveStep, type SbliveStepResult } from './contract';
import { notAppliedReason } from './steps/official/reasons';

export async function runOfficial(
  ctx: PipelineContext,
  step: OfficialStep,
  games: Game[],
): Promise<OfficialStepResult & { decisions: NonNullable<OfficialStepResult['decisions']> }> {
  try {
    const result = await step(ctx, games);
    return { ...result, decisions: result.decisions ?? decisionsFromOfficialStep(games, result.games) };
  } catch (err) {
    if (err instanceof RunAbort) throw err;
    ctx.warn(`official step failed: ${(err as Error).message}`);
    const degraded = new Set<string>();
    for (const league of LEAGUES) {
      if (league.rules.classification !== 'official-fixtures' || !ctx.leaguesInRun().includes(league.id)) continue;
      for (const d of league.divisions) degraded.add(d.id);
      ctx.leagues.degrade(league.id, 'degraded', notAppliedReason(league), 'official schedule not applied');
    }
    return { games, unmatched: [], degradedDivisions: degraded, revisedUpstream: new Set(), carriedDivisions: new Set(), decisions: new Map() };
  }
}

export async function runSblive(
  ctx: PipelineContext,
  step: SbliveStep,
  games: Game[],
  unmatched: OfficialFixture[],
): Promise<SbliveStepResult & { decisions: SbliveStageDecisions }> {
  try {
    const result = await step(ctx, { games, unmatched });
    return { ...result, decisions: result.decisions ?? decisionsFromSbliveStep(games, result.games) };
  } catch (err) {
    if (err instanceof RunAbort) throw err;
    ctx.warn(`si.com step failed: ${(err as Error).message}`);
    // The previous report, keeping only rows still true of these games (no stale conflict rows).
    const prior = ctx.previous?.sbliveCrossCheck;
    return {
      games,
      unmatched,
      sbliveCrossCheck: prior ? carryCrossCheck(prior, games, []) : undefined,
      decisions: { backfill: new Map(), reconcile: new Map(), created: [] },
    };
  }
}
