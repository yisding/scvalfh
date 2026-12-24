/**
 * The 15 SCVAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`).
 *
 * Division membership comes from the two official SCVAL boys basketball schedules (scval.com):
 *   De Anza  : https://scval.com/winterSports/26-27%20SCVAL%20BB%20Schedule%20DA%20Boys%20Final%20Revised%205_4_26_1.pdf
 *              "Teams: Gunn, Homestead, Los Gatos, Lynbrook, Milpitas, Mtn. View, Palo Alto" (revised 5/4/2026)
 *   El Camino: https://scval.com/winterSports/26-27%20SCVAL%20BB%20Schedule%20EC%20Boys%20Final_revSep25.pdf
 *              "Teams: Cupertino, Fremont, Los Altos, MacDonald, Monta Vista, Santa Clara, Saratoga, Wilcox"
 *              (3/17/2026)
 * MaxPreps' Santa Clara Valley - De Anza and Santa Clara Valley - El Camino boys basketball tables list the
 * same seven and the same eight (standings read 2026-11-10), so no team is missing from either.
 *
 * A school's id, slug, name, short name, abbr, acronym, mascot, city and aliases are the school's, the same
 * as in the soccer registry (src/catalog/teams/registry/soccer/scval.ts), which holds the same 15 schools; the
 * divisions are basketball's own (Los Altos and Santa Clara play El Camino here, Lynbrook and Milpitas De Anza). Colors
 * are each team's `schoolColor1` / `schoolColor2` on MaxPreps' boys basketball standings, and `maxprepsPath` is that
 * row's `teamCanonicalUrl` (a boys basketball team page is `/basketball/`, with no gender segment).
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com boys basketball
 * games page (si.com/high-school/stats/california/basketball/teams/<id>-<slug>/games, 2026-11-21: name, mascot, city,
 * Varsity, the school id in `team.school`), found through si.com's SCVAL standings pages or its team search; never
 * guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const SCVAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'scval', [
  // ----- De Anza (7) -----
  { school: 'gunn', division: 'de-anza', sblive: '158950-gunn-titans' },
  { school: 'homestead', division: 'de-anza', sblive: '155793-homestead-mustangs' },
  { school: 'los-gatos', division: 'de-anza', sblive: '157691-los-gatos-wildcats' },
  { school: 'lynbrook', division: 'de-anza', sblive: '155797-lynbrook-vikings' },
  { school: 'milpitas', division: 'de-anza', sblive: '158118-milpitas-trojans' },
  { school: 'mountain-view', division: 'de-anza', sblive: '158427-mountain-view-spartans' },
  { school: 'palo-alto', division: 'de-anza', sblive: '158955-palo-alto-vikings' },
  // ----- El Camino (8) -----
  { school: 'cupertino', division: 'el-camino', sblive: '155783-cupertino-pioneers' },
  { school: 'fremont', division: 'el-camino', sblive: '155788-fremont-firebirds' },
  { school: 'los-altos', division: 'el-camino', sblive: '158423-los-altos-eagles' },
  { school: 'macdonald', division: 'el-camino', sblive: '590280-macdonald-condor' },
  { school: 'monta-vista', division: 'el-camino', sblive: '155803-monta-vista-matadors' },
  { school: 'santa-clara', division: 'el-camino', sblive: '160359-santa-clara-bruins' },
  { school: 'saratoga', division: 'el-camino', sblive: '157696-saratoga-falcons' },
  { school: 'wilcox', division: 'el-camino', sblive: '160353-wilcox-chargers' },
]);
