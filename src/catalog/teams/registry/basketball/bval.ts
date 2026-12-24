/**
 * The 26 BVAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added so the ratings count SCVAL's many non-league games against BVAL schools
 * (owner decision, 2026-11-13).
 *
 * Division membership is BVAL's own: bval.org/boys-basketball/ and the four 2026-27 division schedules it links
 * (read 2026-11-13; src/catalog/leagues/config/basketball/bval.ts names them):
 *   Mt. Hamilton  : Christopher, Evergreen Valley, Leigh, Pioneer, Santa Teresa, Westmont, Willow Glen
 *   Santa Teresa  : Branham, Independence, Leland, Live Oak, Silver Creek, Sobrato
 *   Almaden Valley: Gilroy, Lincoln, Oak Grove, Overfelt, Piedmont Hills, Prospect
 *   West Valley   : Andrew Hill, Del Mar, Gunderson, James Lick, Mt. Pleasant, San Jose, Yerba Buena
 * MaxPreps' four BVAL boys basketball tables do not follow it (standings read 2026-11-13): its "BVAL - Santa
 * Teresa - South" adds Gilroy to Santa Teresa's six, its "BVAL - Santa Teresa - North" holds four of Almaden
 * Valley's six, its "BVAL - West Valley" has Oak Grove and not Mt. Pleasant, whose team MaxPreps keeps in no
 * league. The league config records each difference.
 *
 * A school's id, slug, name, short name, abbr, acronym, mascot and city are the school's, the same in the soccer
 * registry (src/catalog/teams/registry/soccer/bval.ts) and, for the twelve field hockey schools, src/catalog/teams/registry/field-hockey/bval.ts. The
 * fourteen schools new to the site take MaxPreps' names, acronyms, mascots and cities; Hill is "Andrew Hill", as
 * BVAL names it, with MaxPreps' "Hill" an alias. Colors are each team's `schoolColor1` / `schoolColor2` on
 * MaxPreps' boys basketball standings (Mt. Pleasant's, in no table, from its girls soccer row), and `maxprepsPath`
 * is that row's `teamCanonicalUrl`. Abbrs are OURS.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com boys basketball games page
 * (si.com/high-school/stats/california/basketball/teams/<id>-<slug>/games, 2026-11-21: name, mascot, city, Varsity, the school
 * id in `team.school`), found through si.com's BVAL standings pages or its team search; never guessed.
 * No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const BVAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'bval', [
  // ----- Mt. Hamilton (7) -----
  { school: 'christopher', division: 'mt-hamilton', sblive: '156007-christopher-cougars' },
  { school: 'evergreen-valley', division: 'mt-hamilton', sblive: '155186-evergreen-valley-cougars' },
  { school: 'leigh', division: 'mt-hamilton', sblive: '153965-leigh-longhorns' },
  { school: 'pioneer', division: 'mt-hamilton', sblive: '160110-pioneer-mustangs' },
  { school: 'santa-teresa', division: 'mt-hamilton', sblive: '155223-santa-teresa-saints' },
  { school: 'westmont', division: 'mt-hamilton', sblive: '153975-westmont-warriors' },
  { school: 'willow-glen', division: 'mt-hamilton', sblive: '160121-willow-glen-rams' },
  // ----- Santa Teresa (6) -----
  { school: 'branham', division: 'santa-teresa', sblive: '153956-branham-bruins' },
  { school: 'independence', division: 'santa-teresa', sblive: '155191-independence-76ers' },
  { school: 'leland', division: 'santa-teresa', sblive: '160105-leland-chargers' },
  { school: 'live-oak', division: 'santa-teresa', sblive: '158382-live-oak-acorns' },
  { school: 'silver-creek', division: 'santa-teresa', sblive: '155229-silver-creek-raiders' },
  { school: 'sobrato', division: 'santa-teresa', sblive: '158378-ann-sobrato-bulldogs' },
  // ----- Almaden Valley (6) -----
  { school: 'gilroy', division: 'almaden-valley', sblive: '156010-gilroy-mustangs' },
  { school: 'lincoln', division: 'almaden-valley', sblive: '160094-lincoln-lions' },
  { school: 'oak-grove', division: 'almaden-valley', sblive: '40881-oak-grove-eagles' },
  { school: 'overfelt', division: 'almaden-valley', sblive: '207722-overfelt-royals' },
  { school: 'piedmont-hills', division: 'almaden-valley', sblive: '155217-piedmont-hills-pirates' },
  { school: 'prospect', division: 'almaden-valley', sblive: '153971-prospect-panthers' },
  // ----- West Valley (7) -----
  { school: 'andrew-hill', division: 'west-valley', sblive: '155181-hill-falcons' },
  { school: 'del-mar', division: 'west-valley', sblive: '153961-del-mar-dons' },
  { school: 'gunderson', division: 'west-valley', sblive: '160100-gunderson-grizzlies' },
  { school: 'james-lick', division: 'west-valley', sblive: '155197-james-lick-comets' },
  { school: 'mt-pleasant', division: 'west-valley', sblive: '155208-mt-pleasant-cardinals' },
  { school: 'san-jose', division: 'west-valley', sblive: '160116-san-jose-bulldogs' },
  { school: 'yerba-buena', division: 'west-valley', sblive: '155234-yerba-buena-aztec-warriors' },
]);
