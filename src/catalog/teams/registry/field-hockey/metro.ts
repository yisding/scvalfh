/**
 * The 9 Metro Conference seeds (CIF San Diego Section: Metro Mesa 5, Metro South Bay 4),
 * transcribed by script from tests/fixtures/seeds/registry-seed-sds.json (verified 2026-10-06;
 * checked field by field by tests/catalog/teams/registry-seeds.test.ts). Seed order is alphabetical within each
 * division.
 *
 * Membership is the Section's 2026-27 League Alignment workbook. MaxPreps' table names do not match
 * the divisions: its "Metro- South Bay" table holds the five Metro Mesa teams, and its "Grossmont"
 * table holds Metro South Bay's El Capitan and Granite Hills plus Santana, which has no 2026
 * varsity game on MaxPreps (LEAGUES metro withdrawnNames and maxprepsExtraRows). Hilltop and
 * Southwest are in no MaxPreps table. Castle Park, Chula Vista, Montgomery and Sweetwater have no
 * 2026 varsity game on MaxPreps or in the Section's power rankings, so they are not seeds
 * (DATA_QUALITY.notCovered).
 *
 * Names, acronyms, mascots and cities come from MaxPreps' team-context payload. Colours come from
 * the MaxPreps standings row, else (commented per team) from team-context's
 * schoolColor1/schoolColor2: the same MaxPreps school-colour fields, equal for all 34 SoCal teams
 * that have both. Those carry colorSource 'maxpreps-standings', as Prospect's do, because the only
 * other value, 'placeholder', means invented colours. si.com team ids, slugs and school ids were
 * harvested from si.com league and team pages on 2026-10-06, never guessed; si.com's league buckets
 * are stale (it files Hilltop and Southwest under Metro Mesa) and are never membership evidence.
 * si.com's team search lists two other teams named Granite Hills and one named Southwest (El
 * Centro), so those names are statewide namesakes (STATEWIDE_AMBIGUOUS in src/ingest/sources/sblive/identity.ts)
 * and resolve on si.com by id only.
 */

import { teamSeeds, type Seed } from '../seed';

export const METRO_SEEDS: readonly Seed[] = teamSeeds('field-hockey', 'metro', [
  // ----- Metro Mesa (5; MaxPreps' table for these five is named 'Metro- South Bay') -----
  { school: 'bonita-vista', division: 'metro-mesa', sblive: '459119-bonita-vista-barons' },
  { school: 'eastlake', division: 'metro-mesa', sblive: '459128-eastlake-titans' },
  { school: 'helix', division: 'metro-mesa', sblive: '458715-helix-highlanders' },
  { school: 'olympian', division: 'metro-mesa', sblive: '480708-olympian-eagles' },
  { school: 'otay-ranch', division: 'metro-mesa', sblive: '459134-otay-ranch-mustangs' },
  // ----- Metro South Bay (4; MaxPreps' 'Grossmont' table holds two of them) -----
  { school: 'el-capitan', division: 'metro-south-bay', sblive: '458711-el-capitan-vaqueros' },
  {
    school: 'granite-hills',
    division: 'metro-south-bay',
    // si.com also lists Granite Hills of Porterville (554634) and of Apple Valley (458466), so 'Granite
    // Hills' is in STATEWIDE_AMBIGUOUS (src/ingest/sources/sblive/identity.ts) and si.com sides resolve to this team by these
    // ids only.
    sblive: '458713-granite-hills-eagles',
  },
  { school: 'hilltop', division: 'metro-south-bay', sblive: '459131-hilltop-lancers' },
  { school: 'southwest', division: 'metro-south-bay', sblive: '459138-southwest-sd-raiders' },
]);
