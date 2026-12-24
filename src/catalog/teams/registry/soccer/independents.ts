/**
 * The two CCS independents' girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=soccer`). Added at the owner's request (2026-12-15).
 *
 * Oakwood (Morgan Hill) and Luis Valdez Leadership Academy (San Jose): CCS schools whose leagues field no girls soccer
 * team for them (src/catalog/leagues/config/soccer/independents.ts says how that was read). Each has a girls varsity soccer team
 * with 2026-27 games on MaxPreps (its schedule, read 2026-12-15). Schools are src/catalog/schools/table/ccs.ts, the records the
 * basketball and volleyball builds already use.
 *
 * si.com: each team's girls soccer games page (`team.id`, `team.webPath`, `team.school.id`), read 2026-12-15, found
 * through si.com's team search by name and city; never guessed. The search also finds the Oakwood Owls of North
 * Hollywood, so Oakwood is a statewide namesake here too (src/ingest/sources/sblive/games.ts). Luis Valdez's si.com school id
 * (39446) is on its school record since this change.
 */

import { teamSeeds, type Seed } from '../seed';

export const CCS_INDEPENDENTS_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'independents', [
  // ----- ccs-independents (2; no MaxPreps league holds them: both are maxprepsMissing) -----
  { school: 'luis-valdez', division: 'ccs-independents', sblive: '487615-luis-valdez-lions' },
  { school: 'oakwood', division: 'ccs-independents', sblive: '360109-oakwood-hawks' },
]);
