/**
 * The sixteen PAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added with the SCCAL at the owner's request (2026-11-21).
 *
 * Division membership is the PAL's own: "Peninsula Athletic League Girls Soccer 2027", the Bay and Ocean schedules
 * linked from pal.smcoe.org/current/schedules (read 2026-11-21; src/catalog/leagues/config/soccer/pal.ts names them):
 *   Bay  : Aragon, Burlingame, Carlmont, Hillsdale, Menlo-Atherton, Sequoia, Woodside
 *   Ocean: Capuchino, El Camino, Half Moon Bay, Jefferson, Mills, San Mateo, South San Francisco, Terra Nova, Westmoor
 * The CCS's League Placement and Classification by Sport 2026-27 and MaxPreps' "PAL - Bay" and "PAL - Ocean" girls
 * soccer tables (standings read 2026-11-21) hold the same sixteen.
 *
 * A school's id is MaxPreps' school id; the slug, short name and abbr are ours (El Camino of South San Francisco is
 * `el-camino-ssf`, since SCVAL has an El Camino division). The name, mascot and city are each school's own row of
 * its MaxPreps boys basketball schedule payload (`name`, `mascot`, `city`; Menlo-Atherton's "M-A BEARS" written
 * "Bears"), the acronym each team's `schoolNameAcronym` and the colors its `schoolColor1` / `schoolColor2` on
 * the PAL girls soccer standings, and `maxprepsPath` that row's `teamCanonicalUrl` (all read 2026-11-21).
 * src/catalog/teams/registry/basketball/pal.ts takes each school's seed from here.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games page
 * (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-21: name, mascot, Varsity, the school id
 * in `team.school`), found through si.com's league standings pages or the league's other teams' games pages; never guessed.
 * No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const PAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'pal', [
  // ----- Bay (7) -----
  { school: 'aragon', division: 'bay', sblive: '368034-aragon-dons' },
  { school: 'burlingame', division: 'bay', sblive: '368040-burlingame-panthers' },
  { school: 'carlmont', division: 'bay', sblive: '368297-carlmont-scots' },
  { school: 'hillsdale', division: 'bay', sblive: '368050-hillsdale-fighting-knights' },
  { school: 'menlo-atherton', division: 'bay', sblive: '368301-menloatherton-bears' },
  { school: 'sequoia', division: 'bay', sblive: '368305-sequoia-cherokee' },
  { school: 'woodside', division: 'bay', sblive: '368312-woodside-wildcats' },
  // ----- Ocean (9) -----
  { school: 'capuchino', division: 'ocean', sblive: '368045-capuchino-mustangs' },
  { school: 'el-camino-ssf', division: 'ocean', sblive: '368447-el-camino-colts' },
  { school: 'half-moon-bay', division: 'ocean', sblive: '363407-half-moon-bay-cougars' },
  { school: 'jefferson', division: 'ocean', sblive: '365426-jefferson-grizzlies' },
  { school: 'mills', division: 'ocean', sblive: '368056-mills-vikings' },
  { school: 'san-mateo', division: 'ocean', sblive: '368060-san-mateo-bearcats' },
  { school: 'south-san-francisco', division: 'ocean', sblive: '368452-south-san-francisco-warriors' },
  { school: 'terra-nova', division: 'ocean', sblive: '365431-terra-nova-tigers' },
  { school: 'westmoor', division: 'ocean', sblive: '365436-westmoor-rams' },
]);
