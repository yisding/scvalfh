/**
 * Two groups of tiebreak stages, and how many places an unbracketed tournament takes: what both the check of the config
 * (src/catalog/leagues/assert-leagues.ts) and the rules that read it need. Takes no league table, so the check can use it
 * before the table is let out.
 */

import type { DivisionId } from '../../model/ids';
import type { TiebreakStage } from '../../model/standings';
import type { PostseasonConfig } from './config/shape';

/**
 * How many of a division's places an unbracketed tournament takes: its `qualifiersByDivision` entry (the AAA's
 * Division 1 sends six, Division 2 two), else the whole field (`qualifiers`, the EAL's one division).
 */
export function unbracketedQualifiersOf(
  ps: Extract<PostseasonConfig, { kind: 'unbracketed-tournament' }>,
  divisionId: DivisionId,
): number {
  return ps.qualifiersByDivision?.[divisionId] ?? ps.qualifiers;
}

/** Stages the interpreter cannot compute: the teams stay level with the league's citation. */
export const UNCOMPUTABLE_STAGES: ReadonlySet<TiebreakStage> = new Set<TiebreakStage>(['coin-flip', 'ccs-points', 'no-rule', 'coaches-vote', 'set-points', 'second-meeting']);

/** Stages that read the teams placed above or below the tied group. */
export const PLACE_VS_STAGES: ReadonlySet<TiebreakStage> = new Set<TiebreakStage>([
  'record-vs-higher-placed', 'record-vs-lower-placed', 'record-vs-placed',
]);
