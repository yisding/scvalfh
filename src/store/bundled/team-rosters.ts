/**
 * data/<sport>/team-rosters.json, who is on each varsity and JV squad. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledTeamRostersBasketball from '../../../data/basketball/team-rosters.json';
import bundledTeamRostersFieldHockey from '../../../data/field-hockey/team-rosters.json';
import bundledTeamRostersSoccer from '../../../data/soccer/team-rosters.json';
import bundledTeamRostersValSoccer from '../../../data/val-soccer/team-rosters.json';
import bundledTeamRostersVolleyball from '../../../data/volleyball/team-rosters.json';

export const bundledTeamRosters: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledTeamRostersBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledTeamRostersVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledTeamRostersValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledTeamRostersSoccer : bundledTeamRostersFieldHockey;
