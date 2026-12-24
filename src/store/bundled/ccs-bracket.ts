/**
 * data/<sport>/ccs-bracket-<year>.json, the CCS seeds entered by hand. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledCcsBracketBasketball from '../../../data/basketball/ccs-bracket-2026.json';
import bundledCcsBracketFieldHockey from '../../../data/field-hockey/ccs-bracket-2026.json';
import bundledCcsBracketSoccer from '../../../data/soccer/ccs-bracket-2026.json';
import bundledCcsBracketValSoccer from '../../../data/val-soccer/ccs-bracket-2026.json';
import bundledCcsBracketVolleyball from '../../../data/volleyball/ccs-bracket-2026.json';

export const bundledCcsBracket: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledCcsBracketBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledCcsBracketVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledCcsBracketValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledCcsBracketSoccer : bundledCcsBracketFieldHockey;
