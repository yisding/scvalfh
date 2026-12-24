/**
 * data/<sport>/sds-brackets-<year>.json, the San Diego Section's brackets entered by hand. This build's copy is
 * chosen on the literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the
 * build (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledSdsBracketsBasketball from '../../../data/basketball/sds-brackets-2026.json';
import bundledSdsBracketsFieldHockey from '../../../data/field-hockey/sds-brackets-2026.json';
import bundledSdsBracketsSoccer from '../../../data/soccer/sds-brackets-2026.json';
import bundledSdsBracketsValSoccer from '../../../data/val-soccer/sds-brackets-2026.json';
import bundledSdsBracketsVolleyball from '../../../data/volleyball/sds-brackets-2026.json';

export const bundledSdsBrackets: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledSdsBracketsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledSdsBracketsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledSdsBracketsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSdsBracketsSoccer : bundledSdsBracketsFieldHockey;
