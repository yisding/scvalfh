/**
 * The 26 BVAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts, `SCVAL_SPORT=soccer`).
 * Added so the ratings count SCVAL's non-league games against BVAL schools (owner decision, 2026-11-13).
 *
 * Division membership is BVAL's own: bval.org/girls-soccer/ and the three 2026-27 division schedules it links
 * (read 2026-11-13; src/catalog/leagues/config/soccer/bval.ts names them):
 *   Mt. Hamilton: Branham, Gilroy, Leigh, Leland, Piedmont Hills, Pioneer, Westmont, Willow Glen
 *   Santa Teresa: Christopher, Evergreen Valley, Lincoln, Live Oak, Oak Grove, Santa Teresa, Silver Creek, Sobrato
 *   West Valley : Andrew Hill, Del Mar, Gunderson, Independence, James Lick, Mt. Pleasant, Overfelt, Prospect,
 *                 San Jose, Yerba Buena
 * MaxPreps' BVAL girls soccer tables (standings read 2026-11-13) hold the same Santa Teresa eight (as "BVAL -
 * Santa Teresa - West") and West Valley ten; its Mt. Hamilton table has six rows, because MaxPreps keeps Gilroy's
 * and Willow Glen's girls soccer teams in no league (team-context leagueId all zeros): see `maxprepsMissing`.
 *
 * A school's id, slug, name, short name, abbr, acronym, mascot and city are the school's, the same as in the
 * basketball registry (src/catalog/teams/registry/basketball/bval.ts), which says where they come from. Colors are each team's
 * `schoolColor1` / `schoolColor2` on MaxPreps' girls soccer standings; Gilroy's and Willow Glen's, in no table,
 * are their team-context colors (the same values). `maxprepsPath` is the team's girls soccer page.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games page
 * (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-21: name, mascot, city, Varsity, the school
 * id in `team.school`), found through si.com's BVAL standings pages or its team search; never guessed.
 * No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const BVAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'bval', [
  // ----- Mt. Hamilton (8) -----
  { school: 'branham', division: 'mt-hamilton', sblive: '363436-branham-bruins' },
  { school: 'gilroy', division: 'mt-hamilton', sblive: '364858-gilroy-mustangs' },
  { school: 'leigh', division: 'mt-hamilton', sblive: '363443-leigh-longhorns' },
  { school: 'leland', division: 'mt-hamilton', sblive: '367928-leland-chargers' },
  { school: 'piedmont-hills', division: 'mt-hamilton', sblive: '364307-piedmont-hills-pirates' },
  { school: 'pioneer', division: 'mt-hamilton', sblive: '367932-pioneer-mustangs' },
  { school: 'westmont', division: 'mt-hamilton', sblive: '363452-westmont-warriors' },
  { school: 'willow-glen', division: 'mt-hamilton', sblive: '367941-willow-glen-rams' },
  // ----- Santa Teresa (8) -----
  { school: 'christopher', division: 'santa-teresa', sblive: '364854-christopher-cougars' },
  { school: 'evergreen-valley', division: 'santa-teresa', sblive: '364283-evergreen-valley-cougars' },
  { school: 'lincoln', division: 'santa-teresa', sblive: '367917-lincoln-lions' },
  { school: 'live-oak', division: 'santa-teresa', sblive: '366620-live-oak-acorns' },
  { school: 'oak-grove', division: 'santa-teresa', sblive: '364303-oak-grove-eagles' },
  { school: 'santa-teresa', division: 'santa-teresa', sblive: '364311-santa-teresa-saints' },
  { school: 'silver-creek', division: 'santa-teresa', sblive: '364316-silver-creek-raiders' },
  { school: 'sobrato', division: 'santa-teresa', sblive: '366616-ann-sobrato-bulldogs' },
  // ----- West Valley (10) -----
  { school: 'andrew-hill', division: 'west-valley', sblive: '364280-hill-falcons' },
  { school: 'del-mar', division: 'west-valley', sblive: '363440-del-mar-dons' },
  { school: 'gunderson', division: 'west-valley', sblive: '367925-gunderson-grizzlies' },
  { school: 'independence', division: 'west-valley', sblive: '364287-independence-76ers' },
  { school: 'james-lick', division: 'west-valley', sblive: '364291-james-lick-comets' },
  { school: 'mt-pleasant', division: 'west-valley', sblive: '364299-mt-pleasant-cardinals' },
  { school: 'overfelt', division: 'west-valley', sblive: '400929-overfelt-royals' },
  { school: 'prospect', division: 'west-valley', sblive: '363447-prospect-panthers' },
  { school: 'san-jose', division: 'west-valley', sblive: '367936-san-jose-bulldogs' },
  { school: 'yerba-buena', division: 'west-valley', sblive: '364320-yerba-buena-aztec-warriors' },
]);
