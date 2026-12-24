/**
 * data/<sport>/jv.json, every school's JV games. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledJvBasketball from '../../../data/basketball/jv.json';
import bundledJvFieldHockey from '../../../data/field-hockey/jv.json';
import bundledJvSoccer from '../../../data/soccer/jv.json';
import bundledJvValSoccer from '../../../data/val-soccer/jv.json';
import bundledJvVolleyball from '../../../data/volleyball/jv.json';

export const bundledJv: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledJvBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledJvVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledJvValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledJvSoccer : bundledJvFieldHockey;
