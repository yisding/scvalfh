/**
 * The six WCAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`). Added with the WBAL at the owner's request (2026-11-14).
 *
 * Membership is the WCAL's own: the "2026 Composite Women's Varsity Volleyball Schedule" linked from
 * wcalsports.org/schedules/ has six columns (AM, AR, SHC, SF, SI, VC), and its final standings of October 28,
 * 2026 list the same six (read 2026-11-14; src/catalog/leagues/config/volleyball/wcal.ts names them). MaxPreps' "West
 * Catholic" girls volleyball table (standings read 2026-11-14) holds the same six.
 *
 * They are the six schools of the soccer registry (src/catalog/teams/registry/soccer/wcal.ts), so each seed is that school's
 * record of src/catalog/schools/table with its volleyball page: a school's id, slug, names, abbr, acronym, mascot, city,
 * colors and aliases are the school's, and soccer's file says where they come from. `maxprepsPath` is the school's
 * MaxPreps path with `volleyball/` after it, which is each team's `canonicalUrl` on its MaxPreps
 * volleyball page (team-context, read 2026-11-14: all six agree; tests/catalog/sports/volleyball.test.ts pins the six paths).
 *
 * No si.com or VNN ids: the volleyball build reads neither.
 */

import { teamSeeds, type Seed } from '../seed';

export const WCAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'wcal', [
  { school: 'mitty', division: 'wcal', sblive: '400413-archbishop-mitty-monarchs' },
  { school: 'riordan', division: 'wcal', sblive: '496907-archbishop-riordan-crusaders' },
  {
    school: 'sacred-heart-cathedral',
    division: 'wcal',
    sblive: '354479-sacred-heart-cathedral-preparatory-fightin-irish',
  },
  { school: 'saint-francis', division: 'wcal', sblive: '359171-saint-francis-lancers' },
  { school: 'st-ignatius', division: 'wcal', sblive: '354485-st-ignatius-wildcats' },
  { school: 'valley-christian', division: 'wcal', sblive: '354754-valley-christian-warriors' },
]);
