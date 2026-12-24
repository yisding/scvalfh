/**
 * The seventeen AAA boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the San Francisco Section at the owner's request (2026-12-07).
 *
 * Division membership is the AAA's own: "AAA/CIFSF Boys Basketball (Varsity) Schedule (Winter 26/27)", the Google
 * Sheet linked from www.cifsf.org's Schedule & Dates page (read 2026-12-07; src/catalog/leagues/config/basketball/aaa.ts
 * names it):
 *   Division 1: Balboa, KIPP SF, Lowell, Marshall, Wallenberg (Blue); Galileo, Lincoln, Mission, O'Connell,
 *               Washington (Gold)
 *   Division 2: Burton, CAL, Jordan, Lycee, RASOTA (Ruth Asawa SOTA, whose team MaxPreps and si.com still list as
 *               The Academy - San Francisco: src/catalog/schools/table/sfs.ts), SFI, Sterne
 * MaxPreps' "Academic 1" and "Academic 2" tables list Ruth Asawa SOTA in Division 1; the league config records it.
 *
 * Schools are src/catalog/schools/table/sfs.ts. si.com: each school's boys basketball team (the `<id>-<slug>` of its games
 * page), read 2026-12-07 from each team's own si.com page, found through si.com's team search by name and city; never
 * guessed. si.com lists City Arts and Leadership Academy as "CAL Academy", and San Francisco International twice
 * (ours is the San Francisco entry, 207878; 147295 is another school's). No VNN site ids.
 */

import { teamSeeds, type Seed } from '../seed';

export const AAA_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'aaa', [
  // ----- aaa-d1 (10) -----
  { school: 'balboa-sf', division: 'aaa-d1', sblive: '160036-balboa-buccaneers' },
  { school: 'galileo', division: 'aaa-d1', sblive: '160042-galileo-lions' },
  { school: 'kipp-sf', division: 'aaa-d1', sblive: '207503-kipp-sf-college-prep-phoenix' },
  { school: 'lincoln-sf', division: 'aaa-d1', sblive: '160031-lincoln-mustangs' },
  { school: 'lowell', division: 'aaa-d1', sblive: '128394-lowell-cardinals' },
  { school: 'marshall-sf', division: 'aaa-d1', sblive: '160079-marshall-phoenix' },
  { school: 'mission-sf', division: 'aaa-d1', sblive: '160064-mission-bears' },
  { school: 'oconnell', division: 'aaa-d1', sblive: '207697-oconnell-boilermakers' },
  { school: 'wallenberg', division: 'aaa-d1', sblive: '117340-wallenberg-bulldogs' },
  { school: 'washington-sf', division: 'aaa-d1', sblive: '160051-washington-eagles' },
  // ----- aaa-d2 (7) -----
  { school: 'burton', division: 'aaa-d2', sblive: '160069-burton-pumas' },
  { school: 'city-arts-leadership', division: 'aaa-d2', sblive: '573251-cal-academy-hawks' },
  { school: 'june-jordan', division: 'aaa-d2', sblive: '160040-june-jordan-school-of-equity-jaguars' },
  { school: 'lycee-francais', division: 'aaa-d2', sblive: '487881-lycee-francais-de-san-francisco-musketeers' },
  { school: 'ruth-asawa-sota', division: 'aaa-d2', sblive: '117355-the-academy-san-francisco-wolves' },
  { school: 'sf-international', division: 'aaa-d2', sblive: '207878-san-francisco-international-huskies' },
  { school: 'sterne', division: 'aaa-d2', sblive: '573326-sterne-school-dolphins' },
]);
