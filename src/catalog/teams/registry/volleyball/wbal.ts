/**
 * The 13 WBAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`). Added with the WCAL at the owner's request (2026-11-14).
 *
 * Division membership is the WBAL's own: the varsity tables of "2026-27 WBAL Volleyball Standings"
 * (hs.wbalsports.org/vbstg.html, read 2026-11-14) and the two division schedules beside it:
 *   Foothill: Harker, The King's Academy, Menlo, Mercy, Notre Dame Belmont, Presentation, Sacred Heart Prep
 *   Skyline : Castilleja, Crystal, Eastside College Prep, Notre Dame San Jose, Pinewood, Priory
 * These are not the soccer divisions (src/catalog/teams/registry/soccer/wbal.ts): the league aligns each sport on its own.
 * MaxPreps' "West Bay - Foothill" and "West Bay - Skyline" girls volleyball tables (standings read 2026-11-14)
 * hold the same teams.
 *
 * They are the 13 schools of the soccer registry, so each seed is that school's record of src/catalog/schools/table in its volleyball
 * division and with its volleyball page (src/catalog/teams/registry/seed.ts `teamSeeds`; every path agrees
 * with the team's `canonicalUrl` in MaxPreps' team-context, read 2026-11-14, and tests/catalog/sports/volleyball.test.ts pins
 * them). The order is each division's, alphabetical by slug.
 *
 * No si.com or VNN ids: the volleyball build reads neither.
 */

import { teamSeeds, type Seed } from '../seed';

export const WBAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'wbal', [
  // ----- foothill (7) -----
  { school: 'harker', division: 'foothill', sblive: '354602-harker-eagles' },
  { school: 'kings-academy', division: 'foothill', sblive: '400762-kings-academy-knights' },
  { school: 'menlo', division: 'foothill', sblive: '354636-menlo-school-knights' },
  { school: 'mercy-burlingame', division: 'foothill', sblive: '354496-mercy-crusaders' },
  { school: 'notre-dame-belmont', division: 'foothill', sblive: '361555-notre-dame-tigers' },
  { school: 'presentation', division: 'foothill', sblive: '359174-presentation-panthers' },
  { school: 'sacred-heart-prep', division: 'foothill', sblive: '354499-sacred-heart-prep-gators' },
  // ----- skyline (6) -----
  { school: 'castilleja', division: 'skyline', sblive: '354702-castilleja-gators' },
  { school: 'crystal-springs', division: 'skyline', sblive: '400580-crystal-springs-uplands-gryphons' },
  { school: 'eastside', division: 'skyline', sblive: '362143-eastside-college-prep-panthers' },
  { school: 'notre-dame-san-jose', division: 'skyline', sblive: '359178-notre-dame-regents' },
  { school: 'pinewood', division: 'skyline', sblive: '400951-pinewood-panthers' },
  { school: 'priory', division: 'skyline', sblive: '354467-woodside-priory-panthers' },
]);
