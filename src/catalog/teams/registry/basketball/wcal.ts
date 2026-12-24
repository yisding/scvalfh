/**
 * The eight WCAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the WBAL, the PAL and the SCCAL at the owner's request (2026-11-21).
 *
 * Membership is the WCAL's own: the "West Catholic Athletic League 2026-27 Composite Varsity Boys Basketball Schedule"
 * linked from wcalsports.org/schedules/ has eight columns (AM, AR, BCP, JS, SHC, SF, SI, VC), read 2026-11-21
 * (src/catalog/leagues/config/basketball/wcal.ts names it). The CCS's League Placement and Classification by Sport 2026-27
 * and MaxPreps' "West Catholic" boys basketball table (standings read 2026-11-21) hold the same eight.
 *
 * Six are the soccer registry's WCAL schools (src/catalog/teams/registry/soccer/wcal.ts), each that school's record of src/catalog/schools/table on its
 * basketball page. Bellarmine College Preparatory and Junípero Serra, boys'
 * schools, are new to the site: the id is MaxPreps' school id; the slug, short name and abbr are ours; the name,
 * mascot and city are each school's own row of its MaxPreps boys basketball schedule payload, the acronym its
 * `schoolNameAcronym` and the colors its `schoolColor1` / `schoolColor2` on the WCAL boys basketball standings, and
 * `maxprepsPath` that row's `teamCanonicalUrl` (all read 2026-11-21).
 *
 * si.com: each school's boys basketball team (each entry's `sblive`, the `<id>-<slug>` of its
 * games page and the school id in `team.school`), read 2026-11-21 from si.com's WCAL boys basketball standings and
 * each team's own games page; never guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const WCAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'wcal', [
  { school: 'mitty', division: 'wcal', sblive: '120604-archbishop-mitty-monarchs' },
  { school: 'riordan', division: 'wcal', sblive: '141033-archbishop-riordan-crusaders' },
  { school: 'bellarmine', division: 'wcal', sblive: '147281-bellarmine-college-prep-bells' },
  { school: 'serra', division: 'wcal', sblive: '141046-serra-padres' },
  {
    school: 'sacred-heart-cathedral',
    division: 'wcal',
    sblive: '141034-sacred-heart-cathedral-preparatory-fightin-irish',
  },
  { school: 'saint-francis', division: 'wcal', sblive: '147264-saint-francis-lancers' },
  { school: 'st-ignatius', division: 'wcal', sblive: '120490-st-ignatius-wildcats' },
  { school: 'valley-christian', division: 'wcal', sblive: '141411-valley-christian-warriors' },
]);
