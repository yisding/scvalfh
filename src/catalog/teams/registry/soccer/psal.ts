/**
 * The fourteen PSAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added with the PCAL at the owner's request (2026-11-25).
 *
 * Division membership is the PSAL's own: "PSAL Girls Winter Soccer 2026-27", the Google Sheet linked from the league's
 * Governance page (read 2026-11-25; src/catalog/leagues/config/soccer/psal.ts names it):
 *   Bay    : Cristo Rey, Design Tech, KIPP San Jose, LCPA, Nueva, Oceana, Thomas More
 *   Central: ACE Charter, Cindy Avitia, KIPP Esperanza, KIPP Navigate, Summit Prep, Summit Shasta, Summit Tahoma
 * MaxPreps' "PSAL - Bay" and "PSAL - Central" girls soccer tables (standings read 2026-11-25) hold the same fourteen.
 *
 * A school's id is MaxPreps' school id; the slug, short name and abbr are ours. The name is MaxPreps' (Thomas More,
 * which MaxPreps calls "More", has the league's name, with MaxPreps' as an alias); the mascot, city, acronym and colors
 * are each team's own row of MaxPreps' girls soccer schedule payloads (`color1` / `color2`), and `maxprepsPath` that
 * row's `teamCanonicalUrl`, all read 2026-11-25. Cindy Avitia's row carries one color, so its badge has the neutral
 * placeholder pair.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games
 * page (2026-11-25: name, Varsity, the school id in `team.school`), found through si.com's team search by name and
 * city; never guessed. si.com lists The Nueva School twice in San Mateo: ours is the entry with the school id and the
 * JV team (401146), not the bare 485731. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const PSAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'psal', [
  // ----- psal-bay (7) -----
  { school: 'cristo-rey-san-jose', division: 'psal-bay', sblive: '486108-cristo-rey-lions' },
  { school: 'design-tech', division: 'psal-bay', sblive: '400601-design-tech-dragons' },
  { school: 'kipp-san-jose', division: 'psal-bay', sblive: '364294-kipp-san-jose-collegiate-wolfpack' },
  {
    school: 'latino-college-prep',
    division: 'psal-bay',
    sblive: '364296-latino-college-preparatory-academy-golden-eagles',
  },
  { school: 'oceana', division: 'psal-bay', sblive: '365428-oceana-sharks' },
  { school: 'nueva', division: 'psal-bay', sblive: '401146-the-nueva-school-mavericks' },
  { school: 'thomas-more', division: 'psal-bay', sblive: '360918-more-knights' },
  // ----- psal-central (7) -----
  { school: 'ace-charter', division: 'psal-central', sblive: '487605-ace-charter-cheetahs' },
  { school: 'cindy-avitia', division: 'psal-central', sblive: '400383-alpha-cindy-avitia-jaguars' },
  { school: 'kipp-esperanza', division: 'psal-central', sblive: '581858-kipp-esperanza' },
  { school: 'kipp-navigate', division: 'psal-central', sblive: '581745-kipp-navigate-college-prep' },
  { school: 'summit-prep', division: 'psal-central', sblive: '401119-summit-preparatory-huskies' },
  { school: 'summit-shasta', division: 'psal-central', sblive: '401124-summit-shasta-black-bears' },
  { school: 'summit-tahoma', division: 'psal-central', sblive: '401127-summit-tahoma-thunderbirds' },
]);
