/**
 * The 6 EAL seeds (Northern Section's Eastern Athletic League), transcribed from
 * tests/fixtures/seeds/registry-seed-ns.json (verified 2026-10-04; checked field by field by
 * tests/catalog/teams/registry-seeds.test.ts). Seed order is alphabetical. Davis and Bella Vista are Sac-Joaquin
 * Section schools; Red Bluff is not fielding a varsity team in 2026 (LEAGUES eal.withdrawnNames,
 * maxprepsExtraRows). Mascot and city come from MaxPreps' team-context payload, not from standings.
 */

import { teamSeeds, type Seed } from '../seed';

export const EAL_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'eal', [
  // ----- EAL (6) -----
  { school: 'bella-vista', division: 'eal', sblive: '459060-bella-vista-broncos' },
  { school: 'chico', division: 'eal', sblive: '458564-chico-panthers' },
  { school: 'corning', division: 'eal', sblive: '458585-corning-cardinals' },
  { school: 'davis', division: 'eal', sblive: '458605-davis-blue-devils' },
  { school: 'lassen', division: 'eal', sblive: '458783-lassen-grizzlies' },
  { school: 'pleasant-valley', division: 'eal', sblive: '458566-pleasant-valley-vikings' },
]);
