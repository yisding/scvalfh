/**
 * The 15 SCVAL seeds, moved verbatim from src/catalog/teams/teams.ts (plus `section`, `league` and the si.com
 * school ids observed on logo URLs). The 15 slugs, abbrs, ids, names and divisions are frozen
 * (tests/catalog/teams/teams.test.ts).
 *
 * Division membership comes exclusively from the two official SCVAL PDFs:
 *   De Anza  : https://scval.com/fallSports/26-27%20SCVAL%20FH%20DA%20Final.pdf
 *   El Camino: https://scval.com/fallSports/26-27%20SCVAL%20FH%20EC%20Final.pdf
 *
 * The De Anza grid still lists Wilcox, but Wilcox is not fielding a team this season, so it is
 * not a member here: see SCVAL's withdrawnNames in src/catalog/leagues/config/field-hockey/scval.ts.
 *
 * Aliases cover: MaxPreps `schoolName`, the SCVAL PDF grid UPPERCASE forms, the SCVAL prose /
 * standings PDF forms, SBLive / si.com names, and the VNN ICS "X High School" forms.
 */

import { teamSeeds, type Seed } from '../seed';

export const SCVAL_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'scval', [
  // ----- De Anza (7; Wilcox is on the official grid but not fielding a team) -----
  { school: 'st-ignatius', division: 'de-anza', sblive: '456831-st-ignatius-wildcats' },
  {
    school: 'saint-francis',
    division: 'de-anza',
    sblive: '457982-saint-francis-lancers',
    aliases: [
      'Saint Francis', 'ST. FRANCIS', 'St. Francis', 'St Francis', 'Saint Francis Lancers',
      'Saint Francis High School', 'Saint Francis (Mountain View)',
    ],
  },
  { school: 'los-altos', division: 'de-anza', sblive: '458850-los-altos-eagles' },
  { school: 'valley-christian', division: 'de-anza', sblive: '480709-valley-christian-warriors' },
  { school: 'fremont', division: 'de-anza', sblive: '496836-fremont-firebirds' },
  { school: 'cupertino', division: 'de-anza', sblive: '458665-cupertino-pioneers' },
  { school: 'homestead', division: 'de-anza', sblive: '458667-homestead-mustangs' },
  // ----- El Camino (official 8; MaxPreps 8) -----
  { school: 'mitty', division: 'el-camino', sblive: '464806-archbishop-mitty-monarchs' },
  { school: 'los-gatos', division: 'el-camino', sblive: '458802-los-gatos-wildcats' },
  { school: 'palo-alto', division: 'el-camino', sblive: '480707-palo-alto-vikings' },
  { school: 'presentation', division: 'el-camino', sblive: '457986-presentation-panthers' },
  { school: 'santa-clara', division: 'el-camino', sblive: '496839-santa-clara-bruins' },
  { school: 'saratoga', division: 'el-camino', sblive: '458805-saratoga-falcons' },
  { school: 'lynbrook', division: 'el-camino', sblive: '458669-lynbrook-vikings' },
  { school: 'monta-vista', division: 'el-camino', sblive: '458672-monta-vista-matadors' },
]);
