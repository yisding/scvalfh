/**
 * The eight CCS independents' boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added at the owner's request (2026-12-07).
 *
 * The CCS's "League Placement and Classification by Sport 2026-27" lists thirteen associate members in no league
 * (src/catalog/leagues/config/basketball/independents.ts); these are the eight with a boys varsity basketball team on MaxPreps
 * (Stratford Prep, a ninth, plays in the PSAL). Schools are src/catalog/schools/table/ccs.ts: names, mascots, cities, colours
 * and addresses from MaxPreps' team-context payload, read 2026-12-07.
 *
 * si.com: each school's boys basketball team (the `<id>-<slug>` of its games page), read 2026-12-07 through si.com's
 * team search by name and city; never guessed. si.com has no team for Calvary Christian Academy or Chesterton Academy
 * of St. James, so they carry none.
 */

import { teamSeeds, type Seed } from '../seed';

export const CCS_INDEPENDENTS_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'independents', [
  // ----- ccs-independents (8; no MaxPreps league holds them: all eight are maxprepsMissing) -----
  { school: 'apostles-lutheran', division: 'ccs-independents', sblive: '516661-apostles-lutheran-school-falcons' },
  { school: 'calvary-christian-sj', division: 'ccs-independents' },
  { school: 'chesterton-st-james', division: 'ccs-independents' },
  { school: 'granada-islamic', division: 'ccs-independents', sblive: '639463-granada-islamic' },
  { school: 'hillbrook', division: 'ccs-independents', sblive: '626859-hillbrook-bears' },
  { school: 'khan-lab', division: 'ccs-independents', sblive: '626886-khan-lab-condors' },
  { school: 'rise-university-prep', division: 'ccs-independents', sblive: '595451-rise-university-prep-panthers' },
  { school: 'silicon-valley-international', division: 'ccs-independents', sblive: '626881-silicon-valley-international-dragons' },
]);
