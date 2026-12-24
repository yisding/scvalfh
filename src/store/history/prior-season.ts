/**
 * The read API for data/field-hockey/prior-season.json — last season's results (DESIGN §20.1). Bundled, because
 * a Worker has no project filesystem (src/store/players/rosters.ts explains), and validated once at module scope
 * against src/domain/history/prior-season-schema.ts, so a bad file fails at import time rather than half-way
 * through a render. Kept apart from src/domain/history/prior-season-schema.ts so scripts/season/fetch-prior-season.ts,
 * which writes the file, never needs a valid one to run — the same split as src/domain/players/rosters-schema.ts /
 * src/store/players/rosters.ts.
 */

import bundledFieldHockey from '../../../data/field-hockey/prior-season.json';
import bundledBasketball from '../../../data/basketball/prior-season.json';
import bundledVolleyball from '../../../data/volleyball/prior-season.json';
import bundledSoccer from '../../../data/soccer/prior-season.json';
import bundledValSoccer from '../../../data/val-soccer/prior-season.json';
import { validateData } from '../../core/schema-primitives';
import { PriorSeasonSchema, type PriorSeason } from '../../domain/history/prior-season-schema';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundled = process.env.SCVAL_SPORT === 'basketball' ? bundledBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSoccer : bundledFieldHockey;

function load(): PriorSeason {
  return validateData('prior-season', PriorSeasonSchema, bundled);
}

const priorSeason = load();

/** Last season's results, as data/field-hockey/prior-season.json holds them. */
export function getPriorSeason(): PriorSeason {
  return priorSeason;
}
