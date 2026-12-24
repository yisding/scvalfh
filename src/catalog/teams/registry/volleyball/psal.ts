/**
 * The twenty-four PSAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`). Added at the owner's request (2026-12-13).
 *
 * Division membership is the CCS's "League Placement and Classification by Sport 2026-27" ("Updated: 9/29/2026"; its
 * girls volleyball page, read 2026-12-13; src/catalog/leagues/config/volleyball/psal.ts names it and the league's own sources):
 *   Bay    : BASIS, Design Tech, Nueva, Summit Shasta, Thomas More, University Prep
 *   Coastal: Kehillah, KIPP Navigate, KIPP San Jose, Pacific Bay Christian, Pescadero, Stratford
 *   North  : East Palo Alto Academy, KIPP Esperanza, Mid-Peninsula, Mountain View Academy, San Francisco Christian, Summit Prep
 *   South  : ACE Charter, Cristo Rey, Latino College Prep, Luis Valdez, North Valley Baptist, Summit Tahoma
 * MaxPreps' four "Private School" girls volleyball tables (standings read 2026-12-13) hold the same. Division ids are
 * `psal-<division>`, since the PAL has a Bay. Luis Valdez Leadership Academy, in no winter build, is in
 * src/catalog/schools/table/ccs.ts since this change.
 */

import { teamSeeds, type Seed } from '../seed';

export const PSAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'psal', [
  // ----- psal-bay (6) -----
  { school: 'basis-silicon-valley', division: 'psal-bay' },
  { school: 'design-tech', division: 'psal-bay' },
  { school: 'nueva', division: 'psal-bay' },
  { school: 'summit-shasta', division: 'psal-bay' },
  { school: 'thomas-more', division: 'psal-bay' },
  { school: 'university-prep', division: 'psal-bay' },
  // ----- psal-coastal (6) -----
  { school: 'kehillah', division: 'psal-coastal' },
  { school: 'kipp-navigate', division: 'psal-coastal' },
  { school: 'kipp-san-jose', division: 'psal-coastal' },
  { school: 'pacific-bay-christian', division: 'psal-coastal' },
  { school: 'pescadero', division: 'psal-coastal' },
  { school: 'stratford', division: 'psal-coastal' },
  // ----- psal-north (6) -----
  { school: 'east-palo-alto-academy', division: 'psal-north' },
  { school: 'kipp-esperanza', division: 'psal-north' },
  // MaxPreps' MB is Mercy Burlingame's in this build (the WBAL), so Mid-Peninsula takes PD (Peninsula Dragons).
  { school: 'mid-peninsula', division: 'psal-north', abbr: 'PD' },
  { school: 'mountain-view-academy', division: 'psal-north' },
  { school: 'sf-christian', division: 'psal-north' },
  { school: 'summit-prep', division: 'psal-north' },
  // ----- psal-south (6) -----
  { school: 'ace-charter', division: 'psal-south' },
  { school: 'cristo-rey-san-jose', division: 'psal-south' },
  { school: 'latino-college-prep', division: 'psal-south' },
  { school: 'luis-valdez', division: 'psal-south' },
  { school: 'north-valley-baptist', division: 'psal-south' },
  { school: 'summit-tahoma', division: 'psal-south' },
]);
