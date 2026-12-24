/**
 * Every sport's registry seeds, whatever the build's sport is: the source of src/catalog/schools/other-sport-slugs.ts
 * (scripts/season/build-other-sport-slugs.ts writes it, tests/scripts/other-sport-slugs.test.ts holds it to this) and of the tests
 * that compare registries across sports.
 *
 * No page imports this module: a build bundles what its pages import, and this would put all five sports'
 * registries in every sport's Worker (scripts/bundler/fold-by-sport.ts keeps each build's own registry to its sport).
 * tests/scripts/other-sport-slugs.test.ts holds that too.
 */

import { BVAL_SEEDS } from './registry/field-hockey/bval';
import { CITY_SEEDS } from './registry/field-hockey/city';
import { EAL_SEEDS } from './registry/field-hockey/eal';
import { INDEPENDENTS_SEEDS } from './registry/field-hockey/independents';
import { MCAL_SEEDS } from './registry/field-hockey/mcal';
import { METRO_SEEDS } from './registry/field-hockey/metro';
import { NORTH_COUNTY_SEEDS } from './registry/field-hockey/north-county';
import { PCAL_SEEDS } from './registry/field-hockey/pcal';
import { SCVAL_SEEDS } from './registry/field-hockey/scval';
import { SUNSET_SEEDS } from './registry/field-hockey/sunset';
import { BVAL_BASKETBALL_SEEDS } from './registry/basketball/bval';
import { PAL_BASKETBALL_SEEDS } from './registry/basketball/pal';
import { PCAL_BASKETBALL_SEEDS } from './registry/basketball/pcal';
import { AAA_BASKETBALL_SEEDS } from './registry/basketball/aaa';
import { CCS_INDEPENDENTS_BASKETBALL_SEEDS } from './registry/basketball/independents';
import { PSAL_BASKETBALL_SEEDS } from './registry/basketball/psal';
import { SCCAL_BASKETBALL_SEEDS } from './registry/basketball/sccal';
import { SCVAL_BASKETBALL_SEEDS } from './registry/basketball/scval';
import { WBAL_BASKETBALL_SEEDS } from './registry/basketball/wbal';
import { WCAL_BASKETBALL_SEEDS } from './registry/basketball/wcal';
import { BVAL_SOCCER_SEEDS } from './registry/soccer/bval';
import { CCS_INDEPENDENTS_SOCCER_SEEDS } from './registry/soccer/independents';
import { PAL_SOCCER_SEEDS } from './registry/soccer/pal';
import { PCAL_SOCCER_SEEDS } from './registry/soccer/pcal';
import { AAA_SOCCER_SEEDS } from './registry/soccer/aaa';
import { PSAL_SOCCER_SEEDS } from './registry/soccer/psal';
import { SCCAL_SOCCER_SEEDS } from './registry/soccer/sccal';
import { SCVAL_SOCCER_SEEDS } from './registry/soccer/scval';
import { WBAL_SOCCER_SEEDS } from './registry/soccer/wbal';
import { WCAL_SOCCER_SEEDS } from './registry/soccer/wcal';
import { AAA_VOLLEYBALL_SEEDS } from './registry/volleyball/aaa';
import { BVAL_VOLLEYBALL_SEEDS } from './registry/volleyball/bval';
import { CCS_INDEPENDENTS_VOLLEYBALL_SEEDS } from './registry/volleyball/independents';
import { PAL_VOLLEYBALL_SEEDS } from './registry/volleyball/pal';
import { PCAL_VOLLEYBALL_SEEDS } from './registry/volleyball/pcal';
import { PSAL_VOLLEYBALL_SEEDS } from './registry/volleyball/psal';
import { SCCAL_VOLLEYBALL_SEEDS } from './registry/volleyball/sccal';
import { SCVAL_VOLLEYBALL_SEEDS } from './registry/volleyball/scval';
import { WBAL_VOLLEYBALL_SEEDS } from './registry/volleyball/wbal';
import { WCAL_VOLLEYBALL_SEEDS } from './registry/volleyball/wcal';
import type { Seed } from './registry/seed';
import { VAL_SOCCER_SEEDS } from './registry/val-soccer/val';
import type { SportId } from '../sports/current';

/** Every sport's registry seeds, whatever this build's sport is. */
export const SEEDS_BY_SPORT: Readonly<Record<SportId, readonly Seed[]>> = {
  'field-hockey': [
    ...SCVAL_SEEDS,
    ...BVAL_SEEDS,
    ...PCAL_SEEDS,
    ...MCAL_SEEDS,
    ...EAL_SEEDS,
    ...SUNSET_SEEDS,
    ...CITY_SEEDS,
    ...NORTH_COUNTY_SEEDS,
    ...METRO_SEEDS,
    ...INDEPENDENTS_SEEDS,
  ],
  // Every league of each winter build (the PAL, the SCCAL, the PCAL and the PSAL since 2026-11-25 here, and the
  // WCAL and the WBAL in basketball; the AAA, and in basketball the CCS independents, since 2026-12-07; all of them in
  // volleyball since 2026-12-13; soccer's CCS independents since 2026-12-15), so a field hockey PCAL school links its
  // soccer, basketball and volleyball pages.
  soccer: [
    ...SCVAL_SOCCER_SEEDS, ...BVAL_SOCCER_SEEDS, ...WCAL_SOCCER_SEEDS, ...WBAL_SOCCER_SEEDS, ...PAL_SOCCER_SEEDS,
    ...SCCAL_SOCCER_SEEDS, ...PCAL_SOCCER_SEEDS, ...PSAL_SOCCER_SEEDS, ...AAA_SOCCER_SEEDS, ...CCS_INDEPENDENTS_SOCCER_SEEDS,
  ],
  basketball: [
    ...SCVAL_BASKETBALL_SEEDS, ...BVAL_BASKETBALL_SEEDS, ...WCAL_BASKETBALL_SEEDS, ...WBAL_BASKETBALL_SEEDS,
    ...PAL_BASKETBALL_SEEDS, ...SCCAL_BASKETBALL_SEEDS, ...PCAL_BASKETBALL_SEEDS, ...PSAL_BASKETBALL_SEEDS,
    ...AAA_BASKETBALL_SEEDS, ...CCS_INDEPENDENTS_BASKETBALL_SEEDS,
  ],
  volleyball: [
    ...SCVAL_VOLLEYBALL_SEEDS, ...BVAL_VOLLEYBALL_SEEDS, ...WCAL_VOLLEYBALL_SEEDS, ...WBAL_VOLLEYBALL_SEEDS,
    ...PAL_VOLLEYBALL_SEEDS, ...SCCAL_VOLLEYBALL_SEEDS, ...PCAL_VOLLEYBALL_SEEDS, ...PSAL_VOLLEYBALL_SEEDS,
    ...AAA_VOLLEYBALL_SEEDS, ...CCS_INDEPENDENTS_VOLLEYBALL_SEEDS,
  ],
  // Middle schools: ids of our own (`val-<slug>`), so no high school site's team is ever taken for one of them.
  'val-soccer': VAL_SOCCER_SEEDS,
};
