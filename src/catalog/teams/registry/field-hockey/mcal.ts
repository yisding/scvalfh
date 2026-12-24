/**
 * The 9 MCAL seeds (North Coast Section), transcribed from tests/fixtures/seeds/registry-seed-ncs.json
 * (verified 2026-10-02; checked field by field by tests/catalog/teams/registry-seeds.test.ts). Seed order is the
 * MCAL spring draw order (AW 1 … MA 9). The schedule-PDF codes live in LEAGUES mcal.officialCodes;
 * University (San Francisco) carries no bare "University" alias, which is ambiguous statewide.
 */

import { teamSeeds, type Seed } from '../seed';

export const MCAL_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'mcal', [
  // ----- Marin County (9) -----
  { school: 'archie-williams', division: 'marin-county', sblive: '487100-archie-williams-falcons' },
  { school: 'redwood', division: 'marin-county', sblive: '459143-redwood-giants' },
  { school: 'tamalpais', division: 'marin-county', sblive: '486964-tamalpais-red-tailed-hawks' },
  { school: 'berkeley', division: 'marin-county', sblive: '458485-berkeley-yellowjackets' },
  { school: 'lick-wilmerding', division: 'marin-county', sblive: '487098-lickwilmerding-tigers' },
  { school: 'university-sf', division: 'marin-county', sblive: '456869-university-red-devils' },
  { school: 'marin-catholic', division: 'marin-county', sblive: '456834-marin-catholic-wildcats' },
  { school: 'convent-sacred-heart', division: 'marin-county', sblive: '512325-convent-stuart-hall-knights' },
  {
    school: 'marin-academy',
    division: 'marin-county',
    // No si.com page on 2026-10-02. Read 2026-11-03: the varsity games page (team 575124, level
    // "Varsity", school 257 "/california/schools/257-marin-academy") lists JV 575146 in `otherTeams`,
    // and the JV page lists this one back.
    sblive: '575124-marin-academy-wildcats',
  },
]);
