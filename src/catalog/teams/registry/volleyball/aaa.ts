/**
 * The thirteen AAA girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=volleyball`).
 * Added with the San Francisco Section at the owner's request (2026-12-13).
 *
 * Division membership is the AAA's own: "2026-2027 AAA/CIF SF City Section Girls Volleyball (Varsity) Schedule", the
 * Google Sheet linked from www.cifsf.org's Schedule & Dates page (read 2026-12-13; src/catalog/leagues/config/volleyball/aaa.ts
 * names it), and the Section's 2026 standings:
 *   Division 1: Balboa, Galileo, ICA, Lincoln, Lowell, Mission, Washington
 *   Division 2: Burton, KIPP SF, Marshall, O'Connell, SFI, Wallenberg (and CAL Academy and Sterne, below)
 * Mission won Division 2 in 2025 and moved up; KIPP SF, last in Division 1, moved down (Bylaws Part XII §19(B)(1)(a)).
 * CAL Academy has no MaxPreps girls volleyball team and Sterne's is in no league with no league match, so MaxPreps
 * carries none of their league matches and neither is here (src/catalog/leagues/config/data-quality.ts lists them as not
 * covered). Ruth Asawa SOTA fields only a JV team. MaxPreps calls ICA "Immaculate Conception".
 *
 * Schools are src/catalog/schools/table/sfs.ts. No si.com or VNN ids: the volleyball build reads neither.
 */

import { teamSeeds, type Seed } from '../seed';

export const AAA_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'aaa', [
  // ----- aaa-d1 (7) -----
  { school: 'balboa-sf', division: 'aaa-d1' },
  { school: 'galileo', division: 'aaa-d1' },
  { school: 'ica-sf', division: 'aaa-d1' },
  { school: 'lincoln-sf', division: 'aaa-d1' },
  { school: 'lowell', division: 'aaa-d1' },
  { school: 'mission-sf', division: 'aaa-d1' },
  { school: 'washington-sf', division: 'aaa-d1' },
  // ----- aaa-d2 (6) -----
  { school: 'burton', division: 'aaa-d2' },
  { school: 'kipp-sf', division: 'aaa-d2' },
  { school: 'marshall-sf', division: 'aaa-d2' },
  { school: 'oconnell', division: 'aaa-d2' },
  { school: 'sf-international', division: 'aaa-d2' },
  { school: 'wallenberg', division: 'aaa-d2' },
]);
