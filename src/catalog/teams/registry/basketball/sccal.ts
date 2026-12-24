/**
 * The six SCCAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the PAL, the WCAL and the WBAL at the owner's request (2026-11-21).
 *
 * Membership is the SCCAL's own: "SCCAL 2026-27 B & G Basketball (6 teams)", linked from sccal.org/sports-schedules/
 * (read 2026-11-21; src/catalog/leagues/config/basketball/sccal.ts names it): Aptos, Harbor, San Lorenzo Valley, Santa Cruz,
 * Scotts Valley and Soquel. The CCS's League Placement and Classification by Sport 2026-27 and MaxPreps' "Santa Cruz
 * Coast" boys basketball table (standings read 2026-11-21) hold the same six.
 *
 * They are the six schools of the soccer registry (src/catalog/teams/registry/soccer/sccal.ts), so each seed is that school's
 * record of src/catalog/schools/table on its basketball page.
 *
 * si.com: each school's boys basketball team (each entry's `sblive`, the `<id>-<slug>` of its
 * games page and the school id in `team.school`), read 2026-11-21 from si.com's SCCAL boys basketball standings and
 * each team's own games page; never guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const SCCAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'sccal', [
  { school: 'aptos', division: 'sccal', sblive: '158915-aptos-mariners' },
  { school: 'harbor', division: 'sccal', sblive: '160364-harbor-pirates' },
  { school: 'san-lorenzo-valley', division: 'sccal', sblive: '160195-san-lorenzo-valley-cougars' },
  { school: 'santa-cruz', division: 'sccal', sblive: '160369-santa-cruz-cardinals' },
  { school: 'scotts-valley', division: 'sccal', sblive: '160555-scotts-valley-falcons' },
  { school: 'soquel', division: 'sccal', sblive: '160374-soquel-knights' },
]);
