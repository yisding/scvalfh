/**
 * The eleven Valley Athletic League schools, girls soccer 2026-27 (the `val-soccer` build's registry:
 * src/catalog/teams/teams.ts).
 *
 * Membership is the VAL's own: valleyal.org's Schools page (content/8260, read 2026-11-21) lists the eleven middle
 * schools of the Cupertino Union, Los Altos, Mountain View Whisman and Sunnyvale school districts, and both girls
 * soccer schedule pages (7th/8th and 6th/7th grade, src/catalog/sports/val-soccer.ts) carry the same eleven teams. The
 * two part-time participants the Schools page names, McAuliffe and Redwood Middle School, play no girls soccer game on
 * either page.
 *
 * MaxPreps carries none of these schools, so nothing here is MaxPreps': a school's id is ours, `val-<slug>`, never a
 * GUID, and `maxprepsPath` is null. Each `aliases` list starts with the team's name as the schedule pages print it
 * ('Blach Falcons'), which is how src/ingest/pipeline/steps/teamsideline-step.ts reads a row; then the school's name as
 * the Schools page gives it. The mascot is that team name's second word, the city each school's address on the pages'
 * field links (src/catalog/schools/table). The VAL publishes no school colours, so every team has the same neutral
 * pair, marked 'placeholder'. Cupertino Middle School and Sunnyvale Middle School share a name with a high school on
 * the other sites, so their slugs say so ('cupertino-ms', 'sunnyvale-ms').
 */

import { teamSeeds, type Seed } from '../seed';

export const VAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('val-soccer', 'val', [
  { school: 'blach', division: 'val' },
  { school: 'columbia', division: 'val' },
  { school: 'crittenden', division: 'val' },
  { school: 'cupertino-ms', division: 'val' },
  { school: 'egan', division: 'val' },
  { school: 'graham', division: 'val' },
  { school: 'hyde', division: 'val' },
  { school: 'kennedy', division: 'val' },
  { school: 'lawson', division: 'val' },
  { school: 'miller', division: 'val' },
  { school: 'sunnyvale-ms', division: 'val' },
]);
