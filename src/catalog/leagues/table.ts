/**
 * Which leagues each sport's build covers, assembled from the one file per league under config/.
 *
 * Internal to this folder: only src/catalog/leagues/leagues.ts and src/catalog/leagues/assert-leagues.ts import it.
 * Everyone else reads LEAGUES from leagues.ts, which checks the table before it hands it out
 * (tests/catalog/leagues/league-config-invariants.test.ts holds this).
 */

import { BVAL } from './config/field-hockey/bval';
import { CITY } from './config/field-hockey/city';
import { EAL } from './config/field-hockey/eal';
import { INDEPENDENTS } from './config/field-hockey/independents';
import { MCAL } from './config/field-hockey/mcal';
import { METRO } from './config/field-hockey/metro';
import { NORTH_COUNTY } from './config/field-hockey/north-county';
import { PCAL } from './config/field-hockey/pcal';
import { SCVAL } from './config/field-hockey/scval';
import { SUNSET } from './config/field-hockey/sunset';
import { AAA_SOCCER_LEAGUE } from './config/soccer/aaa';
import { BVAL_SOCCER_LEAGUE } from './config/soccer/bval';
import { CCS_INDEPENDENTS_SOCCER } from './config/soccer/independents';
import { PAL_SOCCER_LEAGUE } from './config/soccer/pal';
import { PCAL_SOCCER_LEAGUE } from './config/soccer/pcal';
import { PSAL_SOCCER_LEAGUE } from './config/soccer/psal';
import { SCCAL_SOCCER_LEAGUE } from './config/soccer/sccal';
import { SCVAL_SOCCER } from './config/soccer/scval';
import { WBAL_SOCCER_LEAGUE } from './config/soccer/wbal';
import { WCAL_SOCCER_LEAGUE } from './config/soccer/wcal';
import { AAA_BASKETBALL_LEAGUE } from './config/basketball/aaa';
import { BVAL_BASKETBALL_LEAGUE } from './config/basketball/bval';
import { CCS_INDEPENDENTS_BASKETBALL } from './config/basketball/independents';
import { PAL_BASKETBALL_LEAGUE } from './config/basketball/pal';
import { PCAL_BASKETBALL_LEAGUE } from './config/basketball/pcal';
import { PSAL_BASKETBALL_LEAGUE } from './config/basketball/psal';
import { SCCAL_BASKETBALL_LEAGUE } from './config/basketball/sccal';
import { SCVAL_BASKETBALL } from './config/basketball/scval';
import { WBAL_BASKETBALL_LEAGUE } from './config/basketball/wbal';
import { WCAL_BASKETBALL_LEAGUE } from './config/basketball/wcal';
import { AAA_VOLLEYBALL_LEAGUE } from './config/volleyball/aaa';
import { BVAL_VOLLEYBALL_LEAGUE } from './config/volleyball/bval';
import { CCS_INDEPENDENTS_VOLLEYBALL } from './config/volleyball/independents';
import { PAL_VOLLEYBALL_LEAGUE } from './config/volleyball/pal';
import { PCAL_VOLLEYBALL_LEAGUE } from './config/volleyball/pcal';
import { PSAL_VOLLEYBALL_LEAGUE } from './config/volleyball/psal';
import { SCCAL_VOLLEYBALL_LEAGUE } from './config/volleyball/sccal';
import { SCVAL_VOLLEYBALL } from './config/volleyball/scval';
import { WBAL_VOLLEYBALL_LEAGUE } from './config/volleyball/wbal';
import { WCAL_VOLLEYBALL_LEAGUE } from './config/volleyball/wcal';
import { VAL_SOCCER_LEAGUE } from './config/val-soccer/val';
import type { LeagueConfig } from './config/shape';
import { bySport } from '../sports/current';

/**
 * The build's leagues, NorCal (CCS, NCS, NS) first, then SoCal: the Sunset, the San Diego leagues, then the Southern
 * Section independents (schools in no league, with a table of their games against each other). Each region is one
 * contiguous run, which the region switch and the no-JS reading order rely on.
 */
export const LEAGUE_TABLE = bySport<readonly LeagueConfig[]>({
  'field-hockey': [SCVAL, BVAL, PCAL, MCAL, EAL, SUNSET, CITY, NORTH_COUNTY, METRO, INDEPENDENTS],
  // The three high school builds below cover every league of the CCS, the San Francisco Section's AAA, and the CCS schools
  // that play in no league: SCVAL's ratings count its games against all of them. Soccer's CCS independents are Oakwood
  // and Luis Valdez, whose leagues field no girls soccer team for them.
  soccer: [
    SCVAL_SOCCER, BVAL_SOCCER_LEAGUE, WCAL_SOCCER_LEAGUE, WBAL_SOCCER_LEAGUE, PAL_SOCCER_LEAGUE, SCCAL_SOCCER_LEAGUE,
    PCAL_SOCCER_LEAGUE, PSAL_SOCCER_LEAGUE, AAA_SOCCER_LEAGUE, CCS_INDEPENDENTS_SOCCER,
  ],
  basketball: [
    SCVAL_BASKETBALL, BVAL_BASKETBALL_LEAGUE, WCAL_BASKETBALL_LEAGUE, WBAL_BASKETBALL_LEAGUE, PAL_BASKETBALL_LEAGUE,
    SCCAL_BASKETBALL_LEAGUE, PCAL_BASKETBALL_LEAGUE, PSAL_BASKETBALL_LEAGUE, AAA_BASKETBALL_LEAGUE, CCS_INDEPENDENTS_BASKETBALL,
  ],
  volleyball: [
    SCVAL_VOLLEYBALL, BVAL_VOLLEYBALL_LEAGUE, WCAL_VOLLEYBALL_LEAGUE, WBAL_VOLLEYBALL_LEAGUE, PAL_VOLLEYBALL_LEAGUE,
    SCCAL_VOLLEYBALL_LEAGUE, PCAL_VOLLEYBALL_LEAGUE, PSAL_VOLLEYBALL_LEAGUE, AAA_VOLLEYBALL_LEAGUE, CCS_INDEPENDENTS_VOLLEYBALL,
  ],
  // The Valley Athletic League's middle schools, read from the league's own site.
  'val-soccer': [VAL_SOCCER_LEAGUE],
});
