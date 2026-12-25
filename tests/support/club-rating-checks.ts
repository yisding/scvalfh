/**
 * The forward-chain test (DESIGN §53.1) over the rated games, for the tests of how well the national club rating predicts
 * (tests/ingest/club-rating/club-rating-*.test.ts). A season's check takes seconds, so each file runs one once.
 */

import { checkRating, type CheckResult } from '../../src/ingest/club-rating/build';
import { readRatedGames, type RatedGame } from '../../src/ingest/club-rating/games';
import { makeResolver, readIdentity } from '../../src/ingest/club-rating/identity';
import { DEFAULT_PARAMS, type RatingParams } from '../../src/ingest/club-rating/params';
import { REPO } from './helpers';

export const games: readonly RatedGame[] = readRatedGames(REPO);
export const identity = readIdentity(REPO);
export const resolver = makeResolver(identity);

const runs = new WeakMap<readonly RatedGame[], Map<string, CheckResult[]>>();

/** A season's check of the margins alone, with some parameters changed or some games left out: for comparing choices. */
export function margins(season: string, change: Partial<RatingParams> = {}, of: readonly RatedGame[] = games): CheckResult[] {
  if (!runs.has(of)) runs.set(of, new Map());
  const done = runs.get(of)!;
  const key = `${season} ${JSON.stringify(change)}`;
  if (!done.has(key)) done.set(key, checkRating(of, identity, season, { ...DEFAULT_PARAMS, ...change }, false));
  return done.get(key)!;
}
