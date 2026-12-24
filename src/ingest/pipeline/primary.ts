/**
 * The pipeline's first stage: the steps that read the build's primary source (src/catalog/sports/shape.ts
 * PrimarySourceId) and start the view from it. Every later stage reads what this one published, whatever the source
 * was.
 *  - 'maxpreps' (every high school build): steps 02-06,
 *    ./steps/{bootstrap,league-meta,reported,schedules,normalize}-step.ts.
 *  - 'teamsideline' (the VAL): the league's own schedule page, ./steps/teamsideline-step.ts.
 */

import { PRIMARY_SOURCE } from '../../catalog/sports/current';
import type { PipelineContext } from './context';
import type { RunState } from './state';
import { stepBootstrap } from './steps/bootstrap-step';
import { stepLeagueMeta } from './steps/league-meta-step';
import { stepNormalize } from './steps/normalize-step';
import { stepReported } from './steps/reported-step';
import { stepSchedules } from './steps/schedules-step';
import { stepTeamsideline } from './steps/teamsideline-step';

export async function runPrimary(ctx: PipelineContext, state: RunState): Promise<void> {
  switch (PRIMARY_SOURCE) {
    case 'maxpreps':
      await stepBootstrap(ctx); // 02
      await stepLeagueMeta(ctx, state); // 03
      await stepReported(ctx, state); // 04
      await stepSchedules(ctx, state); // 05
      stepNormalize(ctx, state); // 06: the view starts from the MaxPreps claims
      return;
    case 'teamsideline':
      await stepTeamsideline(ctx, state); // 02-06: the view starts from the league's own schedule page
      return;
  }
}
