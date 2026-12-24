/**
 * The nine CCS independents' girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`). Added at the owner's request (2026-12-13), as the basketball build's are.
 *
 * The CCS's "League Placement and Classification by Sport 2026-27" lists thirteen associate members in no league
 * (src/catalog/leagues/config/volleyball/independents.ts). These nine have a girls varsity volleyball team with 2026 matches on
 * MaxPreps (each team's schedule, read 2026-12-13). Of the other four, Chesterton Academy of St. James has no girls
 * volleyball team on MaxPreps, Stratford Prep plays in the PSAL's Coastal division, and German International School
 * of Silicon Valley and Oxford Day Academy appear on none of the nine's schedules. St. Abraham's Classical Christian
 * Academy and the Waldorf School of the Peninsula, in no winter build, are in src/catalog/schools/table/ccs.ts since this change.
 */

import { teamSeeds, type Seed } from '../seed';

export const CCS_INDEPENDENTS_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'independents', [
  // ----- ccs-independents (9; no MaxPreps league holds them) -----
  { school: 'apostles-lutheran', division: 'ccs-independents' },
  { school: 'calvary-christian-sj', division: 'ccs-independents' },
  { school: 'granada-islamic', division: 'ccs-independents' },
  { school: 'hillbrook', division: 'ccs-independents' },
  { school: 'khan-lab', division: 'ccs-independents' },
  { school: 'rise-university-prep', division: 'ccs-independents' },
  { school: 'silicon-valley-international', division: 'ccs-independents' },
  { school: 'st-abrahams', division: 'ccs-independents' },
  { school: 'waldorf-peninsula', division: 'ccs-independents' },
]);
