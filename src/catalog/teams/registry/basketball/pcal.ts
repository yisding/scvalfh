/**
 * The thirty-one PCAL boys basketball seeds, 2026-27 (the basketball build's registry: src/catalog/teams/teams.ts,
 * `SCVAL_SPORT=basketball`). Added with the PSAL at the owner's request (2026-11-25).
 *
 * Division membership is the PCAL's own: the four "2026-2027 PCAL <division> Boys Basketball Schedule" PDFs linked
 * from pcalathletics.org/boys-basketball/ (read 2026-11-25; src/catalog/leagues/config/basketball/pcal.ts names them):
 *   Gabilan    : Carmel, Hollister, Monterey, Oakwood, Pacific Grove, Palma, Salinas
 *   Mission    : Alisal, Marina, Monte Vista Christian, North Salinas, Rancho San Juan, Soledad, St. Francis, Watsonville
 *   Cypress    : Everett Alvarez, Gonzales, Greenfield, King City, North Monterey County, Pajaro Valley, Seaside, Stevenson
 *   Santa Lucia: Anzar, Ceiba, Chartwell, Kirby, Monterey Bay Academy, Pacific Collegiate, Trinity Christian, York
 * A school's division can differ from its girls soccer one. MaxPreps' Mission and Cypress tables do not follow the
 * league's alignment; the league config records each difference.
 *
 * A school the soccer registry holds (src/catalog/teams/registry/soccer/pcal.ts) is the same record of src/catalog/schools/table on its
 * basketball page. The other five (Oakwood, Ceiba, Chartwell, Kirby and Trinity Christian, which field no PCAL girls
 * soccer team) were added for basketball: id, name, mascot, city, acronym and colors from each team's own row of
 * MaxPreps' boys basketball schedule payloads, the MaxPreps path that row's `teamCanonicalUrl`, read 2026-11-25.
 *
 * si.com: each school's boys basketball team (team id, the `<id>-<slug>` of its games page and the school id in
 * `team.school`), read 2026-11-25 from each team's own games page, found through si.com's team search by name and
 * city; never guessed. No VNN site ids (the school calendars are read for field hockey only).
 */

import { teamSeeds, type Seed } from '../seed';

export const PCAL_BASKETBALL_SEEDS: readonly Seed[] = teamSeeds('basketball', 'pcal', [
  // ----- gabilan (7) -----
  { school: 'carmel', division: 'gabilan', sblive: '154015-carmel-padres' },
  { school: 'hollister', division: 'gabilan', sblive: '159918-hollister-haybalers' },
  { school: 'monterey', division: 'gabilan', sblive: '158277-monterey-toreadores' },
  { school: 'pacific-grove', division: 'gabilan', sblive: '158903-pacific-grove-breakers' },
  { school: 'palma', division: 'gabilan', sblive: '141086-palma-chieftains' },
  { school: 'salinas', division: 'gabilan', sblive: '159908-salinas-cowboys' },
  { school: 'oakwood', division: 'gabilan', sblive: '148668-oakwood-hawks' },
  // ----- mission (8) -----
  { school: 'alisal', division: 'mission', sblive: '159890-alisal-trojans' },
  { school: 'marina-mariners', division: 'mission', sblive: '158272-marina-mariners' },
  { school: 'monte-vista-christian', division: 'mission', sblive: '141283-monte-vista-christian-mustangs' },
  { school: 'north-salinas', division: 'mission', sblive: '159902-north-salinas-vikings' },
  { school: 'rancho-san-juan', division: 'mission', sblive: '487427-rancho-san-juan-trailblazers' },
  { school: 'soledad', division: 'mission', sblive: '160804-soledad-aztecs' },
  { school: 'st-francis-watsonville', division: 'mission', sblive: '15309-st-francis-sharks' },
  { school: 'watsonville', division: 'mission', sblive: '158927-watsonville-wildcatz' },
  // ----- cypress (8) -----
  { school: 'everett-alvarez', division: 'cypress', sblive: '159896-everett-alvarez-eagles' },
  { school: 'gonzales', division: 'cypress', sblive: '156082-gonzales-spartans' },
  { school: 'greenfield', division: 'cypress', sblive: '157013-greenfield-bruins' },
  { school: 'king-city', division: 'cypress', sblive: '157019-king-city-mustangs' },
  { school: 'north-monterey-county', division: 'cypress', sblive: '158650-north-monterey-county-condors' },
  { school: 'pajaro-valley', division: 'cypress', sblive: '158921-pajaro-valley-grizzlies' },
  { school: 'seaside', division: 'cypress', sblive: '45657-seaside-spartans' },
  { school: 'stevenson', division: 'cypress', sblive: '141227-stevenson-pirates' },
  // ----- santa-lucia (8) -----
  { school: 'anzar', division: 'santa-lucia', sblive: '153360-anzar-hawks' },
  { school: 'monterey-bay-academy', division: 'santa-lucia', sblive: '141503-monterey-bay-academy' },
  { school: 'pacific-collegiate', division: 'santa-lucia', sblive: '207735-pacific-collegiate-pumas' },
  { school: 'york', division: 'santa-lucia', sblive: '141218-york-falcons' },
  { school: 'ceiba', division: 'santa-lucia', sblive: '481326-ceiba-college-preparatory-academy-spartans' },
  { school: 'chartwell', division: 'santa-lucia', sblive: '582080-chartwell-school' },
  { school: 'kirby', division: 'santa-lucia', sblive: '151448-kirby-prep' },
  { school: 'trinity-christian', division: 'santa-lucia', sblive: '148661-trinity-christian-warriors' },
]);
