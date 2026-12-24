/**
 * The 12 City Conference seeds (CIF San Diego Section: City Western 6, City Eastern 6), transcribed
 * by script from tests/fixtures/seeds/registry-seed-sds.json (verified 2026-10-06; checked field by
 * field by tests/catalog/teams/registry-seeds.test.ts). Seed order is alphabetical within each division.
 *
 * Membership is the Section's 2026-27 League Alignment workbook. MaxPreps' City - Eastern table
 * omits Patrick Henry, whose City Eastern games MaxPreps does not mark as league games, and lists
 * Madison, which has no 2026 varsity game on MaxPreps (LEAGUES city withdrawnNames and
 * maxprepsExtraRows). Mission Bay also plays City Eastern teams in games MaxPreps marks as league
 * games; those count in neither division's table.
 *
 * Names, acronyms, mascots and cities come from MaxPreps' team-context payload. Colours come from
 * the MaxPreps standings row, else (commented per team) from team-context's
 * schoolColor1/schoolColor2: the same MaxPreps school-colour fields, equal for all 34 SoCal teams
 * that have both. Those carry colorSource 'maxpreps-standings', as Prospect's do, because the only
 * other value, 'placeholder', means invented colours. si.com team ids, slugs and school ids were
 * harvested from si.com league and team pages on 2026-10-06, never guessed; si.com's league buckets
 * are stale (it files Patrick Henry under City Western) and are never membership evidence.
 */

import { teamSeeds, type Seed } from '../seed';

export const CITY_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'city', [
  // ----- City Western (6) -----
  { school: 'bishops', division: 'city-western', sblive: '456843-bishops-knights' },
  { school: 'canyon-hills', division: 'city-western', sblive: '459034-canyon-hills-rattlers' },
  { school: 'cathedral-catholic', division: 'city-western', sblive: '458202-cathedral-catholic-dons' },
  { school: 'la-jolla', division: 'city-western', sblive: '459019-la-jolla-vikings' },
  { school: 'mission-bay', division: 'city-western', sblive: '459025-mission-bay-buccaneers' },
  { school: 'scripps-ranch', division: 'city-western', sblive: '459032-scripps-ranch-falcons' },
  // ----- City Eastern (6; MaxPreps' table omits Patrick Henry and lists Madison) -----
  { school: 'clairemont', division: 'city-eastern', sblive: '459017-clairemont-chieftains' },
  { school: 'la-jolla-country-day', division: 'city-eastern', sblive: '456865-la-jolla-country-day-torreys' },
  { school: 'mira-mesa', division: 'city-eastern', sblive: '459023-mira-mesa-marauders' },
  {
    school: 'patrick-henry',
    // Membership from the CIF-SDS 2026-27 League Alignment only: MaxPreps' City - Eastern table omits it and
    // marks none of its ten City Eastern games as league games.
    division: 'city-eastern',
    sblive: '464779-patrick-henry-patriots',
  },
  { school: 'point-loma', division: 'city-eastern', sblive: '459029-point-loma-pointers' },
  { school: 'university-city', division: 'city-eastern', sblive: '459037-university-city-centurions' },
]);
