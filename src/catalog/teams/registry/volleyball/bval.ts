/**
 * The 26 BVAL girls volleyball seeds, 2026 (the volleyball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=volleyball`).
 *
 * Division membership is BVAL's own: bval.org/girls-volleyball/ and the four 2026 division schedules it links
 * (read 2026-11-14; src/catalog/leagues/config/volleyball/bval.ts names them):
 *   Mt. Hamilton  : Branham, Evergreen Valley, Leigh, Leland, Pioneer, Westmont
 *   Santa Teresa  : Christopher, Gilroy, Piedmont Hills, Santa Teresa, Silver Creek, Sobrato
 *   Almaden Valley: Del Mar, Gunderson, Lincoln, Live Oak, Prospect, Willow Glen
 *   West Valley   : Andrew Hill, Independence, James Lick, Mt. Pleasant, Oak Grove, Overfelt, San Jose, Yerba Buena
 * MaxPreps' four BVAL girls volleyball leagues (BVAL - Mt. Hamilton, - Santa Teresa, - Almaden Valley and
 * - West Valley) hold the same teams (standings read 2026-11-14).
 *
 * A school's id, slug, name, short name, abbr, acronym, mascot, city, colors and aliases are the school's, the
 * same as in the basketball registry (src/catalog/teams/registry/basketball/bval.ts), which holds the same 26 schools.
 * `maxprepsPath` is each team's `canonicalUrl` on its MaxPreps volleyball page. Abbrs are OURS.
 *
 * No si.com or VNN ids: the volleyball build reads neither.
 */

import { teamSeeds, type Seed } from '../seed';

export const BVAL_VOLLEYBALL_SEEDS: readonly Seed[] = teamSeeds('volleyball', 'bval', [
  // ----- Mt. Hamilton (6) -----
  { school: 'branham', division: 'mt-hamilton' },
  { school: 'evergreen-valley', division: 'mt-hamilton' },
  { school: 'leigh', division: 'mt-hamilton' },
  { school: 'leland', division: 'mt-hamilton' },
  { school: 'pioneer', division: 'mt-hamilton' },
  { school: 'westmont', division: 'mt-hamilton' },
  // ----- Santa Teresa (6) -----
  { school: 'christopher', division: 'santa-teresa' },
  { school: 'gilroy', division: 'santa-teresa' },
  { school: 'piedmont-hills', division: 'santa-teresa' },
  { school: 'santa-teresa', division: 'santa-teresa' },
  { school: 'silver-creek', division: 'santa-teresa' },
  { school: 'sobrato', division: 'santa-teresa' },
  // ----- Almaden Valley (6) -----
  { school: 'del-mar', division: 'almaden-valley' },
  { school: 'gunderson', division: 'almaden-valley' },
  { school: 'lincoln', division: 'almaden-valley' },
  { school: 'live-oak', division: 'almaden-valley' },
  { school: 'prospect', division: 'almaden-valley' },
  { school: 'willow-glen', division: 'almaden-valley' },
  // ----- West Valley (8) -----
  { school: 'andrew-hill', division: 'west-valley' },
  { school: 'independence', division: 'west-valley' },
  { school: 'james-lick', division: 'west-valley' },
  { school: 'mt-pleasant', division: 'west-valley' },
  { school: 'oak-grove', division: 'west-valley' },
  { school: 'overfelt', division: 'west-valley' },
  { school: 'san-jose', division: 'west-valley' },
  { school: 'yerba-buena', division: 'west-valley' },
]);
