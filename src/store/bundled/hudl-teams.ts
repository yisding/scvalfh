/**
 * data/<sport>/hudl-teams.json, each team's own page on Hudl. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledHudlTeamsBasketball from '../../../data/basketball/hudl-teams.json';
import bundledHudlTeamsFieldHockey from '../../../data/field-hockey/hudl-teams.json';
import bundledHudlTeamsSoccer from '../../../data/soccer/hudl-teams.json';
import bundledHudlTeamsValSoccer from '../../../data/val-soccer/hudl-teams.json';
import bundledHudlTeamsVolleyball from '../../../data/volleyball/hudl-teams.json';

export const bundledHudlTeams: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledHudlTeamsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledHudlTeamsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledHudlTeamsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledHudlTeamsSoccer : bundledHudlTeamsFieldHockey;
