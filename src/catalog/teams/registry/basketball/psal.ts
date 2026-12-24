/**
 * The twenty-three PSAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the PCAL at the owner's request (2026-11-25).
 *
 * Division membership is the PSAL's own: "PSAL Boys Basketball 2026-27", the Google Sheet linked from the league's
 * Governance page (read 2026-11-25; src/catalog/leagues/config/basketball/psal.ts names it):
 *   Bay  : BASIS, Design Tech, Oceana, Summit Shasta, Thomas More, University Prep
 *   Coast: Cristo Rey, Kehillah, KIPP San Jose, Mountain View Academy, North Valley Baptist, Nueva
 *   North: KIPP Esperanza, Pacific Bay Christian, Pescadero, SF Christian, Summit Prep
 *   South: Cindy Avitia, East Palo Alto Academy, KIPP Navigate, Mid-Peninsula, Stratford, Summit Tahoma
 * MaxPreps' "Private School" boys basketball tables do not all follow the league's alignment; the league config
 * records each difference.
 *
 * A school the soccer registry holds (src/catalog/teams/registry/soccer/psal.ts) is the same record of src/catalog/schools/table on its
 * basketball page. The others were added for basketball: id, name, mascot, city, acronym and colors from each team's
 * own row of MaxPreps' boys basketball schedule payloads, the MaxPreps path that row's `teamCanonicalUrl`, read
 * 2026-11-25.
 *
 * si.com: each school's boys basketball team (team id, the `<id>-<slug>` of its games page and the school id in
 * `team.school`), read 2026-11-25 from each team's own games page, found through si.com's team search by name and
 * city; never guessed. si.com lists The Nueva School twice in San Mateo: ours is the entry with the school id and the
 * JV team (208015), not the bare 485725. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const PSAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'psal', [
  // ----- psal-bay (6) -----
  { school: 'design-tech', division: 'psal-bay', sblive: '207255-design-tech-dragons' },
  { school: 'oceana', division: 'psal-bay', sblive: '156823-oceana-sharks' },
  { school: 'summit-shasta', division: 'psal-bay', sblive: '207990-summit-shasta-black-bears' },
  { school: 'thomas-more', division: 'psal-bay', sblive: '150042-more-knights' },
  { school: 'basis-silicon-valley', division: 'psal-bay', sblive: '207016-basis-independent-silicon-valley-bobcats' },
  { school: 'university-prep', division: 'psal-bay', sblive: '160351-university-prep-academy-golden-eagles' },
  // ----- psal-coast (6) -----
  { school: 'cristo-rey-san-jose', division: 'psal-coast', sblive: '207224-cristo-rey-lions' },
  { school: 'kipp-san-jose', division: 'psal-coast', sblive: '155202-kipp-san-jose-collegiate-wolfpack' },
  { school: 'nueva', division: 'psal-coast', sblive: '208015-the-nueva-school-mavericks' },
  { school: 'mountain-view-academy', division: 'psal-coast', sblive: '141505-mountain-view-academy' },
  { school: 'north-valley-baptist', division: 'psal-coast', sblive: '147965-north-valley-baptist-bulldogs' },
  { school: 'kehillah', division: 'psal-coast', sblive: '149441-kehillah-rams' },
  // ----- psal-north (5) -----
  { school: 'kipp-esperanza', division: 'psal-north', sblive: '581834-kipp-esperanza' },
  { school: 'summit-prep', division: 'psal-north', sblive: '207986-summit-preparatory-huskies' },
  { school: 'pacific-bay-christian', division: 'psal-north', sblive: '141428-pacific-bay-christian-school-eagles' },
  { school: 'pescadero', division: 'psal-north', sblive: '157068-pescadero-vikings' },
  { school: 'sf-christian', division: 'psal-north', sblive: '141289-san-francisco-christian-trojans' },
  // ----- psal-south (6) -----
  { school: 'cindy-avitia', division: 'psal-south', sblive: '206950-alpha-cindy-avitia-jaguars' },
  { school: 'kipp-navigate', division: 'psal-south', sblive: '576273-kipp-navigate-college-prep' },
  { school: 'summit-tahoma', division: 'psal-south', sblive: '486088-summit-tahoma-thunderbirds' },
  { school: 'east-palo-alto-academy', division: 'psal-south', sblive: '207278-east-palo-alto-phoenix-academy' },
  { school: 'mid-peninsula', division: 'psal-south', sblive: '147566-midpeninsula-dragons' },
  { school: 'stratford', division: 'psal-south', sblive: '626817-stratford-prep-lions' },
]);
