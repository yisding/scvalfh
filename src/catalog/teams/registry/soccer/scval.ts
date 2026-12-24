/**
 * The 15 SCVAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=soccer`).
 *
 * Division membership comes from the two official SCVAL girls soccer schedules (scval.com, dated 4/20/2026):
 *   De Anza  : https://scval.com/winterSports/26-27%20SCVAL%20Soccer%20Girls%20DA%20Schedule%20Final_sept17.pdf
 *              "Gunn, Homestead, Los Altos, Los Gatos, Mtn. View, Palo Alto, Santa Clara"
 *   El Camino: https://scval.com/winterSports/26-27%20SCVAL%20Soccer%20Girls%20EC%20Schedule%20Final_sept17.pdf
 *              "Cupertino, Fremont, Lynbrook, MacDonald, Milpitas, Monta Vista, Saratoga, Wilcox"
 * MaxPreps' SCVAL - De Anza table lists the same seven; its SCVAL - El Camino table lists seven, without
 * Fremont, whose girls soccer team MaxPreps keeps in no league (team-context leagueId all zeros, read
 * 2026-11-06): see `maxprepsMissing` in src/catalog/leagues/config/soccer/scval.ts.
 *
 * A school's id, slug, name, short name, abbr, acronym, mascot and city are the school's,
 * shared with the field hockey registry (src/catalog/teams/registry/field-hockey/scval.ts) where the school is in both.
 * Gunn, Mountain View, MacDonald, Milpitas and Wilcox are new here; their mascots, cities and acronyms are MaxPreps'
 * team-context fields. Colors are each team's `schoolColor1` / `schoolColor2` on MaxPreps' girls soccer standings.
 * Abbrs are OURS: MN for Mountain View, because Monta Vista keeps its MV.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games
 * page (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-21: name, mascot, city,
 * Varsity, the school id in `team.school`), found through si.com's SCVAL standings pages or its team search; never
 * guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const SCVAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'scval', [
  // ----- De Anza (7) -----
  { school: 'gunn', division: 'de-anza', sblive: '367042-gunn-titans' },
  { school: 'homestead', division: 'de-anza', sblive: '364703-homestead-mustangs' },
  { school: 'los-altos', division: 'de-anza', sblive: '366649-los-altos-eagles' },
  { school: 'los-gatos', division: 'de-anza', sblive: '366144-los-gatos-wildcats' },
  { school: 'mountain-view', division: 'de-anza', sblive: '366655-mountain-view-spartans' },
  { school: 'palo-alto', division: 'de-anza', sblive: '367048-palo-alto-vikings' },
  { school: 'santa-clara', division: 'de-anza', sblive: '368141-santa-clara-bruins' },
  // ----- El Camino (8) -----
  { school: 'cupertino', division: 'el-camino', sblive: '364695-cupertino-pioneers' },
  { school: 'fremont', division: 'el-camino', sblive: '364700-fremont-firebirds' },
  { school: 'lynbrook', division: 'el-camino', sblive: '364709-lynbrook-vikings' },
  { school: 'macdonald', division: 'el-camino', sblive: '609038-macdonald' },
  { school: 'milpitas', division: 'el-camino', sblive: '366424-milpitas-trojans' },
  { school: 'monta-vista', division: 'el-camino', sblive: '364713-monta-vista-matadors' },
  { school: 'saratoga', division: 'el-camino', sblive: '366149-saratoga-falcons' },
  { school: 'wilcox', division: 'el-camino', sblive: '368138-wilcox-chargers' },
]);
