/**
 * data/<sport>/prior-season.json, each team's results last season. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledPriorSeasonBasketball from '../../../data/basketball/prior-season.json';
import bundledPriorSeasonFieldHockey from '../../../data/field-hockey/prior-season.json';
import bundledPriorSeasonSoccer from '../../../data/soccer/prior-season.json';
import bundledPriorSeasonValSoccer from '../../../data/val-soccer/prior-season.json';
import bundledPriorSeasonVolleyball from '../../../data/volleyball/prior-season.json';

export const bundledPriorSeason: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledPriorSeasonBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledPriorSeasonVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledPriorSeasonValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledPriorSeasonSoccer : bundledPriorSeasonFieldHockey;
