/**
 * Tournaments run by clubs and by the coaches' association that the national club rating reads (DESIGN §68.1,
 * DATA-SOURCES §1.16m), on TourneyMachine, captured by `pnpm fetch-past-results --set ranking` into
 * data/field-hockey/ranking-results/<id>.json as USA Field Hockey's are. They are rated like any other event of their
 * kind: an indoor one as `indoor`, an outdoor 11v11 one as `showcase`.
 *
 * An event belongs here when it is girls' club hockey at U-14 to U-19, enough of its clubs play elsewhere to compare
 * them, and its scores are published. DESIGN §68.4 lists the ones still to capture, and the one tested and left out.
 *
 * To add one: a line below with its TourneyMachine id, dates and page, then `pnpm fetch-past-results --set ranking
 * --edition <id>`, tie its new team names (data/field-hockey/national-clubs.json; the rating's tests list them) and run
 * `pnpm build-club-rating`.
 */

import type { PastEdition, PastSource } from '../tournaments/past-results-schema';
import type { TmEditionConfig } from './capture-config';
import type { DivisionKind, GameAge, RatedEvent, RatedEventRole } from './rated-event';

interface ClubEvent {
  id: string;
  series: string;
  tournamentId: string;
  name: string;
  organizer: string;
  kind: PastEdition['kind'];
  role: RatedEventRole;
  start: string;
  end: string;
  venue: string;
  place: string;
  /** The organizer's page, quoted. */
  source: PastSource;
  /** TourneyMachine's division name → age group, or `open`. */
  divisions: Readonly<Record<string, GameAge>>;
  /** As RatedEvent's: the divisions that are 7v7 (or 6v6) or co-ed (§70). */
  kinds?: Readonly<Record<string, DivisionKind>>;
  /** As RatedEvent's: a name in two divisions of one age group is two teams. */
  separateDivisions?: true;
  /** TourneyMachine divisions not captured: younger than any the rating reads, or no competition. */
  skipDivisions: readonly string[];
  /** As TmEditionConfig's: a division that holds several age groups → the words its pools' names begin with. */
  splitByPool?: TmEditionConfig['splitByPool'];
  notes: readonly string[];
}

