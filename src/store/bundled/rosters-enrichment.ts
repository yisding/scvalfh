/**
 * data/<sport>/rosters-enrichment.json, what other pages say of a team and its players. This build's copy is chosen
 * on the literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledRostersEnrichmentBasketball from '../../../data/basketball/rosters-enrichment.json';
import bundledRostersEnrichmentFieldHockey from '../../../data/field-hockey/rosters-enrichment.json';
import bundledRostersEnrichmentSoccer from '../../../data/soccer/rosters-enrichment.json';
import bundledRostersEnrichmentValSoccer from '../../../data/val-soccer/rosters-enrichment.json';
import bundledRostersEnrichmentVolleyball from '../../../data/volleyball/rosters-enrichment.json';

export const bundledRostersEnrichment: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledRostersEnrichmentBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledRostersEnrichmentVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledRostersEnrichmentValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledRostersEnrichmentSoccer : bundledRostersEnrichmentFieldHockey;
