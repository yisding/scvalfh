/**
 * data/<sport>/clubs.json, the clubs and the players tied to them. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledClubsBasketball from '../../../data/basketball/clubs.json';
import bundledClubsFieldHockey from '../../../data/field-hockey/clubs.json';
import bundledClubsSoccer from '../../../data/soccer/clubs.json';
import bundledClubsValSoccer from '../../../data/val-soccer/clubs.json';
import bundledClubsVolleyball from '../../../data/volleyball/clubs.json';

export const bundledClubs: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledClubsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledClubsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledClubsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledClubsSoccer : bundledClubsFieldHockey;
