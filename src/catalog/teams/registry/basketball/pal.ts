/**
 * The sixteen PAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the SCCAL, the WCAL and the WBAL at the owner's request (2026-11-21).
 *
 * Division membership is the PAL's own: "Peninsula Athletic League Boys Basketball 2027", the Bay and Ocean
 * schedules linked from pal.smcoe.org/current/schedules (read 2026-11-21; src/catalog/leagues/config/basketball/pal.ts names
 * them), and the CCS's League Placement and Classification by Sport 2026-27 holds the same:
 *   Bay  : Aragon, Burlingame, Carlmont, Half Moon Bay, Hillsdale, Menlo-Atherton, Sequoia, Woodside
 *   Ocean: Capuchino, El Camino, Jefferson, Mills, San Mateo, South San Francisco, Terra Nova, Westmoor
 * Half Moon Bay is in the Bay here and in the Ocean in girls soccer. MaxPreps' "Peninsula - Ocean" table (standings
 * read 2026-11-21) also lists Woodside; the league config records the difference.
 *
 * They are the sixteen schools of the soccer registry (src/catalog/teams/registry/soccer/pal.ts), so each seed is that school's
 * record of src/catalog/schools/table on its basketball page.
 *
 * si.com: each school's boys basketball team (each entry's `sblive`, the `<id>-<slug>` of its
 * games page and the school id in `team.school`), read 2026-11-21 from si.com's PAL Bay and Ocean boys basketball standings and
 * each team's own games page; never guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const PAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'pal', [
  // ----- bay (8) -----
  { school: 'aragon', division: 'bay', sblive: '160227-aragon-dons' },
  { school: 'burlingame', division: 'bay', sblive: '160233-burlingame-panthers' },
  { school: 'carlmont', division: 'bay', sblive: '160610-carlmont-scots' },
  { school: 'half-moon-bay', division: 'bay', sblive: '153887-half-moon-bay-cougars' },
  { school: 'hillsdale', division: 'bay', sblive: '160245-hillsdale-fighting-knights' },
  { school: 'menlo-atherton', division: 'bay', sblive: '160616-menloatherton-bears' },
  { school: 'sequoia', division: 'bay', sblive: '160622-sequoia-ravens' },
  { school: 'woodside', division: 'bay', sblive: '160628-woodside-wildcats' },
  // ----- ocean (8) -----
  { school: 'capuchino', division: 'ocean', sblive: '160239-capuchino-mustangs' },
  { school: 'el-camino-ssf', division: 'ocean', sblive: '160843-el-camino-colts' },
  { school: 'jefferson', division: 'ocean', sblive: '156818-jefferson-grizzlies' },
  { school: 'mills', division: 'ocean', sblive: '160251-mills-vikings' },
  { school: 'san-mateo', division: 'ocean', sblive: '160257-san-mateo-bearcats' },
  { school: 'south-san-francisco', division: 'ocean', sblive: '160849-south-san-francisco-warriors' },
  { school: 'terra-nova', division: 'ocean', sblive: '156828-terra-nova-tigers' },
  { school: 'westmoor', division: 'ocean', sblive: '156834-westmoor-rams' },
]);