const EVENTS: readonly ClubEvent[] = [
  {
    id: 'cape-ann-winter-classic-2026',
    series: 'cape-ann-winter-classic',
    tournamentId: 'h2026120411292754868bde49dd11141',
    name: '2026 Cape Ann Winter Classic',
    organizer: 'Cape Ann Field Hockey Club',
    kind: 'indoor-tournament',
    role: 'indoor',
    start: '2026-12-19',
    end: '2026-12-20',
    venue: 'Game On',
    place: 'Fitchburg, Mass.',
    source: {
      url: 'https://www.capeannfhc.com/page/tournaments',
      what: 'Cape Ann Field Hockey Club’s tournaments page (dates, age groups, venue, and that it is indoor)',
      quote: 'Cape Ann Winter Classic FIH INDOOR Dates: December 19, 2026: U12 & U16 December 20, 2026: U14 & U19 Location: Game On Fitchburg MA',
    },
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    skipDivisions: ['U12'],
    notes: ['Its U-12 division is not kept.'],
  },
  {
    // The 2026 edition is one of last season's results (src/ingest/tournament-captures/past-results-editions.ts).
    id: 'winter-escape-2025',
    series: 'winter-escape',
    tournamentId: 'h202412151542386269632aafbbac140',
    name: '2025 NFHCA Winter Escape Showcase',
    organizer: 'NFHCA and Performance Sport Events',
    kind: 'national-event',
    role: 'showcase',
    start: '2025-01-17',
    end: '2025-01-19',
    venue: 'Boombah Sports Complex',
    place: 'Sanford, Fla.',
    source: {
      url: 'https://nfhca.org/events/winter-escape-showcase/',
      what: 'The NFHCA’s page for the showcase (its 11v11 division is for every high school age; read for the 2027 event)',
      quote: '11v11 games for 2027-2030 grads. Each team has option to roster maximum of four 2031 grad athletes. … Two teams per club may participate per division.',
    },
    divisions: { 'OPEN DIVISION': 'open' },
    skipDivisions: ['GK/Shooter Showcase', 'READY2PLAY', 'UCS'],
    notes: [
      'A college-recruiting showcase of one 11v11 division for every high school age; no team finished first.',
      'TourneyMachine’s goalie and shooter showcase and its two skills-station listings are not games and are left out.',
    ],
  },
  {
    id: 'h2o-holiday-hockey-2026',
    series: 'h2o-holiday-hockey',
    tournamentId: 'h2026080218573934906065a68c0404a',
    name: '2026 H2O Holiday Hockey',
    organizer: 'H2O Field Hockey',
    kind: 'indoor-tournament',
    role: 'indoor',
    start: '2026-12-19',
    end: '2026-12-19',
    venue: 'Garrison Forest School',
    place: 'Owings Mills, Md.',
    source: {
      url: 'https://assets.tourneymachine.com/Tournament/h2026080218573934906065a68c0404a/Indoor-Tournament-rules.pdf',
      what: 'H2O’s rules for the tournament, linked from its TourneyMachine page (that it is indoor, six a side)',
      quote: 'H2O Indoor Tournament Rules … Six players per team on the field at one time',
    },
    divisions: { U14: 'u14', U16: 'u16' },
    skipDivisions: ['U8', 'U10 Frosty', 'U10 Santa', 'U12 Rudolph', 'U12 Dasher'],
    notes: ['Its divisions younger than U-14 are not kept.'],
  },
  {
    id: 'hcrp-holiday-hockey-2026',
    series: 'hcrp-holiday-hockey',
    tournamentId: 'h20261212155529006679091ac8b0546',
    name: '2026 HCRP Holiday Hockey',
    organizer: 'Howard County Recreation and Parks',
    kind: 'indoor-tournament',
    role: 'indoor',
    start: '2026-12-20',
    end: '2026-12-20',
    venue: 'Meadowbrook Athletic Complex',
    place: 'Ellicott City, Md.',
    source: {
      url: 'https://assets.tourneymachine.com/Tournament/h20261212155529006679091ac8b0546/Youth-Indoor-Tournament-Rules-2026.pdf',
      what: 'The tournament’s rules, linked from its TourneyMachine page (that it is indoor, six a side, for clubs’ girls’ teams with at most one boy on the field)',
      quote: 'Youth Indoor Tournament Rules … Six players per team on the field at one time. Each youth age division is allowed one male player on the field at a time.',
    },
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    skipDivisions: [],
    notes: ['TourneyMachine had posted no score for any of its three finals when it was read.'],
  },
  {
    id: 'hcrp-resolution-rumble-2026',
    series: 'hcrp-resolution-rumble',
    tournamentId: 'h20261215130524581ae7123c9584b4d',
    name: '2026 HCRP Resolution Rumble',
    organizer: 'Howard County Recreation and Parks',
    kind: 'indoor-tournament',
    role: 'indoor',
    start: '2026-12-27',
    end: '2026-12-27',
    venue: 'Meadowbrook Athletic Complex',
    place: 'Ellicott City, Md.',
    source: {
      url: 'https://www.active.com/columbia-md/hockey/field-hockey-classes/fall-field-hockey-tournaments-2026',
      what: 'Howard County Recreation and Parks’ registration page for its 2026 tournaments (that it is indoor, for clubs, and its age groups)',
      quote: 'Resolution Rumble Indoor Club Field Hockey Tournament U14 Resolution Rumble Indoor Club Field Hockey Tournament U16 Resolution Rumble Indoor Club Field Hockey Tournament U19',
    },
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    skipDivisions: ['U12', 'Adult'],
    notes: ['Its U-12 and adult divisions are not kept.'],
  },
  {
    id: 'santa-jam-2026',
    series: 'santa-jam',
    tournamentId: 'h20261202183243513f47c8431098145',
    name: '2026 Santa Jam',
    organizer: 'Performance Sport Events',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-12-27',
    end: '2026-12-27',
    venue: 'Seacoast United Sports Complex',
    place: 'Hampton, N.H.',
    source: {
      url: 'https://performancesportevents.com/tournament/santa-jam-2026-2/',
      what: 'Performance Sport Events’ page for the tournament (its date, venue and ages, and that both divisions kept are seven a side)',
      quote: 'U14 7v7 (6 + GK) – A/B Field OPEN U16/U19 7v7 (6 + GK) – A/B Field Guaranteed 4, 25 min games',
    },
    divisions: { 'U14 Division': 'u14', 'Open U16/U19': 'open' },
    // Seven a side in an indoor arena: neither indoor hockey, which is six a side, nor an eleven's game.
    kinds: { 'U14 Division': 'small', 'Open U16/U19': 'small' },
    skipDivisions: ['U10 Division', 'U12 Division'],
    notes: ['Played seven a side in an indoor arena.', 'Its divisions younger than U-14 are not kept.'],
  },
  {
    // One day of a series that runs to February 27, 2027: each day is a TourneyMachine tournament of its own.
    id: 'premier-sticks-winter-series-2026-12-19',
    series: 'premier-sticks-winter-series',
    tournamentId: 'h20261104173402631ad66e2be53894a',
    name: 'Premier Sticks Indoor Winter Series, December 19, 2026',
    organizer: 'Premier Sticks',
    kind: 'indoor-tournament',
    role: 'indoor',
    start: '2026-12-19',
    end: '2026-12-19',
    venue: 'United Sports',
    place: 'Downingtown, Pa.',
    source: {
      url: 'https://unitedsports.net/premiersticksfh/tournaments/indoor-winter-series/',
      what: 'Premier Sticks’ page for the series (its days, that it is indoor, and who may play)',
      quote: 'Open to club, rec, and school teams 6v6 format (includes GK) *USAFH indoor rules* Guaranteed 4 x 25-minute games',
    },
    divisions: {
      'U14 Cardinals': 'u14',
      'U14 Robins': 'u14',
      'U16 Arctic Fox': 'u16',
      'U16 Penguins': 'u16',
      'U16 Reindeer': 'u16',
      'U19 Frosty Falcons': 'u19',
      'U19 Ice Wolves': 'u19',
      'U19 Winter Wildcats': 'u19',
    },
    skipDivisions: ['U10 Polar Bears', 'U12 Polar Paws', 'U12 Snowy Seals'],
    notes: ['Its divisions younger than U-14 are not kept.'],
  },
  // Found on 2026-12-24 (DATA-SOURCES §1.16m): most are Performance Sport Events', which runs the Shooting Star tournaments.
  {
    // The showcase of November 2025 is one of last season's results, and 2026's is a page of its own.
    id: 'shootingstar-2024',
    series: 'shootingstar',
    tournamentId: 'h202410161821209431f5c9b5ee19e43',
    name: '2024 Shooting Star Thanksgiving',
    organizer: 'Performance Sport Events',
    kind: 'national-event',
    role: 'showcase',
    start: '2024-11-29',
    end: '2024-12-01',
    venue: 'River City Sportsplex',
    place: 'Midlothian, Va.',
    source: {
      url: 'https://performancesportevents.com/wp-content/uploads/2024/11/SSTG24-Club-Packet.pdf',
      what: 'Performance Sport Events’ club packet for the tournament (its dates and formats)',
      quote: 'November 29 – December 1, 2024 … 11v11 … - 54 minute games (2 x 25 min halves) … 7v7 … - 48 minute games (4 x 10 min quarters) … U14 (11 vs 11)/U16/U19 Age Divisions = 18 … U14 (7 vs 7)/U12 Age Divisions = 12',
    },
    divisions: {
      'U14 (11v11) Team Division': 'u14',
      'U14 Girls (7v7) Team Division': 'u14',
      'U16 Team Division': 'u16',
      'U19 Team Division': 'u19',
    },
    kinds: { 'U14 Girls (7v7) Team Division': 'small' },
    skipDivisions: ['GK/Shooter Showcase', 'U12 (7v7) Team Division'],
    notes: [
      'One pool each and five games a team; TourneyMachine names no division champion.',
      'Its U-12 division is not kept, nor TourneyMachine’s goalie and shooter showcase, which is not a competition.',
    ],
  },
  {
    id: 'shooting-star-jamboree-2025',
    series: 'shooting-star-jamboree',
    tournamentId: 'h20250319155658820b2e2b7577c8c49',
    name: '2025 Shooting Star Jamboree',
    organizer: 'Performance Sport Events',
    kind: 'national-event',
    role: 'showcase',
    start: '2025-04-26',
    end: '2025-04-27',
    venue: 'DE Turf Sports Complex',
    place: 'Frederica, Del.',
    source: {
      url: 'https://performancesportevents.com/wp-content/uploads/2025/03/Club-info-packet-25-Jamboree.pdf',
      what: 'Performance Sport Events’ club packet for the tournament (its dates and formats)',
      quote: 'April 26-27, 2025 … 11 vs 11 – U14/U16/U19 Age Divisions = 18 … 7 vs 7 – U12/U14 Age Divisions = 12',
    },
    divisions: {
      'U14 11v11 Team Division': 'u14',
      'U14 7v7 Team Division': 'u14',
      'U16 Team Division': 'u16',
      'U19 Team Division': 'u19',
    },
    kinds: { 'U14 7v7 Team Division': 'small' },
    skipDivisions: ['U12 7v7 Team Division (COED)'],
    notes: ['TourneyMachine names no division champion.', 'Its U-12 division is not kept.'],
  },
  {
    id: 'new-england-college-classic-2026',
    series: 'new-england-college-classic',
    tournamentId: 'h202603041555033660bd65bed67e346',
    name: '2026 New England College Classic',
    organizer: 'Performance Sport Events',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-04-25',
    end: '2026-04-26',
    venue: 'Seacoast United Outdoor Complex',
    place: 'Epping, N.H.',
    source: {
      url: 'https://performancesportevents.com/wp-content/uploads/2026/04/NECCClub-Packet2026.pdf',
      what: 'Performance Sport Events’ club packet for the tournament (its dates and format)',
      quote: 'April 25th – 26th, 2026 … 11v11 - 30 minute games (2 x 15 min halves)',
    },
    divisions: { 'U14 Division': 'u14', 'U16 Division': 'u16', 'U19 Division': 'u19' },
    skipDivisions: ['UNCOMMITTED GAME'],
    notes: ['Games are 30 minutes long.', 'Its “Uncommitted Game”, for individual players, is not kept.'],
  },
  {
    id: 'pre-festival-2026',
    series: 'pre-festival',
    tournamentId: 'h20260722151948261853918c6c7554b',
    name: '2026 Premier Sticks Pre-Festival',
    organizer: 'Premier Sticks',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-11-14',
    end: '2026-11-15',
    venue: 'United Sports',
    place: 'Downingtown, Pa.',
    source: {
      url: 'https://unitedsports.net/premiersticksfh/tournaments/pre-festival/',
      what: 'Premier Sticks’ page for the tournament (its format and ages, and who may play; read for the 2027 event)',
      quote: '11v11 format (includes GK) … Divisions : U14, U16 (Overflow) … Divisions : U16, U19 … Guaranteed 3 x 50 minute games … Registration Open to Club and Independent Teams',
    },
    divisions: {
      'U14 Autumn': 'u14',
      'U14 Harvest': 'u14',
      'U14 Haystack': 'u14',
      'U16 Bonfire': 'u16',
      'U16 Cider': 'u16',
      'U16 Maple': 'u16',
      'U16 Pumpkin': 'u16',
      'U19 Acorns': 'u19',
      'U19 Flannel': 'u19',
      'U19 Orchard': 'u19',
    },
    skipDivisions: [],
    notes: ['Two weeks before the National Hockey Festival. Each division is one pool; TourneyMachine names no champion.'],
  },
  {
    id: 'winter-bash-2026',
    series: 'winter-bash',
    tournamentId: 'h2026112811100309764bc96d847d649',
    name: '2026 Winter Bash',
    organizer: 'Performance Sport Events',
    kind: 'indoor-tournament',
    role: 'indoor',
    start: '2026-12-12',
    end: '2026-12-13',
    venue: 'The Rim Sports Complex',
    place: 'Hampton, N.H.',
    source: {
      url: 'https://performancesportevents.com/tournament/winter-bash-2026/',
      what: 'Performance Sport Events’ page for the tournament (that it is indoor, six a side, and its ages)',
      quote: 'Guaranteed 4 x 25 minute games – 6v6, indoor rules',
    },
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    skipDivisions: ['OPEN U10/U12'],
    notes: ['Its division younger than U-14 is not kept.'],
  },
  {
    id: 'shooting-star-easter-2026',
    series: 'shooting-star-easter',
    tournamentId: 'h20260303182848865e3d167dcf8a043',
    name: '2026 Shooting Star Easter',
    organizer: 'Performance Sport Events',
    kind: 'national-event',
    role: 'showcase',
    start: '2026-04-03',
    end: '2026-04-04',
    venue: 'DE Turf Sports Complex',
    place: 'Frederica, Del.',
    source: {
      url: 'https://performancesportevents.com/wp-content/uploads/2026/03/Club-info-packet-26-Easter.pdf',
      what: 'Performance Sport Events’ club packet for the tournament (its dates and formats)',
      quote: 'April 3-4, 2026 … 11 vs 11 – U14/U16/U19 Age Divisions = 18 … 7 vs 7 – U12/U14 Age Divisions = 12',
    },
    divisions: {
      'U14 11v11 Team Division': 'u14',
      'U14 7v7 Team Division': 'u14',
      'U16 Team Division': 'u16',
      'U19 Team Division': 'u19',
    },
    kinds: { 'U14 7v7 Team Division': 'small' },
    skipDivisions: ['U12 7v7 COED Team Division'],
    notes: ['TourneyMachine names no division champion, and has no score for one U-19 game.', 'Its U-12 division is not kept.'],
  },
  {
    id: 'regional-cup-northeast-2026',
    series: 'regional-cup-northeast',
    tournamentId: 'h202605271332595786036cb6d311b40',
    name: '2026 Regional Cup Northeast',
    organizer: 'Performance Sport Events',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-06-27',
    end: '2026-06-28',
    venue: 'Fore Kicks',
    place: 'Taunton, Mass.',
    source: {
      url: 'https://performancesportevents.com/wp-content/uploads/2026/06/Club-Info-Packet-26-RCT-KC-NE.pdf',
      what: 'Performance Sport Events’ club packet for the Regional Cup and the Kids Cup (their dates and formats)',
      quote: 'June 27 - 28, 2026 … 11v11 - 55 minute games (2 x 25 min halves) … 7 vs 7 – U10/U12/U14 Age Divisions = 12',
    },
    divisions: {
      'U14 Team Division': 'u14',
      'U14 7v7 Team Division': 'u14',
      'U16 Team Division': 'u16',
      'U19 Team Division': 'u19',
    },
    kinds: { 'U14 7v7 Team Division': 'small' },
    // "Wizards" is in both U-14 divisions, on two fields at one time on June 27.
    separateDivisions: true,
    skipDivisions: ['U10 7v7 Team Division', 'U12 7v7 Team Division'],
    notes: [
      'Not USA Field Hockey’s Regional Club Championship: a tournament of the organizer’s own, for New England’s clubs.',
      'TourneyMachine prints it with the organizer’s Kids Cup (U-14 seven a side and younger); of that, only the U-14 is kept.',
    ],
  },
  {
    id: 'limelight-showcase-2026',
    series: 'limelight-showcase',
    tournamentId: 'h20260528125434690e185908ebaa546',
    name: '2026 Limelight Showcase',
    organizer: 'Spooky Nook Sports',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-06-06',
    end: '2026-06-07',
    venue: 'Spooky Nook Sports',
    place: 'Manheim, Pa.',
    source: {
      url: 'https://www.spookynooksports.com/nook-fh-limelight-showcase',
      what: 'Spooky Nook Sports’ page for the showcase (what it is, and its rosters of twelve, which are a seven-a-side team’s)',
      quote:
        'Limelight Showcase is a premier field hockey tournament and instructional clinic designed for athletes interested in playing collegiate field hockey. … Each Limelight team roster can have a maximum of 12 players.',
    },
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    // Read from its rosters of twelve: no page we read states the format itself.
    kinds: { U14: 'small', U16: 'small', U19: 'small' },
    skipDivisions: ['U10', 'U12 - North', 'U12 - South'],
    notes: ['A team enters for Saturday, for Sunday or for both; each day has pools of its own.', 'Its divisions younger than U-14 are not kept.'],
  },
  {
    id: 'ccfhl-fall-youth-2026',
    series: 'ccfhl-fall-youth',
    tournamentId: 'h20260826122422507a1f71b3970ef49',
    name: '2026 CCFHL Fall Youth League',
    organizer: 'Performance Sport Events',
    kind: 'league',
    role: 'showcase',
    start: '2026-09-20',
    end: '2026-10-04',
    venue: 'Moses Brown School',
    place: 'Providence, R.I.',
    source: {
      url: 'https://performancesportevents.com/league/ccfhl-fall-youth-league-26/',
      what: 'Performance Sport Events’ page for the league (its ages and format)',
      quote: 'Age Divisions: U10, U12, U14 … U10, U12, U14: 7 vs 7 (6 players & GK- no additional player without a GK)',
    },
    divisions: { U14: 'u14' },
    kinds: { U14: 'small' },
    skipDivisions: ['U10', 'U12'],
    notes: ['Six teams over two Sundays, 25-minute games.', 'Its divisions younger than U-14 are not kept.'],
  },
  {
    // One TourneyMachine division, "Pumpkin Classic", holds all three ages: "Texas Pride Red" is a team of each.
    id: 'pumpkin-classic-2026',
    series: 'pumpkin-classic',
    tournamentId: 'h2026100813410259581a7cd7bcffd4a',
    name: '2026 Windy City Pumpkin Classic',
    organizer: 'Windy City Field Hockey',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-10-25',
    end: '2026-10-25',
    venue: 'New Trier High School, Northfield Campus',
    place: 'Northfield, Ill.',
    source: {
      url: 'https://www.windycityfieldhockey.com/page/tournaments',
      what: 'Windy City Field Hockey’s tournaments page (its ages, that U-14 is eleven a side and that each pool has its own winner; read for the 2027 event)',
      quote:
        'The Pumpkin Classic is a Windy City hosted tournament for U14, U12 and U10 age groups from clubs and junior high schools. … U14 - 11v11, 24 teams, 4 pools, competing in 28 minute games, single round robin tournament format (no half time and 2 minutes between games), 4 Pool Champions named',
    },
    divisions: { U14: 'u14' },
    splitByPool: { 'Pumpkin Classic': ['U14', 'U12', 'U10'] },
    skipDivisions: ['U12', 'U10'],
    notes: ['Each pool played for a title of its own, in games of 28 minutes.', 'Its divisions younger than U-14 are not kept.'],
  },
  {
    id: 'summer-fling-2026',
    series: 'summer-fling',
    tournamentId: 'h20260529041401739382daf9ea2b04b',
    name: '2026 Cape Ann Summer Fling',
    organizer: 'Cape Ann Field Hockey Club',
    kind: 'tournament',
    role: 'showcase',
    start: '2026-06-13',
    end: '2026-06-13',
    venue: 'Game On',
    place: 'Fitchburg, Mass.',
    source: {
      url: 'https://www.capeannfhc.com/page/tournaments',
      what: 'Cape Ann Field Hockey Club’s tournaments page (that it is seven a side outdoors, and its ages and venue; it still gave the 2025 date when read)',
      quote: 'SPRING FLING 7V7 OUTDOOR TURF Dates: June 14th, 2025: U12-U19 Location: Game On Fitchburg MA Invitations will be sent to clubs who have previously attended our Summer Fling',
    },
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    kinds: { U14: 'small', U16: 'small', U19: 'small' },
    skipDivisions: ['U10', 'U12'],
    notes: ['Its divisions younger than U-14 are not kept.'],
  },
];

