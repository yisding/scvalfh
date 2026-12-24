/**
 * The sixteen PAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=volleyball`).
 * Added with the SCCAL, the PCAL, the PSAL, the AAA and the CCS independents at the owner's request (2026-12-13).
 *
 * Division membership is the CCS's "League Placement and Classification by Sport 2026-27" ("Updated: 9/29/2026",
 * sha256 f8e7c635…; its girls volleyball page, read 2026-12-13; src/catalog/leagues/config/volleyball/pal.ts names it):
 *   Bay  : Aragon, Burlingame, Capuchino, Carlmont, Half Moon Bay, Hillsdale, Menlo-Atherton, Sequoia
 *   Ocean: El Camino, Jefferson, Mills, San Mateo, South San Francisco, Terra Nova, Westmoor, Woodside
 * Capuchino plays in the Bay here (in the Ocean in basketball) and Woodside in the Ocean (in the Bay in basketball).
 * MaxPreps' "Peninsula - Bay" and "Peninsula - Ocean" girls volleyball tables (standings read 2026-12-13) hold the same.
 *
 * They are the sixteen schools of the winter registries, so each seed is that school's record of src/catalog/schools/table on
 * its volleyball page (src/catalog/teams/registry/seed.ts `teamSeeds`). No si.com or VNN ids: the volleyball build reads neither.
 */

import { teamSeeds, type Seed } from '../seed';

export const PAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'pal', [
  // ----- bay (8) -----
  { school: 'aragon', division: 'bay' },
  { school: 'burlingame', division: 'bay' },
  { school: 'capuchino', division: 'bay' },
  { school: 'carlmont', division: 'bay' },
  { school: 'half-moon-bay', division: 'bay' },
  { school: 'hillsdale', division: 'bay' },
  { school: 'menlo-atherton', division: 'bay' },
  { school: 'sequoia', division: 'bay' },
  // ----- ocean (8) -----
  { school: 'el-camino-ssf', division: 'ocean' },
  { school: 'jefferson', division: 'ocean' },
  { school: 'mills', division: 'ocean' },
  { school: 'san-mateo', division: 'ocean' },
  { school: 'south-san-francisco', division: 'ocean' },
  { school: 'terra-nova', division: 'ocean' },
  { school: 'westmoor', division: 'ocean' },
  { school: 'woodside', division: 'ocean' },
]);
