/**
 * The 15 SCVAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`).
 *
 * Division membership comes from the two official SCVAL girls volleyball schedules (scval.com, both dated
 * 11/18/2025):
 *   De Anza  : https://www.scval.com/fallSports/26-27%20SCVAL%20VB%20-%20G%20DA%20Final.pdf
 *              "Teams: CUPERTINO, HOMESTEAD, LOS ALTOS, LOS GATOS, MiILPITAS, MONTA VISTA, PALO ALTO"
 *   El Camino: https://www.scval.com/fallSports/26-27%20SCVAL%20VB%20-%20G%20EC%20Final.pdf
 *              "TEAMS: FREMONT, GUNN, LYNBROOK, MACDONALD, MTN. VIEW, SANTA CLARA, SARATOGA, WILCOX"
 * MaxPreps' Santa Clara Valley - De Anza and Santa Clara Valley - El Camino girls volleyball leagues name the
 * same seven and the same eight (standings read 2026-11-14).
 *
 * A school's id, slug, name, short name, abbr, acronym, mascot, city, colors and aliases are the school's, the
 * same as in the basketball registry (src/catalog/teams/registry/basketball/scval.ts), which holds the same 15 schools; the
 * divisions are volleyball's own. `maxprepsPath` is each team's `canonicalUrl` on its MaxPreps volleyball page
 * (a girls volleyball team page is `/volleyball/`, with no gender segment).
 *
 * No si.com ids (the volleyball build reads no si.com page) and no VNN site ids (the school calendars are
 * read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const SCVAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'scval', [
  // ----- De Anza (7) -----
  { school: 'cupertino', division: 'de-anza' },
  { school: 'homestead', division: 'de-anza' },
  { school: 'los-altos', division: 'de-anza' },
  { school: 'los-gatos', division: 'de-anza' },
  { school: 'milpitas', division: 'de-anza' },
  { school: 'monta-vista', division: 'de-anza' },
  { school: 'palo-alto', division: 'de-anza' },
  // ----- El Camino (8) -----
  { school: 'fremont', division: 'el-camino' },
  { school: 'gunn', division: 'el-camino' },
  { school: 'lynbrook', division: 'el-camino' },
  { school: 'macdonald', division: 'el-camino' },
  { school: 'mountain-view', division: 'el-camino' },
  { school: 'santa-clara', division: 'el-camino' },
  { school: 'saratoga', division: 'el-camino' },
  { school: 'wilcox', division: 'el-camino' },
]);
