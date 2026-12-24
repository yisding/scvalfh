/**
 * data/<sport>/player-index.json, the recruiting pages of the people on this sport's rosters, by person. This
 * build's copy is chosen on the literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's
 * file is in the build (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledPlayerIndexBasketball from '../../../data/basketball/player-index.json';
import bundledPlayerIndexFieldHockey from '../../../data/field-hockey/player-index.json';
import bundledPlayerIndexSoccer from '../../../data/soccer/player-index.json';
import bundledPlayerIndexValSoccer from '../../../data/val-soccer/player-index.json';
import bundledPlayerIndexVolleyball from '../../../data/volleyball/player-index.json';

export const bundledPlayerIndex: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledPlayerIndexBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledPlayerIndexVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledPlayerIndexValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledPlayerIndexSoccer : bundledPlayerIndexFieldHockey;
