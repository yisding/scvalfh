/**
 * The 7 PCAL seeds, transcribed from tests/fixtures/seeds/registry-seed.json (verified 2026-10-02;
 * checked field by field by tests/catalog/teams/registry-seeds.test.ts). PCAL plays one division. York (grid slot
 * CAT/YOR) is JV only and is not a member. The PDF grid codes (CAR, GRE, HOL, MON, SAL, CAT, SCAT,
 * CAT/YOR, STE) live in LEAGUES pcal.officialCodes, never in aliases.
 */

import { teamSeeds, type Seed } from '../seed';

export const PCAL_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'pcal', [
  // ----- PCAL (7) -----
  {
    school: 'carmel',
    division: 'pcal',
    abbr: 'CA',
    sblive: '458529-carmel-padres',
    aliases: ['Carmel', 'CARMEL', 'Carmel Padres', 'Carmel High School'],
  },
  {
    school: 'greenfield',
    division: 'pcal',
    sblive: '458776-greenfield-bruins',
    aliases: ['Greenfield', 'GREENFIELD', 'Greenfield Bruins', 'Greenfield High School'],
  },
  {
    school: 'hollister',
    division: 'pcal',
    sblive: '459010-hollister-haybalers',
    aliases: [
      'Hollister', 'HOLLISTER', 'Hollister Haybalers', 'San Benito', 'San Benito High School', 'San Benito Haybalers',
      'Hollister (San Benito)',
    ],
  },
  {
    school: 'monterey',
    division: 'pcal',
    sblive: '458839-monterey-toreadores',
    aliases: ['Monterey', 'MONTEREY', 'Monterey Toreadors', 'Monterey Toreadores', 'Monterey High School'],
  },
  {
    school: 'salinas',
    division: 'pcal',
    sblive: '459009-salinas-cowboys',
    aliases: ['Salinas', 'SALINAS', 'Salinas Cowboys', 'Salinas High School'],
  },
  { school: 'santa-catalina', division: 'pcal', sblive: '458109-santa-catalina-cougars' },
  {
    school: 'stevenson',
    division: 'pcal',
    abbr: 'ST',
    sblive: '456854-stevenson-pirates',
    aliases: [
      'Stevenson', 'STEVENSON', 'Stevenson Pirates', 'Stevenson School', 'Robert Louis Stevenson',
      'Robert Louis Stevenson School', 'Stevenson (Pebble Beach)',
    ],
  },
]);
