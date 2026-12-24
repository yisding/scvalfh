/**
 * This build's ratings: the Elo table and the opponent-adjusted scoring, each computed once per process from the
 * bundled snapshot. The models are src/domain/ratings/; nothing here decides how a game counts.
 */

import type { AdjustedScoring } from '../../domain/ratings/adjusted-scoring';
import { HAS_ADJUSTED_SCORING, computeAdjustedScoring } from '../../domain/ratings/adjusted-scoring';
import { computeRatings, type RatingTable } from '../../domain/ratings/ratings';
import type { TeamId } from '../../model/ids';
import { getPriorSeason } from '../history/prior-season';
import { snapshot } from './snapshot';

let ratings: RatingTable | null = null;

/** The ratings over the bundled snapshot and prior season, computed once per process. */
export function getRatings(): RatingTable {
  ratings ??= computeRatings(snapshot.teams, snapshot.games, getPriorSeason());
  return ratings;
}

let adjusted: ReadonlyMap<TeamId, AdjustedScoring> | null = null;

const NO_ADJUSTED_SCORING: ReadonlyMap<TeamId, AdjustedScoring> = new Map();

/** The adjusted scoring over the bundled snapshot and Elo table, computed once per process; read-only, as it is shared. */
export function getAdjustedScoring(): ReadonlyMap<TeamId, AdjustedScoring> {
  // A sport with no scoring model (HAS_ADJUSTED_SCORING false: basketball) has no adjusted figure for anyone.
  if (!HAS_ADJUSTED_SCORING) return NO_ADJUSTED_SCORING;
  adjusted ??= computeAdjustedScoring(snapshot.teams, snapshot.games, getRatings());
  return adjusted;
}
