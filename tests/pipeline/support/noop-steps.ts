/**
 * No-op official and si.com steps for the unit pipeline tests (docs/ARCHITECTURE.md, "The pipeline's steps": the pipeline core's own
 * tests may pass no-op steps). They never import steps/official-step.ts or steps/sblive-step.ts.
 */

import type { OfficialStep, PipelineSteps, SbliveStep } from '../../../src/ingest/pipeline/contract';

export const noopOfficial: OfficialStep = async (_ctx, games) => ({
  games,
  unmatched: [],
  degradedDivisions: new Set(),
  revisedUpstream: new Set(),
  carriedDivisions: new Set(),
});

export const noopSblive: SbliveStep = async (_ctx, input) => ({
  games: input.games,
  unmatched: input.unmatched,
  sbliveCrossCheck: undefined,
});

export const NOOP_STEPS: PipelineSteps = { official: noopOfficial, sblive: noopSblive };

/**
 * A stand-in official step for fixtures that need counted BVAL games: every same-division BVAL game
 * whose contestTypes are not 2/4 gets a same-date stamp for its own division. It keeps the guards
 * tests fast and independent of the real matcher (src/ingest/official/match.ts). Test support only.
 */
export const naiveBvalOfficial: OfficialStep = async (_ctx, games) => {
  const { divisionsOf } = await import('../../../src/catalog/leagues/leagues');
  const bval = new Set(divisionsOf('bval').map((d) => d.id));
  return {
    games: games.map((g) => {
      const d = g.leagueDivision;
      const types = [g.contestTypes.home, g.contestTypes.away];
      if (d === null || !bval.has(d) || types.some((t) => t === 2 || t === 4) || !g.home.slug || !g.away.slug) return g;
      return {
        ...g,
        official: {
          scheduledDate: g.dateKey,
          division: d,
          source: 'bval-docx' as const,
          fixtureId: `${d}:${g.dateKey}:${g.away.slug}@${g.home.slug}`,
          pass: 'same-date' as const,
        },
      };
    }),
    unmatched: [],
    degradedDivisions: new Set(),
    revisedUpstream: new Set(),
    carriedDivisions: new Set(),
  };
};
