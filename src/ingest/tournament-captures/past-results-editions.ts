/**
 * The finished TourneyMachine tournaments scripts/by-hand/fetch-past-results.ts captures into
 * data/field-hockey/past-results/<id>.json (DESIGN §44, DATA-SOURCES §1.16c): last season's editions of the events
 * Northern California club teams travel to. Each entry's facts beyond TourneyMachine's pages carry their source and
 * its words; each `clubs` entry was checked by hand against the team list (the club's own page lists the event, or
 * the team carries the club's own name), and each `joint` entry is a joint squad of clubs on this site (DESIGN §51.3).
 *
 * The Northern California tournaments' results are not on TourneyMachine: they were read by hand and their files
 * written directly (DATA-SOURCES §1.16c lists each source).
 */

import type { TmEditionConfig } from '../../domain/club-rating/capture-config';

const USAFH_SUNSHINE_2026 = 'https://www.usafieldhockey.com/events/2026/january/23/sunshine-showcase';
const SF_HAWKS_TOURNAMENTS = 'https://sfyouthfieldhockey.com/tournaments/';
const USAFH_FESTIVAL_2025 = 'https://www.usafieldhockey.com/events/2025/november/27/festival';
const USAFH_FESTIVAL_2025_RECAP = 'https://www.usafieldhockey.com/news/2025/november/30/2025-national-hockey-festival-concludes';
const PSE_SSTG_2025 = 'https://performancesportevents.com/wp-content/uploads/2025/11/SSTG25-Club-Packet.pdf';
const PSE_WES_2026 = 'https://performancesportevents.com/wp-content/uploads/2026/01/2026-WES-Club-Packet.pdf';
const USAFH_NIT_2026 = 'https://www.usafieldhockey.com/events/2026/February/13/nit';
const USAFH_NIT_U14_RECAP = 'https://www.usafieldhockey.com/news/2026/february/17/first-weekend-of-2026-nit-concludes-u14-pool-winners-crowned';
const USAFH_NIT_U16_RECAP = 'https://www.usafieldhockey.com/news/2026/february/23/2026-nit-continues-congratulations-u-16-girls-tier-winners';
const USAFH_NIT_RICHMOND_RECAP =
  'https://www.usafieldhockey.com/news/2026/march/02/boys-u-19-girls-adult-winners-crowned-on-final-weekend-of-2026-nit';
const USAFH_RCC_R11_2026 = 'https://www.usafieldhockey.com/events/2026/april/04/rcc/r11';
const USAFH_NCC_2026 = 'https://www.usafieldhockey.com/events/2026/June/22/ncc';
const USAFH_NCC_U14 = 'https://www.usafieldhockey.com/news/2026/june/25/WC-Eagles-Win-U-14-Gold-to-Kick-Off-2026-NCC';
const USAFH_NCC_U16 = 'https://www.usafieldhockey.com/news/2026/june/28/2026-NCC-Continues-WC-Eagles-are-U-16-Champions';
const USAFH_NCC_U19 = 'https://www.usafieldhockey.com/news/2026/july/01/WC-Eagles-Claim-U-19-Gold-2026-NCC-Concludes';

/** Rush Devils, the joint squad of RUSH and VCRD (DESIGN §51.3): its teams are listed with both clubs. */
const RUSH_DEVILS_CLUBS = ['rush', 'vcrd'] as const;
const RUSH_DEVILS_NOTE =
  'Rush Devils is the joint squad of RUSH and VCRD (data/field-hockey/clubs.json’s notes, from the SoCal Field Hockey Federation’s NCC 2026 pages), so its teams are listed with both clubs.';

