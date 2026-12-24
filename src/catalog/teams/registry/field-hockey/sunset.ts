/**
 * The 8 Sunset seeds (the CIF Southern Section's field hockey Sunset), transcribed by script from
 * tests/fixtures/seeds/registry-seed-ss.json (verified 2026-10-06; checked field by field by
 * tests/catalog/teams/registry-seeds.test.ts). Seed order is alphabetical.
 *
 * The Sunset here is a field-hockey-only grouping of eight Southern Section schools in Orange and
 * Riverside counties, not the all-sports Sunset League. No Sunset document (site, bylaws, schedule
 * or standings) was found, so membership rests on MaxPreps: its 2024-25 and 2025-26 Sunset tables
 * list these eight and two more, Bonita and Chaminade, and in 2026-27 the eight play the games
 * MaxPreps marks as Sunset league games. Bonita and Chaminade are seeds of src/catalog/teams/registry/field-hockey/independents.ts
 * instead (owner decision, 2026-10-06; DESIGN §24.10): MaxPreps marks none of their 2026 games against
 * the five Orange County schools as a league game, and both play every other independent home and
 * away. MaxPreps' 2026-27 table lists three of the eight (Chaparral, Great Oak, Temecula Valley) with
 * those two; the five Orange County schools carry an all-zero league id this season (LEAGUES sunset
 * maxprepsMissing). si.com files Chaparral and Temecula Valley under "Southwestern": si.com league
 * buckets are never membership evidence. Mayfair (no 2026 varsity game on MaxPreps) is not a seed
 * (DATA_QUALITY.notCovered).
 *
 * Names, acronyms, mascots and cities come from MaxPreps' team-context payload. Colours come from
 * the MaxPreps standings row, else (commented per team) from team-context's
 * schoolColor1/schoolColor2: the same MaxPreps school-colour fields, equal for all 34 SoCal teams
 * that have both. Those carry colorSource 'maxpreps-standings', as Prospect's do, because the only
 * other value, 'placeholder', means invented colours. si.com team ids, slugs and school ids were
 * harvested from si.com league and team pages on 2026-10-06, never guessed. si.com's team search
 * lists a second Marina (Marina, CA), so "Marina" is a statewide namesake (STATEWIDE_AMBIGUOUS in
 * src/ingest/sources/sblive/identity.ts) and resolves on si.com by id only; the other seven names are unique there.
 */

import { teamSeeds, type Seed } from '../seed';

export const SUNSET_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'sunset', [
  // ----- Sunset (8; MaxPreps' 2026-27 table lists three of them: the Orange County five are maxprepsMissing) -----
  { school: 'chaparral', division: 'sunset', sblive: '459144-chaparral-pumas' },
  { school: 'edison', division: 'sunset', sblive: '458743-edison-chargers' },
  { school: 'fountain-valley', division: 'sunset', sblive: '458744-fountain-valley-barons' },
  { school: 'great-oak', division: 'sunset', sblive: '459145-great-oak-wolfpack' },
  { school: 'huntington-beach', division: 'sunset', sblive: '458746-huntington-beach-oilers' },
  {
    school: 'marina',
    division: 'sunset',
    // si.com also lists a Marina of Marina, CA (500865, no games: the Central Coast school with no 2026-27
    // varsity team), so 'Marina' is in STATEWIDE_AMBIGUOUS (src/ingest/sources/sblive/identity.ts) and si.com sides resolve
    // to this team by these ids only.
    sblive: '458748-marina-vikings',
  },
  { school: 'newport-harbor', division: 'sunset', sblive: '458870-newport-harbor-sailors' },
  { school: 'temecula-valley', division: 'sunset', sblive: '459147-temecula-valley-golden-bears' },
]);
