/**
 * The twenty-seven PCAL girls soccer seeds, 2026-27 (the soccer build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=soccer`).
 *
 * Division membership is the PCAL's own: the four "2026-2027 PCAL <division> Girls Soccer Schedule" PDFs linked from
 * pcalathletics.org/girls-soccer/ (read 2026-11-25; src/catalog/leagues/config/soccer/pcal.ts names them):
 *   Gabilan    : Everett Alvarez, Hollister, Monterey, Pacific Collegiate, Rancho San Juan, Salinas, Watsonville
 *   Mission    : Alisal, Carmel, Gonzales, Monte Vista Christian, Pajaro Valley, Soledad, Stevenson
 *   Cypress    : Greenfield, King City, North Monterey County, North Salinas, Palma, Seaside
 *   Santa Lucia: Anzar, Marina, Monterey Bay Academy, Pacific Grove, St. Francis, Santa Catalina, York
 * Two of MaxPreps' PCAL girls soccer tables, the Gabilan's (read 2026-12-24) and the Santa Lucia's (2026-11-25), differ
 * from it; the league config records each difference.
 *
 * A school's id is MaxPreps' school id; the slug, short name and abbr are ours (a school the field hockey registry
 * holds keeps its slug there: Carmel, Greenfield, Hollister, Monterey, Salinas, Santa Catalina, Stevenson; Marina is
 * `marina-mariners`, since field hockey's `marina` is Huntington Beach's). The name, mascot, city, acronym and colors
 * are each team's own row of MaxPreps' girls soccer schedule payloads (`color1` / `color2`, the school colors its
 * standings rows carry), and `maxprepsPath` that row's `teamCanonicalUrl`, all read 2026-11-25. Monterey Bay
 * Academy's row carries one color, so its badge has the neutral placeholder pair.
 *
 * si.com ids (`sbliveTeamId`, `sbliveSlug`, `sbliveSchoolId`): each read from the team's own si.com girls soccer games
 * page (si.com/high-school/stats/california/girls-soccer/teams/<id>-<slug>/games, 2026-11-25: name, Varsity, the school
 * id in `team.school`), found through si.com's team search by name and city; never guessed. No VNN site ids (the school
 * calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const PCAL_SOCCER_SEEDS: readonly Seed[] = teamSeeds('soccer', 'pcal', [
  // ----- gabilan (7) -----
  { school: 'everett-alvarez', division: 'gabilan', sblive: '367749-everett-alvarez-eagles' },
  { school: 'hollister', division: 'gabilan', sblive: '367764-hollister-haybalers' },
  { school: 'monterey', division: 'gabilan', sblive: '366548-monterey-toreadores' },
  { school: 'pacific-collegiate', division: 'gabilan', sblive: '400936-pacific-collegiate-pumas' },
  { school: 'rancho-san-juan', division: 'gabilan', sblive: '489308-rancho-san-juan-trailblazers' },
  { school: 'salinas', division: 'gabilan', sblive: '367758-salinas-cowboys' },
  { school: 'watsonville', division: 'gabilan', sblive: '367024-watsonville-wildcatz' },
  // ----- mission (7) -----
  { school: 'alisal', division: 'mission', sblive: '367746-alisal-trojans' },
  { school: 'carmel', division: 'mission', sblive: '363489-carmel-padres' },
  { school: 'gonzales', division: 'mission', sblive: '364916-gonzales-spartans' },
  { school: 'monte-vista-christian', division: 'mission', sblive: '354668-monte-vista-christian-mustangs' },
  { school: 'pajaro-valley', division: 'mission', sblive: '367019-pajaro-valley-grizzlies' },
  { school: 'soledad', division: 'mission', sblive: '368429-soledad-aztecs' },
  { school: 'stevenson', division: 'mission', sblive: '354627-stevenson-pirates' },
  // ----- cypress (6) -----
  { school: 'greenfield', division: 'cypress', sblive: '365570-greenfield-bruins' },
  { school: 'king-city', division: 'cypress', sblive: '365574-king-city-mustangs' },
  { school: 'north-monterey-county', division: 'cypress', sblive: '366830-north-monterey-county-condors' },
  { school: 'north-salinas', division: 'cypress', sblive: '367754-north-salinas-vikings' },
  { school: 'palma', division: 'cypress', sblive: '601525-palma-chieftains' },
  { school: 'seaside', division: 'cypress', sblive: '366551-seaside-spartans' },
  // ----- santa-lucia (7) -----
  { school: 'anzar', division: 'santa-lucia', sblive: '363043-anzar-hawks' },
  { school: 'marina-mariners', division: 'santa-lucia', sblive: '366543-marina-mariners' },
  { school: 'monterey-bay-academy', division: 'santa-lucia', sblive: '639380-monterey-bay-academy' },
  { school: 'pacific-grove', division: 'santa-lucia', sblive: '367011-pacific-grove-breakers' },
  {
    school: 'santa-catalina',
    division: 'santa-lucia',
    abbr: 'SU',
    sblive: '360066-santa-catalina-cougars',
    aliases: ['Santa Catalina', 'Santa Catalina Cougars', 'Santa Catalina High School'],
  },
  { school: 'st-francis-watsonville', division: 'santa-lucia', sblive: '360121-st-francis-sharks' },
  { school: 'york', division: 'santa-lucia', sblive: '354620-york-falcons' },
]);
