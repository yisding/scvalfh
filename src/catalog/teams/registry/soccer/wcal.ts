/**
 * The six WCAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added with the WBAL at the owner's request (2026-11-14); the basketball build does not have them.
 *
 * Membership is the WCAL's own: the "2026-27 Composite Women's Varsity Soccer Schedule" linked from
 * wcalsports.org/schedules/ has six columns (AM, AR, SHC, SF, SI, VC), read 2026-11-14
 * (src/catalog/leagues/config/soccer/wcal.ts names it). Presentation, a WCAL member in 2025-26, plays in the WBAL's
 * Foothill division in 2026-27 (src/catalog/teams/registry/soccer/wbal.ts). MaxPreps' WCAL girls soccer table (standings read
 * 2026-11-14) holds the same six.
 *
 * A school's id is MaxPreps' school id; the slug, name, short name and abbr are ours, the same as field hockey's
 * for the four schools that registry holds (Mitty, Saint Francis, St. Ignatius, Valley Christian). The acronym,
 * mascot and city are each team's `schoolNameAcronym`, `schoolMascot` and `schoolCity` in MaxPreps'
 * team-context payload, the colors its `schoolColor1` / `schoolColor2` on the WCAL girls soccer standings, and
 * `maxprepsPath` the team's girls soccer page (all read 2026-11-14).
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games page
 * (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-21: name, mascot, city, Varsity, the school
 * id in `team.school`), found through si.com's WCAL standings pages or its team search; never guessed.
 * No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const WCAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'wcal', [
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
