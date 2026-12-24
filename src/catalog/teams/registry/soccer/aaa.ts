/**
 * The thirteen AAA girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added with the San Francisco Section at the owner's request (2026-12-07).
 *
 * Division membership is the AAA's own: "AAA/CIF SF City Section Girls Soccer (Varsity) Schedule - (Winter
 * 2026-2027)", the Google Sheet linked from www.cifsf.org's Schedule & Dates page (read 2026-12-07;
 * src/catalog/leagues/config/soccer/aaa.ts names it):
 *   Division I : Balboa, Galileo, ICA, Lincoln, Lowell, Washington
 *   Division II: Burton, CAL Academy, Marshall, Mission, O'Connell, RASOTA (Ruth Asawa SOTA, whose team MaxPreps and
 *                si.com still list as The Academy - San Francisco: src/catalog/schools/table/sfs.ts), SFI
 * MaxPreps keeps one "Academic Athletic Association" table for both; the league config records it.
 *
 * Schools are src/catalog/schools/table/sfs.ts. si.com: each school's girls soccer team (the `<id>-<slug>` of its games page),
 * read 2026-12-07 from each team's own si.com page, found through si.com's team search by name and city; never
 * guessed. si.com lists Immaculate Conception as "ICA Cristo Rey Academy" and City Arts and Leadership Academy as
 * "CAL Academy". No VNN site ids.
 */

import { teamSeeds, type Seed } from '../seed';

export const AAA_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'aaa', [
  // ----- aaa-d1 (6) -----
  { school: 'balboa-sf', division: 'aaa-d1', sblive: '367883-balboa-buccaneers' },
  { school: 'galileo', division: 'aaa-d1', sblive: '367887-galileo-lions' },
  { school: 'ica-sf', division: 'aaa-d1', sblive: '354469-ica-cristo-rey-academy-spartans' },
  { school: 'lincoln-sf', division: 'aaa-d1', sblive: '367879-lincoln-mustangs' },
  { school: 'lowell', division: 'aaa-d1', sblive: '367896-lowell-cardinals' },
  { school: 'washington-sf', division: 'aaa-d1', sblive: '367891-washington-eagles' },
  // ----- aaa-d2 (7) -----
  { school: 'burton', division: 'aaa-d2', sblive: '367900-burton-pumas' },
  { school: 'city-arts-leadership', division: 'aaa-d2', sblive: '573275-cal-academy-hawks' },
  { school: 'marshall-sf', division: 'aaa-d2', sblive: '367904-marshall-phoenix' },
  { school: 'mission-sf', division: 'aaa-d2', sblive: '367898-mission-bears' },
  { school: 'oconnell', division: 'aaa-d2', sblive: '400903-oconnell-boilermakers' },
  { school: 'ruth-asawa-sota', division: 'aaa-d2', sblive: '367881-the-academy-san-francisco-wolves' },
  { school: 'sf-international', division: 'aaa-d2', sblive: '401045-san-francisco-international-huskies' },
]);
