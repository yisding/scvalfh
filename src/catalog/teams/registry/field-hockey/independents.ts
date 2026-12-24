/**
 * The 5 LA independents (Bonita, Chaminade, Glendora, Harvard-Westlake, Thousand Oaks),
 * transcribed by script from tests/fixtures/seeds/registry-seed-ss.json (verified 2026-10-06; checked field
 * by field by tests/catalog/teams/registry-seeds.test.ts). Seed order is alphabetical.
 *
 * Five Southern Section schools in no field hockey league, grouped by this site (LEAGUES 'independents',
 * `independents: true`, classification 'membership': the table counts their games against each other).
 * Glendora, Harvard-Westlake and Thousand Oaks are each the only field hockey team in their all-sports
 * MaxPreps league for 2026-27 (Palomares, League B, Marmonte), as in 2025-26. Bonita and Chaminade sit in
 * MaxPreps' and si.com's 2026-27 Sunset tables, but MaxPreps marks none of their 2026 games against the
 * five Orange County Sunset teams as a league game, and both play every other independent home and away,
 * so they are independents here (owner decision, 2026-10-06; DESIGN §24.10), not Sunset seeds.
 *
 * Names, acronyms, mascots and cities come from MaxPreps' team-context payload. Bonita's and Chaminade's
 * colours come from their MaxPreps Sunset standings rows; the other three have no standings row with another
 * field hockey team, so theirs come from team-context's schoolColor1/schoolColor2, as for the five zero-GUID
 * Sunset teams (src/catalog/teams/registry/field-hockey/sunset.ts header): the same MaxPreps school-colour fields, colorSource
 * 'maxpreps-standings'. si.com team ids, slugs and school ids were harvested from the si.com league pages
 * 4249-sunset (Bonita, Chaminade), 4235-palomares, 4207-league-b and 4213-marmonte (each also lists
 * placeholder rows with no games), never guessed; the si.com team search finds no namesake of any of the
 * five names.
 */

import { teamSeeds, type Seed } from '../seed';

export const INDEPENDENTS_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'independents', [
  // ----- LA independents (5; no MaxPreps table groups them: all five are maxprepsMissing) -----
  { school: 'bonita', division: 'independents', sblive: '458494-bonita-bearcats' },
  { school: 'chaminade', division: 'independents', sblive: '456824-chaminade-eagles' },
  { school: 'glendora', division: 'independents', sblive: '458698-glendora-tartans' },
  { school: 'harvard-westlake', division: 'independents', sblive: '458394-harvardwestlake-wolverines' },
  { school: 'thousand-oaks', division: 'independents', sblive: '458583-thousand-oaks-lancers' },
]);
