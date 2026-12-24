/**
 * The seven SCCAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=volleyball`).
 * Added at the owner's request (2026-12-13).
 *
 * Membership is the CCS's "League Placement and Classification by Sport 2026-27" ("Updated: 9/29/2026"; its girls
 * volleyball page, read 2026-12-13): Aptos, Harbor, Mt. Madonna, San Lorenzo Valley, Santa Cruz, Scotts Valley and
 * Soquel, the seven of MaxPreps' "Santa Cruz Coast" girls volleyball table (standings read 2026-12-13). Mt. Madonna,
 * which fields neither a girls soccer nor a boys basketball team, is in src/catalog/schools/table/ccs.ts since this change.
 */

import { teamSeeds, type Seed } from '../seed';

export const SCCAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'sccal', [
  // ----- sccal (7) -----
  { school: 'aptos', division: 'sccal' },
  { school: 'harbor', division: 'sccal' },
  { school: 'mt-madonna', division: 'sccal' },
  { school: 'san-lorenzo-valley', division: 'sccal' },
  { school: 'santa-cruz', division: 'sccal' },
  { school: 'scotts-valley', division: 'sccal' },
  { school: 'soquel', division: 'sccal' },
]);
