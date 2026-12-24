/**
 * The thirty-one PCAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`). Added at the owner's request (2026-12-13).
 *
 * Division membership is the league's own: the four 2026 division schedules on pcalathletics.org/girls-volleyball/ (read
 * 2026-12-13; src/catalog/leagues/config/volleyball/pcal.ts names them). The CCS's "League Placement and Classification by Sport
 * 2026-27" ("Updated: 9/29/2026") also lists Chartwell in Santa Lucia, but the league's revised Santa Lucia schedule
 * ("Revised. Chartwell Drop", Aug 14, 2026) leaves it out and gives it no match, so it is not here:
 *   Gabilan    : Carmel, Hollister, Monterey, Monte Vista Christian, Pacific Grove, Palma, Salinas, Santa Catalina
 *   Mission    : Alisal, Gonzales, King City, North Monterey County, Rancho San Juan, Soledad, Stevenson, Watsonville
 *   Cypress    : Everett Alvarez, Greenfield, Marina, North Salinas, Pacific Collegiate, Pajaro Valley, Seaside, St. Francis
 *   Santa Lucia: Anzar, Ceiba, Kirby, Monterey Bay Academy, Oakwood, Trinity Christian, York
 * MaxPreps' four PCAL girls volleyball tables (standings read 2026-12-13) leave out Everett Alvarez and Greenfield
 * (Cypress), whose MaxPreps teams are in no league; the league config records it.
 *
 * Every school is in src/catalog/schools/table from the winter builds (2026-11-25).
 */

import { teamSeeds, type Seed } from '../seed';

export const PCAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'pcal', [
  // ----- gabilan (8) -----
  { school: 'carmel', division: 'gabilan' },
  { school: 'hollister', division: 'gabilan' },
  { school: 'monte-vista-christian', division: 'gabilan' },
  { school: 'monterey', division: 'gabilan' },
  { school: 'pacific-grove', division: 'gabilan' },
  { school: 'palma', division: 'gabilan' },
  { school: 'salinas', division: 'gabilan' },
  { school: 'santa-catalina', division: 'gabilan' },
  // ----- mission (8) -----
  { school: 'alisal', division: 'mission' },
  { school: 'gonzales', division: 'mission' },
  { school: 'king-city', division: 'mission' },
  { school: 'north-monterey-county', division: 'mission' },
  { school: 'rancho-san-juan', division: 'mission' },
  { school: 'soledad', division: 'mission' },
  { school: 'stevenson', division: 'mission' },
  { school: 'watsonville', division: 'mission' },
  // ----- cypress (8) -----
  { school: 'everett-alvarez', division: 'cypress' },
  { school: 'greenfield', division: 'cypress' },
  { school: 'marina-mariners', division: 'cypress' },
  { school: 'north-salinas', division: 'cypress' },
  { school: 'pacific-collegiate', division: 'cypress' },
  { school: 'pajaro-valley', division: 'cypress' },
  { school: 'seaside', division: 'cypress' },
  { school: 'st-francis-watsonville', division: 'cypress' },
  // ----- santa-lucia (7) -----
  { school: 'anzar', division: 'santa-lucia' },
  { school: 'ceiba', division: 'santa-lucia' },
  { school: 'kirby', division: 'santa-lucia' },
  { school: 'monterey-bay-academy', division: 'santa-lucia' },
  { school: 'oakwood', division: 'santa-lucia' },
  { school: 'trinity-christian', division: 'santa-lucia' },
  { school: 'york', division: 'santa-lucia' },
]);
