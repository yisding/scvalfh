/**
 * The 13 WBAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added with the WCAL at the owner's request (2026-11-14); the basketball build does not have them.
 *
 * Division membership is the WBAL's own: the varsity tables of "2026-27 WBAL Girls Soccer Standings"
 * (hs.wbalsports.org/socstg.html, read 2026-11-14) and the two division schedules beside it:
 *   Foothill: Castilleja, Crystal, The King's Academy, Menlo, Notre Dame Belmont, Presentation, Sacred Heart Prep
 *   Skyline : Eastside College Prep, Harker, Mercy, Notre Dame San Jose, Pinewood, Priory
 * MaxPreps' "West Bay - Skyline" girls soccer table (standings read 2026-11-14) holds the same six; its "West Bay
 * - Foothill" table has six rows, because MaxPreps keeps Presentation's girls soccer team in no league
 * (team-context leagueId all zeros): see `maxprepsMissing`.
 *
 * A school's id is MaxPreps' school id; the slug, name, short name and abbr are ours (Presentation's are field
 * hockey's). The two Notre Dames are named as the WBAL names them, "Notre Dame Belmont" and "Notre Dame San
 * Jose" (MaxPreps calls both "Notre Dame"), so neither has the bare name as an alias. The acronym, mascot and
 * city are each team's `schoolNameAcronym`, `schoolMascot` and `schoolCity` in MaxPreps' team-context payload,
 * the colors its `schoolColor1` / `schoolColor2` on its division's girls soccer standings (Presentation's, in no
 * table, its team-context colors), and `maxprepsPath` the team's girls soccer page (all read 2026-11-14).
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games page
 * (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-21: name, mascot, city, Varsity, the school
 * id in `team.school`), found through si.com's WBAL standings pages or its team search; never guessed.
 * No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const WBAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'wbal', [
  // ----- Foothill (7) -----
  { school: 'castilleja', division: 'foothill', sblive: '354702-castilleja-gators' },
  { school: 'crystal-springs', division: 'foothill', sblive: '400580-crystal-springs-uplands-gryphons' },
  { school: 'kings-academy', division: 'foothill', sblive: '400762-kings-academy-knights' },
  { school: 'menlo', division: 'foothill', sblive: '354636-menlo-school-knights' },
  { school: 'notre-dame-belmont', division: 'foothill', sblive: '361555-notre-dame-tigers' },
  { school: 'presentation', division: 'foothill', sblive: '359174-presentation-panthers' },
  { school: 'sacred-heart-prep', division: 'foothill', sblive: '354499-sacred-heart-prep-gators' },
  // ----- Skyline (6) -----
  { school: 'eastside', division: 'skyline', sblive: '362143-eastside-college-prep-panthers' },
  { school: 'harker', division: 'skyline', sblive: '354602-harker-eagles' },
  { school: 'mercy-burlingame', division: 'skyline', sblive: '354496-mercy-crusaders' },
  { school: 'notre-dame-san-jose', division: 'skyline', sblive: '359178-notre-dame-regents' },
  { school: 'pinewood', division: 'skyline', sblive: '400951-pinewood-panthers' },
  { school: 'priory', division: 'skyline', sblive: '354467-woodside-priory-panthers' },
]);
