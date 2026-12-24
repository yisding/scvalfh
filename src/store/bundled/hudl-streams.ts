/**
 * data/<sport>/hudl-streams.json, the Hudl broadcast of each game that has one. This build's copy is chosen on the
 * literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledHudlStreamsBasketball from '../../../data/basketball/hudl-streams.json';
import bundledHudlStreamsFieldHockey from '../../../data/field-hockey/hudl-streams.json';
import bundledHudlStreamsSoccer from '../../../data/soccer/hudl-streams.json';
import bundledHudlStreamsValSoccer from '../../../data/val-soccer/hudl-streams.json';
import bundledHudlStreamsVolleyball from '../../../data/volleyball/hudl-streams.json';

export const bundledHudlStreams: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledHudlStreamsBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledHudlStreamsVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledHudlStreamsValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledHudlStreamsSoccer : bundledHudlStreamsFieldHockey;
