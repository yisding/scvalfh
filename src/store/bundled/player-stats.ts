/**
 * data/<sport>/player-stats.json, the players' box scores and season totals. This build's copy is chosen on the
 * literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledPlayerStatsBasketball from '../../../data/basketball/player-stats.json';
import bundledPlayerStatsFieldHockey from '../../../data/field-hockey/player-stats.json';
import bundledPlayerStatsSoccer from '../../../data/soccer/player-stats.json';
import bundledPlayerStatsValSoccer from '../../../data/val-soccer/player-stats.json';
import bundledPlayerStatsVolleyball from '../../../data/volleyball/player-stats.json';

export const bundledPlayerStats: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledPlayerStatsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledPlayerStatsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledPlayerStatsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledPlayerStatsSoccer : bundledPlayerStatsFieldHockey;
