/**
 * The read API for data/<sport>/prior-season.json — last season's results (DESIGN §20.1). Validated once at module
 * scope against src/domain/history/prior-season-schema.ts, so a bad file fails at import time rather than half-way
 * through a render. Kept apart from src/domain/history/prior-season-schema.ts so scripts/season/fetch-prior-season.ts,
 * which writes the file, never needs a valid one to run.
 */

import { bundledPriorSeason } from '../bundled/prior-season';
import { validateData } from '../../core/schema-primitives';
import { PriorSeasonSchema, type PriorSeason } from '../../domain/history/prior-season-schema';

function load(): PriorSeason {
  return validateData('prior-season', PriorSeasonSchema, bundledPriorSeason);
}

const priorSeason = load();

/** Last season's results, as data/<sport>/prior-season.json holds them. */
export function getPriorSeason(): PriorSeason {
  return priorSeason;
}
