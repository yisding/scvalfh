/**
 * data/<sport>/instagram.json, the teams' and clubs' Instagram accounts. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledInstagramBasketball from '../../../data/basketball/instagram.json';
import bundledInstagramFieldHockey from '../../../data/field-hockey/instagram.json';
import bundledInstagramSoccer from '../../../data/soccer/instagram.json';
import bundledInstagramValSoccer from '../../../data/val-soccer/instagram.json';
import bundledInstagramVolleyball from '../../../data/volleyball/instagram.json';

export const bundledInstagram: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledInstagramBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledInstagramVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledInstagramValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledInstagramSoccer : bundledInstagramFieldHockey;
