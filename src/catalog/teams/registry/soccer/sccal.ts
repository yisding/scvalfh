/**
 * The six SCCAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added with the PAL at the owner's request (2026-11-21).
 *
 * Membership is the SCCAL's own: "SCCAL 2026-27 Girls Soccer (6 teams)", linked from sccal.org/sports-schedules/
 * (read 2026-11-21; src/catalog/leagues/config/soccer/sccal.ts names it): Aptos, Harbor, San Lorenzo Valley, Santa Cruz,
 * Scotts Valley and Soquel. Mount Madonna, the league's seventh member school, fields no girls soccer team. The
 * CCS's League Placement and Classification by Sport 2026-27 and MaxPreps' "Santa Cruz Coast" girls soccer table
 * (standings read 2026-11-21) hold the same six.
 *
 * A school's id is MaxPreps' school id; the slug, short name and abbr are ours. The name, mascot and city are each
 * school's own row of its MaxPreps boys basketball schedule payload, the acronym each team's `schoolNameAcronym`
 * and the colors its `schoolColor1` / `schoolColor2` on the SCCAL girls soccer standings, and `maxprepsPath`
 * that row's `teamCanonicalUrl` (all read 2026-11-21). The mascots are the ones SCCAL Constitution Article XIX
 * names. src/catalog/teams/registry/basketball/sccal.ts takes each school's seed from here.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games page
 * (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-21: name, mascot, Varsity, the school id
 * in `team.school`), found through si.com's league standings pages or the league's other teams' games pages; never guessed.
 * No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const SCCAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'sccal', [
  { school: 'aptos', division: 'sccal', sblive: '367016-aptos-mariners' },
  { school: 'harbor', division: 'sccal', sblive: '368144-harbor-pirates' },
  { school: 'san-lorenzo-valley', division: 'sccal', sblive: '368004-san-lorenzo-valley-cougars' },
  { school: 'santa-cruz', division: 'sccal', sblive: '368149-santa-cruz-cardinals' },
  { school: 'scotts-valley', division: 'sccal', sblive: '368264-scotts-valley-falcons' },
  { school: 'soquel', division: 'sccal', sblive: '368152-soquel-knights' },
]);
