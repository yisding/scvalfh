/**
 * data/<sport>/history-brackets-<season>.json, last season's section brackets. This build's copy is chosen on the
 * literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledHistoryBracketsBasketball from '../../../data/basketball/history-brackets-2025-26.json';
import bundledHistoryBracketsFieldHockey from '../../../data/field-hockey/history-brackets-2025-26.json';
import bundledHistoryBracketsSoccer from '../../../data/soccer/history-brackets-2025-26.json';
import bundledHistoryBracketsValSoccer from '../../../data/val-soccer/history-brackets-2025-26.json';
import bundledHistoryBracketsVolleyball from '../../../data/volleyball/history-brackets-2025-26.json';

export const bundledHistoryBrackets: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledHistoryBracketsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledHistoryBracketsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledHistoryBracketsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledHistoryBracketsSoccer : bundledHistoryBracketsFieldHockey;
