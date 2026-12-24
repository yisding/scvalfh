/**
 * data/<sport>/freshman.json, every school's freshman games: basketball's and soccer's, and null in every other
 * build. This build's copy is chosen on the literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other
 * sport's file is in the build (tests/architecture/sport-choices.test.ts). The module that imports this checks the
 * file.
 */
import bundledFreshmanBasketball from '../../../data/basketball/freshman.json';
import bundledFreshmanSoccer from '../../../data/soccer/freshman.json';

export const bundledFreshman: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledFreshmanBasketball : process.env.SCVAL_SPORT === 'soccer' ? bundledFreshmanSoccer : null;
