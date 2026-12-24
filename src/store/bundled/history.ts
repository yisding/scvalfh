/**
 * data/<sport>/history-<season>.json, last season's final tables. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledHistoryBasketball from '../../../data/basketball/history-2025-26.json';
import bundledHistoryFieldHockey from '../../../data/field-hockey/history-2025-26.json';
import bundledHistorySoccer from '../../../data/soccer/history-2025-26.json';
import bundledHistoryValSoccer from '../../../data/val-soccer/history-2025-26.json';
import bundledHistoryVolleyball from '../../../data/volleyball/history-2025-26.json';

export const bundledHistory: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledHistoryBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledHistoryVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledHistoryValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledHistorySoccer : bundledHistoryFieldHockey;