export const TM_EDITIONS: readonly TmEditionConfig[] = [
  {
    id: 'national-hockey-festival-2025',
    series: 'national-hockey-festival',
    tournamentId: 'h20250925182410823e1df155d729641',
    name: '2025 National Hockey Festival',
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: '2025-11-27',
    end: '2025-11-29',
    venue: 'Paradise Coast Sports Complex',
    place: 'Naples, Fla.',
    next: { calendarId: 'national-hockey-festival-2026', href: '/festival' },
    sources: [
      {
        url: USAFH_FESTIVAL_2025,
        what: 'USA Field Hockey’s 2025 Festival page',
        quote:
          'The highly anticipated National Hockey Festival, presented by Approach Clothing, will once again take place November 27 to 29, 2025 at the Paradise Coast Sports Complex in Naples, Fla.',
      },
      {
        url: USAFH_FESTIVAL_2025_RECAP,
        what: 'USA Field Hockey’s report of the 2025 Festival',
        quote:
          'Over three days, teams competed under the sun for the title of Pool Champion. … U-14 Co-Ed (7v7) Pool F: Hayward Hawks … U-16 Girls (11v11) … Pool Q: HTC CA',
      },
    ],
    notes: [
      'Each pool’s winner was its Pool Champion: the Festival plays pools and crossovers, with no final, and TourneyMachine names no division champion.',
    ],
    formats: {
      'U-10 Co-Ed': '7v7',
      'U-12 Co-Ed': '7v7',
      'U-14 Co-Ed': '7v7',
      'U-16 Girls 11v11': '11v11',
      'U-19 Girls 11v11': '11v11',
    },
    clubs: {
      'Hayward Hawks U10': 'hayward-hawks',
      'Hayward Hawks U14': 'hayward-hawks',
      'HTC-CA U16': 'htc',
      'HTC-CA': 'htc',
    },
    clubNote:
      'The Hayward Hawks and HTC-CA teams are tied to their clubs as the site’s 2026 Festival pages tie the same names (data/field-hockey/festival-clubs.json): Hayward Hawks of the East Bay, and HTC’s California teams.',
  },
  {
    id: 'shootingstar-2025',
    series: 'shootingstar',
    tournamentId: 'h20251022153438674a95dfe1d3cb041',
    name: '2025 Shooting Star Thanksgiving',
    organizer: 'Performance Sport Events',
    kind: 'national-event',
    region: 'national',
    start: '2025-11-28',
    end: '2025-11-30',
    venue: 'River City Sportsplex and Mary Stratton/Ukrop',
    place: 'Midlothian and Richmond, Va.',
    next: { calendarId: null, href: '/shootingstar' },
    sources: [
      {
        url: PSE_SSTG_2025,
        what: 'Performance Sport Events’ club packet for the 2025 event',
        quote:
          'November 28-30, 2025 … Composite schedule is online and available on TourneyMachine … River City Sportsplex … U16 & U19 Teams … Mary Stratton/Ukrop … U12 & U14 Teams',
      },
    ],
    notes: ['Pools, then crossovers by pool place. TourneyMachine names no division champion.'],
    clubs: {},
    clubNote: null,
    skipDivisions: ['GK/Shooter Showcase'],
  },
  {
    id: 'winter-escape-2026',
    series: 'winter-escape',
    tournamentId: 'h20251209192307715dbcf77a4c0d541',
    name: '2026 NFHCA Winter Escape Showcase',
    organizer: 'NFHCA and Performance Sport Events',
    kind: 'national-event',
    region: 'national',
    start: '2026-01-16',
    end: '2026-01-18',
    venue: 'Boombah Sports Complex',
    place: 'Sanford, Fla.',
    next: { calendarId: 'winter-escape-2027', href: '/winterescape' },
    sources: [
      {
        url: PSE_WES_2026,
        what: 'Performance Sport Events’ club packet for the 2026 event',
        quote: 'January 16-18, 2026 … Schedule is online on TourneyMachine … Boombah Sports Complex 3450 E Lake Mary Blvd. Sanford, FL 32773',
      },
      {
        url: 'https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/',
        what: 'Performance Sport Events’ page for the 2027 event (the format)',
        quote: 'The NFHCA WES does not recognize pool winners',
      },
    ],
    notes: [
      'A college-recruiting showcase: every team played its five games, and “The NFHCA WES does not recognize pool winners”, so no team finished first.',
      'TourneyMachine’s goalie and shooter showcase and its two skills-station listings are not games and are left out.',
    ],
    formats: { 'OPEN DIVISION': '11v11' },
    clubs: { 'HTC CALIFORNIA': 'htc', 'NorCal Wolves': 'norcal-impact' },
    joint: { 'RUSH Devils': RUSH_DEVILS_CLUBS },
    clubNote: `HTC CALIFORNIA carries HTC’s California name; NorCal Wolves is NorCal Impact’s, as the site’s Festival pages tie the name (data/field-hockey/festival-clubs.json). HTC and HTC 2 are not tied: HTC fields teams on both coasts, and those names do not say which. ${RUSH_DEVILS_NOTE}`,
    skipDivisions: ['GK/Shooter Showcase', 'READY2PLAY', 'UCS'],
  },
  {
    id: 'sunshine-showcase-2026',
    series: 'sunshine-showcase',
    tournamentId: 'h20251229200950641bc9c6703bae040',
    name: '2026 Sunshine Showcase',
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: '2026-01-23',
    end: '2026-01-25',
    venue: 'ESPN Wide World of Sports Complex',
    place: 'Kissimmee, Fla.',
    next: { calendarId: 'sunshine-showcase-2027', href: '/sunshine' },
    sources: [
      {
        url: USAFH_SUNSHINE_2026,
        what: 'USA Field Hockey’s 2026 Sunshine Showcase page',
        quote:
          'the annual Sunshine Showcase at the ESPN Wide World of Sports at Walt Disney World Resort, presented by Approach Clothing Co., in Kissimmee, Fla. Games will take place Friday, January 23 through Sunday, January 25, 2026. … U-10 Co-Ed (7v7), U-12 Co-Ed (7v7), U-14 Co-Ed (7v7), U-14 Girls (7v7), U-14 Girls (11v11), U-16 Girls (11v11) and U-19 Girls (11v11). Each division is guaranteed five (5) games with a maximum of six (6) games.',
      },
      {
        url: SF_HAWKS_TOURNAMENTS,
        what: 'San Francisco Youth Field Hockey Club’s tournaments page (its teams at the event)',
        quote: 'Winter Sunshine Showcase Orlando, FL U14, U16, U19',
      },
    ],
    notes: [
      'Every team was guaranteed five games, at most six: pool games, then a bracket by seed.',
      'TourneyMachine names one champion per division; it prints no other final places.',
    ],
    formats: {
      'U-10 Co-Ed': '7v7',
      'U-12 Co-Ed': '7v7',
      'U-14 Co-Ed': '7v7',
      'U-16 Girls': '11v11',
      'U-19 Girls': '11v11',
    },
    clubs: {
      'SF Hawks U14 COED': 'sf-hawks',
      'SF Hawks U16': 'sf-hawks',
      'SF Hawks U19': 'sf-hawks',
    },
    clubNote:
      'The SF Hawks teams are San Francisco Youth Field Hockey Club’s, whose own page lists the Sunshine Showcase for its U14, U16 and U19 teams.',
  },
  {
    id: 'nit-u14-2026',
    series: 'nit-u14',
    tournamentId: 'h20260130213853791cc009dad2ab340',
    name: '2026 National Indoor Tournament, U-14 Girls and Co-Ed',
    organizer: 'USA Field Hockey',
    kind: 'indoor-tournament',
    region: 'national',
    start: '2026-02-13',
    end: '2026-02-16',
    venue: 'Spooky Nook Sports',
    place: 'Manheim, Pa.',
    next: { calendarId: 'nit-u14-2027', href: null },
    sources: [
      {
        url: USAFH_NIT_2026,
        what: 'USA Field Hockey’s 2026 NIT page',
        quote: 'U-14 Girls & Co-Ed NIT | February 13-16, 2026 | Spooky Nook Sports, Lancaster, PA',
      },
      {
        url: USAFH_NIT_U14_RECAP,
        what: 'USA Field Hockey’s report of the U-14 weekend',
        quote: 'over 300 teams competed over four days for the title of Pool Champion. … Wave 2 … MM: Blue Lions FHC NN: HTC',
      },
    ],
    notes: [
      'Indoor hockey in two waves of pools; each pool’s winner was its Pool Champion, and TourneyMachine names no division champion.',
      'HTC’s team is not tied to a club: HTC fields teams on both coasts, and the name does not say which.',
    ],
    clubs: { 'SF Hawks U14 COED': 'sf-hawks' },
    clubNote: 'SF Hawks U14 COED is San Francisco Youth Field Hockey Club’s U14 co-ed team, the name its Sunshine Showcase team carried.',
  },
  {
    id: 'nit-u16-2026',
    series: 'nit-u16',
    tournamentId: 'h202602051500258862127c4368bbf41',
    name: '2026 National Indoor Tournament, U-16 Girls',
    organizer: 'USA Field Hockey',
    kind: 'indoor-tournament',
    region: 'national',
    start: '2026-02-20',
    end: '2026-02-22',
    venue: 'Spooky Nook Sports',
    place: 'Manheim, Pa.',
    next: { calendarId: 'nit-u16-2027', href: null },
    sources: [
      {
        url: USAFH_NIT_2026,
        what: 'USA Field Hockey’s 2026 NIT page',
        quote: 'U-16 Girls NIT | February 20-22, 2026 | Spooky Nook Sports, Lancaster, PA',
      },
      {
        url: USAFH_NIT_U16_RECAP,
        what: 'USA Field Hockey’s report of the U-16 weekend, with every tier’s winners',
        quote: 'Teams who had qualified this past winter met for competition over three days to see who would be crowned Tier Winners.',
      },
    ],
    notes: [
      'Indoor hockey: pools of four on the first day, then three-team tiers by result. TourneyMachine names no division champion; USA Field Hockey’s report lists each tier’s winners.',
      'No team of a California club on this site entered.',
    ],
    clubs: {},
    clubNote: null,
  },
  {
    id: 'nit-richmond-2026',
    series: 'nit-richmond',
    tournamentId: 'h20260217174520241779f3e8a5ecc41',
    name: '2026 National Indoor Tournament, Boys, U-19 Girls and Adults',
    organizer: 'USA Field Hockey',
    kind: 'indoor-tournament',
    region: 'national',
    start: '2026-02-27',
    end: '2026-03-01',
    venue: 'Greater Richmond Convention Center',
    place: 'Richmond, Va.',
    next: { calendarId: 'nit-richmond-2027', href: null },
    sources: [
      {
        url: USAFH_NIT_2026,
        what: 'USA Field Hockey’s 2026 NIT page',
        quote: 'Boys, U-19 Girls & Adult NIT | February 27 - March 1, 2026 | Greater Richmond Convention Center, Richmond, VA',
      },
      {
        url: USAFH_NIT_RICHMOND_RECAP,
        what: 'USA Field Hockey’s report of the Richmond weekend, with every pool’s and tier’s winners',
        quote:
          'Reigning Men’s pool champions Grandpas were victorious once again, defeating all five of their opponents. DC Dragons were crowned the Boys pool winners. This year there were two Women’s pools, with Washington FHA winning Pool A and Metro HC winning Pool B.',
      },
    ],
    notes: [
      'Indoor hockey: the U-19 girls played pools, then three-team tiers; the boys, men and women played round robins. TourneyMachine names no champion; USA Field Hockey’s report names each pool’s and tier’s winners.',
    ],
    clubs: { 'San Jose Khalsa': 'sj-khalsa' },
    clubNote: 'San Jose Khalsa, in the men’s division, is the San Jose Khalsa club’s team.',
  },
  {
    id: 'rcc-region-11-2026',
    series: 'rcc-region-11',
    tournamentId: 'h20260413180622454b337ed1588a948',
    name: '2026 Regional Club Championship, Region 11',
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'norcal',
    start: '2026-05-01',
    end: '2026-05-03',
    venue: 'Stanford University',
    place: 'Stanford, Calif.',
    calendarId: 'rcc-region-11-2026',
    next: { calendarId: 'rcc-region-11-2027', href: null },
    sources: [
      {
        url: USAFH_RCC_R11_2026,
        what: 'USA Field Hockey’s Region 11 results page (final standings, and the teams that qualified for the NCC)',
        quote:
          'U-16 Qualified Rush Devils SF Hawks Final Standings Rush Devils SF Hawks Norcal Impact Colorado Bears HTC CA U-19 Qualified Rush Devils HTC CA Final Standings Rush Devils HTC CA Norcal Impact SF Hawks Colorado Bears Infinity',
      },
    ],
    notes: [
      'The region’s top two in each division qualified for the National Club Championship. The U-14 division was scheduled at Stanford too, but USA Field Hockey’s results page lists no U-14 team and TourneyMachine holds only the U-16 and U-19 games.',
    ],
    placements: {
      'U-16 Girls': ['Rush Devils', 'SF Hawks', 'Norcal Impact', 'Colorado Bears', 'HTC CA'],
      'U-19 Girls': ['Rush Devils', 'HTC CA', 'Norcal Impact', 'SF Hawks', 'Colorado Bears', 'Infinity'],
    },
    divisionNotes: {
      'U-16 Girls': 'A round robin; Rush Devils and SF Hawks qualified for the National Club Championship.',
      'U-19 Girls': 'Two pools, then crossovers; Rush Devils and HTC CA qualified for the National Club Championship.',
    },
    clubs: {
      'SF Hawks': 'sf-hawks',
      'Norcal Impact': 'norcal-impact',
      'HTC CA': 'htc',
      Infinity: 'infinity',
    },
    joint: { 'Rush Devils': RUSH_DEVILS_CLUBS },
    clubNote: `Region 11’s teams are its clubs’: SF Hawks, NorCal Impact, HTC’s California team (HTC CA) and Infinity. ${RUSH_DEVILS_NOTE}`,
  },
  {
    id: 'ncc-2026',
    series: 'ncc',
    tournamentId: 'h20260304162001089ec7f46b431e341',
    name: '2026 National Club Championship',
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: '2026-06-22',
    end: '2026-06-30',
    venue: 'Virginia Beach Regional Training Center',
    place: 'Virginia Beach, Va.',
    next: { calendarId: 'ncc-2027', href: null },
    sources: [
      {
        url: USAFH_NCC_2026,
        what: 'USA Field Hockey’s 2026 NCC page',
        quote: 'The 2026 NCC will take place at the Virginia Beach Regional Training Center in Virginia Beach, Va.',
      },
      {
        url: USAFH_NCC_U14,
        what: 'USA Field Hockey’s report of the U-14 division, with its final places',
        quote: 'First Place: WC Eagles Second Place: Texas Pride Third Place: AGH',
      },
      {
        url: USAFH_NCC_U16,
        what: 'USA Field Hockey’s report of the U-16 division, with its final places',
        quote: 'First Place: WC Eagles Second Place: AGH Third Place: Next Level (PA) … 19. RUSH Devils 20. Aim … 24. SF Hawks',
      },
      {
        url: USAFH_NCC_U19,
        what: 'USA Field Hockey’s report of the U-19 division, with its final places',
        quote: 'First Place: WC Eagles Second Place: Focus Third Place: Texas Pride … 19. HTC (CA) 20. Rush Devils',
      },
    ],
    notes: [
      'Twenty-four teams per division, qualified at the Regional Club Championships: pools on the first day, then crossovers and the bracket. The final places are USA Field Hockey’s.',
    ],
    placements: {
      'U14 Girls': [
        'WC Eagles',
        'Texas Pride',
        'AGH',
        'Mayhem',
        'Warhawks',
        'UPRISE',
        'Gateway',
        'IFHCK',
        'Freedom HKY',
        'FDL',
        'Spirit of USA',
        'Focus',
        'BULL CITY',
        'Relentless',
        'NorthEast Elite',
        'H2O',
        'NJ GRIT',
        'Pinnacle',
        'Key Biscayne',
        'CT Elite',
        'Windy City',
        'Pine Tree Premier',
        'PA United',
        'Charlotte Ambush',
      ],
      // USA Field Hockey's list names "Aim" at both 18th and 20th and leaves Wizards out: those two places are left open.
      'U16 Girls': [
        'WC Eagles',
        'AGH',
        'Next Level PA',
        'Texas Pride',
        'South Jersey Edge',
        'Warhawks',
        'Mayhem',
        'New Heights',
        'Next Level MD',
        'Freedom HKY',
        'IFHCK',
        'Pinnacle',
        'Relentless',
        'Spirit of USA',
        'CT Elite',
        'Saints',
        'Windy City',
        null,
        'Rush Devils',
        null,
        'BULL CITY',
        'Patriot',
        'Florida United',
        'SF Hawks',
      ],
      'U19 Girls': [
        'WC Eagles',
        'Focus',
        'Texas Pride',
        'Freedom HKY',
        'AGH',
        'Wizards',
        'CPFH',
        'Gateway',
        'Windy City',
        'NorthEast Elite',
        'BULL CITY',
        'IFHCK',
        'Warhawks',
        'Pinnacle',
        'New Heights',
        'Rye FHA',
        'X-Calibur',
        'Centercourt',
        'HTC CA',
        'Rush Devils',
        'Jersey Intensity',
        'Relentless',
        'FHL',
        'Florida United',
      ],
    },
    divisionNotes: {
      'U16 Girls': 'USA Field Hockey’s list names Aim at both 18th and 20th and leaves Wizards out, so those two places are not given.',
    },
    clubs: { 'SF Hawks': 'sf-hawks', 'HTC CA': 'htc' },
    joint: { 'Rush Devils': RUSH_DEVILS_CLUBS },
    clubNote: `SF Hawks qualified from Region 11 for the U-16 division and HTC CA for the U-19 (USA Field Hockey’s Region 11 results). ${RUSH_DEVILS_NOTE}`,
  },
];
