/**
 * The 12 BVAL seeds, transcribed from tests/fixtures/seeds/registry-seed.json (verified 2026-10-02;
 * checked field by field by tests/catalog/teams/registry-seeds.test.ts). Membership: the CCS 2026-27 league
 * alignment and bval.org/field-hockey. The BVAL docx grid code 'WG' lives in
 * LEAGUES bval.officialCodes, never in aliases.
 */

import { teamSeeds, type Seed } from '../seed';

export const BVAL_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'bval', [
  // ----- Mt. Hamilton (6) -----
  { school: 'branham', division: 'mt-hamilton', sblive: '458510-branham-bruins' },
  { school: 'christopher', division: 'mt-hamilton', sblive: '458687-christopher-cougars' },
  { school: 'gilroy', division: 'mt-hamilton', sblive: '458690-gilroy-mustangs' },
  { school: 'leigh', division: 'mt-hamilton', sblive: '458515-leigh-longhorns' },
  { school: 'leland', division: 'mt-hamilton', sblive: '459053-leland-chargers' },
  { school: 'willow-glen', division: 'mt-hamilton', sblive: '459057-willow-glen-rams' },
  // ----- Santa Teresa (6; MaxPreps’ table omits Prospect) -----
  { school: 'del-mar', division: 'santa-teresa', sblive: '458513-del-mar-dons' },
  { school: 'live-oak', division: 'santa-teresa', sblive: '458848-live-oak-acorns' },
  { school: 'prospect', division: 'santa-teresa', sblive: '458517-prospect-panthers' },
  { school: 'silver-creek', division: 'santa-teresa', sblive: '547018-silver-creek-raiders' },
  { school: 'sobrato', division: 'santa-teresa', sblive: '458846-ann-sobrato-bulldogs' },
  { school: 'westmont', division: 'santa-teresa', sblive: '458520-westmont-warriors' },
]);