export const CLUB_EVENT_TM_EDITIONS: readonly TmEditionConfig[] = EVENTS.map((e) => ({
  id: e.id,
  series: e.series,
  tournamentId: e.tournamentId,
  name: e.name,
  organizer: e.organizer,
  kind: e.kind,
  region: 'national',
  start: e.start,
  end: e.end,
  venue: e.venue,
  place: e.place,
  next: { calendarId: null, href: null },
  sources: [e.source],
  notes: [...e.notes],
  skipDivisions: e.skipDivisions,
  ...(e.splitByPool ? { splitByPool: e.splitByPool } : {}),
  formats: Object.fromEntries(
    Object.keys(e.divisions).map((d) => [d, e.kind === 'indoor-tournament' ? 'indoor' : e.kinds?.[d] === 'small' ? '7v7' : '11v11']),
  ),
  clubs: {},
  clubNote: null,
}));

/** The events as the rating reads them (src/domain/club-rating/rated-events.ts). */
export const CLUB_EVENT_RATED: readonly RatedEvent[] = EVENTS.map(({ id, role, divisions, kinds, separateDivisions }) => ({
  id,
  source: 'ranking',
  role,
  divisions,
  ...(kinds ? { kinds } : {}),
  ...(separateDivisions ? { separateDivisions } : {}),
}));
