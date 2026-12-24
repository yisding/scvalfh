/**
 * The eight WBAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the WCAL, the PAL and the SCCAL at the owner's request (2026-11-21).
 *
 * Membership is the WBAL's own: "2026-27 WBAL Boys Basketball Standings" (hs.wbalsports.org/bbstb.html) and the
 * schedule it links (read 2026-11-21; src/catalog/leagues/config/basketball/wbal.ts names them), one table of eight: Crystal
 * Springs Uplands, Eastside College Prep, Harker, The King's Academy, Menlo, Pinewood, Priory and Sacred Heart Prep.
 * The CCS's League Placement and Classification by Sport 2026-27 and MaxPreps' "West Bay" boys basketball table
 * (standings read 2026-11-21) hold the same eight.
 *
 * They are eight of the soccer registry's WBAL schools (src/catalog/teams/registry/soccer/wbal.ts), so each seed is that school's
 * record of src/catalog/schools/table on its basketball page.
 *
 * si.com: each school's boys basketball team (each entry's `sblive`, the `<id>-<slug>` of its
 * games page and the school id in `team.school`), read 2026-11-21 from si.com's WBAL boys basketball standings and
 * each team's own games page; never guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const WBAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'wbal', [
  { school: 'crystal-springs', division: 'wbal', sblive: '207226-crystal-springs-uplands-gryphons' },
  { school: 'eastside', division: 'wbal', sblive: '152014-eastside-college-prep-panthers' },
  { school: 'harker', division: 'wbal', sblive: '141192-harker-eagles' },
  { school: 'kings-academy', division: 'wbal', sblive: '207497-kings-academy-knights' },
  { school: 'menlo', division: 'wbal', sblive: '141237-menlo-school-knights' },
  { school: 'pinewood', division: 'wbal', sblive: '207757-pinewood-panthers' },
  { school: 'priory', division: 'wbal', sblive: '141021-woodside-priory-panthers' },
  { school: 'sacred-heart-prep', division: 'wbal', sblive: '141058-sacred-heart-prep-gators' },
]);
