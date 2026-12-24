/**
 * What a freshman file (data/<sport>/freshman.json) may hold: the JV file's shape
 * (src/domain/levels/level-file-schema.ts), read from MaxPreps alone. src/store/levels/freshman.ts reads it, and
 * ./level-rows.ts says which of its rows the site lists.
 */

import { FRESHMAN_SPORT_SEASON_ID } from '../../catalog/sports/current-season';
import { JvFileSchema, type JvFile } from './level-file-schema';

/** The freshman file: the JV file's shape, read from MaxPreps alone, with this build's freshman season id. */
export const FreshmanFileSchema = JvFileSchema.refine((f) => f.sblive.length === 0, 'a freshman file holds no si.com rows')
  .refine((f) => f.teams.every((t) => t.sblive.status === 'unavailable'), 'si.com is unavailable for every freshman team')
  .refine((f) => f.sportSeasonId === FRESHMAN_SPORT_SEASON_ID, "the file was not read with this build's freshman season id");

export type FreshmanFile = JvFile;
