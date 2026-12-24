/**
 * The 19 North County Conference seeds (CIF San Diego Section: Avocado 6, Palomar 7, Valley 6),
 * transcribed by script from tests/fixtures/seeds/registry-seed-sds.json (verified 2026-10-06;
 * checked field by field by tests/catalog/teams/registry-seeds.test.ts). Seed order is alphabetical within each
 * division.
 *
 * Membership is the Section's 2026-27 League Alignment workbook. MaxPreps' Avocado table omits Mt.
 * Carmel and Rancho Bernardo, and MaxPreps publishes no Valley table at all. The workbook lists
 * Rancho Buena Vista under both Palomar and Valley; its league games place it in Palomar.
 *
 * Names, acronyms, mascots and cities come from MaxPreps' team-context payload (Mission Vista's
 * mascot from the school's own site). Colours come from the MaxPreps standings row, else (commented
 * per team) from team-context's schoolColor1/schoolColor2: the same MaxPreps school-colour fields,
 * equal for all 34 SoCal teams that have both. Those carry colorSource 'maxpreps-standings', as
 * Prospect's do, because the only other value, 'placeholder', means invented colours. si.com team
 * ids, slugs and school ids were harvested from si.com league and team pages on 2026-10-06, never
 * guessed; si.com's league buckets are stale (it spreads the Valley six over its Avocado and
 * Palomar pages) and are never membership evidence. si.com's team search lists a second team named
 * Del Norte, Mission Vista, San Marcos and Westview, so those names are statewide namesakes
 * (STATEWIDE_AMBIGUOUS in src/ingest/sources/sblive/identity.ts) and si.com sides with them resolve by id only.
 */

import { teamSeeds, type Seed } from '../seed';

export const NORTH_COUNTY_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'north-county', [
  // ----- Avocado (6; MaxPreps' table omits Mt. Carmel and Rancho Bernardo) -----
  { school: 'canyon-crest-academy', division: 'avocado', sblive: '459041-canyon-crest-academy-ravens' },
  { school: 'la-costa-canyon', division: 'avocado', sblive: '459043-la-costa-canyon-mavericks' },
  { school: 'mt-carmel', division: 'avocado', sblive: '458939-mt-carmel-sundevils' },
  { school: 'rancho-bernardo', division: 'avocado', sblive: '458945-rancho-bernardo-broncos' },
  {
    school: 'san-marcos',
    division: 'avocado',
    // si.com also lists a San Marcos of Santa Barbara (459073), so 'San Marcos' is in STATEWIDE_AMBIGUOUS
    // (src/ingest/sources/sblive/identity.ts) and si.com sides resolve to this team by these ids only.
    sblive: '459066-san-marcos-knights',
  },
  { school: 'torrey-pines', division: 'avocado', sblive: '459049-torrey-pines-falcons' },
  // ----- Palomar (7) -----
  {
    school: 'del-norte',
    division: 'palomar',
    // si.com also lists a Crescent City Del Norte (458609), and shows it playing Tamalpais and Davis on Oct
    // 16, the games MaxPreps gives this team. So 'Del Norte' is in STATEWIDE_AMBIGUOUS
    // (src/ingest/sources/sblive/identity.ts) and si.com sides resolve to this team by these ids only.
    sblive: '458937-del-norte-nighthawks',
  },
  { school: 'fallbrook', division: 'palomar', sblive: '458653-fallbrook-warriors' },
  {
    school: 'mission-vista',
    division: 'palomar',
    // si.com lists a second Mission Vista (480754, located 'Vista, CA', whose games page serves si.com's
    // index); this one carries the games. 'Mission Vista' is in STATEWIDE_AMBIGUOUS
    // (src/ingest/sources/sblive/identity.ts), so si.com sides resolve to this team by these ids only.
    sblive: '464852-mission-vista',
  },
  { school: 'poway', division: 'palomar', sblive: '458942-poway-titans' },
  {
    school: 'rancho-buena-vista',
    // The alignment workbook lists it under both Palomar ('RBV') and Valley ('RANCHO BUENA VISTA'); its
    // league games (Del Norte, Poway, San Dieguito Academy) and MaxPreps' Palomar row place it in Palomar.
    division: 'palomar',
    sblive: '459174-rancho-buena-vista-longhorns',
  },
  { school: 'san-dieguito-academy', division: 'palomar', sblive: '459047-san-dieguito-academy-mustangs' },
  { school: 'valley-center', division: 'palomar', sblive: '459167-valley-center-jaguars' },
  // ----- Valley (6; MaxPreps publishes no Valley table) -----
  { school: 'escondido', division: 'valley', sblive: '458641-escondido-cougars' },
  { school: 'mission-hills', division: 'valley', sblive: '459063-mission-hills-grizzlies' },
  { school: 'sage-creek', division: 'valley', sblive: '464866-sage-creek-bobcats' },
  { school: 'san-pasqual', division: 'valley', sblive: '458644-san-pasqual-golden-eagles' },
  { school: 'vista', division: 'valley', sblive: '464777-vista-panthers' },
  {
    school: 'westview',
    division: 'valley',
    // si.com has a second Westview, the Westview Wildcats of West Los Angeles (464882, which si.com shows
    // playing Sage Creek on Sep 30 and Oct 28), so 'Westview' is in STATEWIDE_AMBIGUOUS
    // (src/ingest/sources/sblive/identity.ts) and si.com sides resolve to this team by these ids only.
    sblive: '458949-westview-wolverines',
  },
]);
