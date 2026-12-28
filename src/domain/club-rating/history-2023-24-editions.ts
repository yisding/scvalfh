/**
 * The 2023-24 club season (August 2023 to July 2024), one season before the rating's first prior. Kept as inputs to the
 * national club rating in data/field-hockey/ranking-results/<id>.json, as history-editions.ts keeps 2024-25's, each
 * division's teams tied to no club here.
 *
 * Three kinds of source:
 *
 * - **TourneyMachine** (HISTORY_2023_24_TM_EDITIONS), captured by scripts/by-hand/fetch-past-results.ts `--set ranking`.
 *   USA Field Hockey's own event pages link each national event's tournament. No page was found that links the
 *   Festival of 2023, the Winter Escape, Shooting Star's events, Premier Sticks' and Nook Sports' winter days or the
 *   qualifiers: they were found on TourneyMachine itself.
 * - **USA Field Hockey's results pages** (HISTORY_2023_24_RCC_EDITIONS): the 2024 Regional Club Championships have no
 *   TourneyMachine link. Each region's page prints every game in a table (its day, its pool or place, the two teams and
 *   the score, the winner in bold) and the final standings.
 * - **AltiusLive** (HISTORY_2023_24_JPH_EDITIONS): Junior Premier Hockey's 2024 leagues, as jph-editions.ts has the
 *   later ones.
 *
 * Not found (December 2026): six of the season's thirteen indoor qualifiers (State College, Ellicott City, Louisville, Lock
 * Haven, Hampton and Spring City), and Performance Sport Events' Whiteout, Nor'easter, Deep Freeze, Lucky 7s, Showdown and
 * Regional Cup of 2024. TourneyMachine lists no tournament finished more than about 90 days ago, and no page found links
 * these. The short links tourneymachine.com/R<n> were read from R136486 to R136757, R138300 to R139457 (tournaments created from
 * November 26 to December 20, 2023) and R164161 to R164260, and 150 of those from R139458 to R140250 (to January 10, 2024),
 * where Charlotte's and Downingtown's were. The ones not found are probably between.
 *
 * `seededPools` is left unset: whether these events' pools were drawn by strength has not been checked (DESIGN §72.2).
 */

import type { JphEditionConfig } from './jph-editions';
import type { TmEditionConfig } from './capture-config';
import { RATING_AGES, type DivisionKind, type GameAge, type RatedEvent, type RatingAge } from './rated-event';
import type { PastEdition, PastSource } from '../tournaments/past-results-schema';

interface HistoryEvent {
  id: string;
  role: RatedEvent['role'];
  /** TourneyMachine's division name → age group, or `open`, for the rating: every other division is kept but not rated. */
  divisions: Readonly<Record<string, GameAge>>;
  /** As RatedEvent's: the divisions that are 7v7 or co-ed (§70). */
  kinds?: Readonly<Record<string, DivisionKind>>;
  series: string;
  tournamentId: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  place: string;
  /** Pages beyond TourneyMachine's own, quoted; TourneyMachine's page is added first. */
  sources: readonly PastSource[];
  notes?: readonly string[];
  /** As RatedEvent's: a name in two divisions of one age group is two squads. */
  separateDivisions?: true;
  /** Each division's format where its name does not give one, as the organizer states it. */
  formats?: Readonly<Record<string, string>>;
  /** TourneyMachine divisions not captured: a showcase that is no competition, and adults' and younger ones. */
  skipDivisions?: readonly string[];
  /** As TmEditionConfig's: games printed 0-0 and never played, and a note for their division. */
  unplayed?: TmEditionConfig['unplayed'];
  divisionNotes?: TmEditionConfig['divisionNotes'];
  /** Default: USA Field Hockey. */
  organizer?: string;
  /** Default: a national event. An `indoor-tournament`, a club's or a company's, shows no depth (RatedEvent.noDepth). */
  kind?: PastEdition['kind'];
}

/** A championship's three girls' divisions, as TourneyMachine names them. */
const PLAIN = { 'U14 Girls': 'u14', 'U16 Girls': 'u16', 'U19 Girls': 'u19' } as const;

const USAFH = 'https://www.usafieldhockey.com/events';

const NITQ_NOTE = 'An indoor qualifier for USA Field Hockey’s National Indoor Tournament: each site’s top 12 teams in each age group advance.';

/** A 2023-24 indoor qualifier: `nitq-<site>-2024`, named for the tournament it sends teams to, as nitq-editions.ts names them. */
function nitq(site: string, tournamentId: string, start: string, end: string, venue: string, place: string, rows: string): HistoryEvent {
  return {
    id: `nitq-${site}-2024`,
    role: 'indoor',
    divisions: { 'U-16 Girls': 'u16', 'U-19 Girls': 'u19' },
    series: `nitq-${site}`,
    tournamentId,
    name: `2024 National Indoor Tournament Qualifier, ${place}`,
    start,
    end,
    venue,
    place,
    sources: [
      {
        url: `${USAFH}/2023/december/9/2023-nitq`,
        what: 'USA Field Hockey’s page for the 2023-24 indoor qualifiers (each site’s dates, age groups and venue)',
        quote: `Below are the 2023-24 NITQ host locations. … ${rows}`,
      },
    ],
    notes: [NITQ_NOTE],
  };
}

/** Division names that begin with their age group ("U16", "U16B", "U16 - K") → that age group. */
function byAge(names: readonly string[]): Record<string, RatingAge> {
  return Object.fromEntries(
    names.map((name) => {
      const age = RATING_AGES.find((a) => name.toLowerCase().startsWith(a));
      if (!age) throw new Error(`club rating: '${name}' names no age group`);
      return [name, age];
    }),
  );
}

/** A day of Premier Sticks' indoor series, as club-event-editions.ts has 2026-27's. `day` is the date in words. */
function premierSticks(date: string, tournamentId: string, day: string, skipDivisions: readonly string[], names: readonly string[] = ['U14', 'U16', 'U19']): HistoryEvent {
  return {
    id: `premier-sticks-winter-series-${date}`,
    role: 'indoor',
    divisions: byAge(names),
    series: 'premier-sticks-winter-series',
    tournamentId,
    name: `Premier Sticks Indoor Winter Series, ${day}`,
    organizer: 'Premier Sticks',
    kind: 'indoor-tournament',
    start: date,
    end: date,
    venue: 'United Sports',
    place: 'Downingtown, Pa.',
    sources: [
      {
        url: 'https://unitedsports.net/premiersticksfh/tournaments/indoor-winter-series/',
        what: 'Premier Sticks’ page for the series (that it is indoor, and who may play; read for the 2026-27 series)',
        quote: 'Open to club, rec, and school teams 6v6 format (includes GK) *USAFH indoor rules* Guaranteed 4 x 25-minute games',
      },
    ],
    ...(skipDivisions.length > 0 ? { notes: ['Its adult divisions and those younger than U-14 are not kept.'], skipDivisions } : {}),
    formats: Object.fromEntries(names.map((name) => [name, 'indoor'])),
  };
}

/**
 * A day of Nook Sports' "2023-2024 Winter Field Hockey Tournament Series" at Spooky Nook. No page about it was found:
 * that it is indoor is read from TourneyMachine, whose facilities are "Court 1", "Court 2" and so on. Each age group
 * plays in pools TourneyMachine lists as divisions, by a letter ("U16 - K"), and a club may have a squad of its bare name
 * in two of one age group (Blue Lions, December 17), hence `separateDivisions`.
 */
function nookWinter(date: string, tournamentId: string, day: string, names: readonly string[], skipDivisions: readonly string[]): HistoryEvent {
  return {
    id: `nook-winter-series-${date}`,
    role: 'indoor',
    divisions: byAge(names),
    separateDivisions: true,
    series: 'nook-winter-series',
    tournamentId,
    name: `Nook Sports Winter Field Hockey Series, ${day}`,
    organizer: 'Nook Sports',
    kind: 'indoor-tournament',
    start: date,
    end: date,
    venue: 'Spooky Nook Sports',
    place: 'Manheim, Pa.',
    sources: [],
    notes: [
      'Each pool is a division of its own here, as TourneyMachine lists it; a pool’s placing games, where it has any, have no score there.',
      ...(skipDivisions.length > 0 ? ['Its divisions younger than U-14 are not kept.'] : []),
    ],
    skipDivisions,
  };
}

/** USA Field Hockey's page for the Festival of 2023, which gives Shooting Star's dates too. */
const FESTIVAL_2023: PastSource = {
  url: `${USAFH}/2023/november/24/national-hockey-festival`,
  what: 'USA Field Hockey’s page for the 2023 National Hockey Festival, which names both Thanksgiving events’ dates and states',
  quote: 'The National Hockey Festival and Shooting Star Thanksgiving are slated for November 24 to 26, 2023 in Florida and Virginia, respectively.',
};

/** Where Performance Sport Events keeps its club packets. */
const PSE = 'https://performancesportevents.com/wp-content/uploads';

const EVENTS: readonly HistoryEvent[] = [
  {
    id: 'national-hockey-festival-2023',
    role: 'showcase',
    divisions: { 'U14 (11v11)': 'u14', 'U16 Team Division': 'u16', 'U19 Team Division': 'u19', 'U14 Girls (7v7)': 'u14' },
    kinds: { 'U14 Girls (7v7)': 'small' },
    series: 'national-hockey-festival',
    tournamentId: 'h20231026150842015fb862bc2664943',
    name: '2023 National Hockey Festival',
    start: '2023-11-24',
    end: '2023-11-26',
    venue: null,
    place: 'Naples, Fla.',
    sources: [FESTIVAL_2023],
    skipDivisions: ['GK/Shooter Showcase'],
  },
  {
    id: 'shootingstar-2023',
    role: 'showcase',
    divisions: { 'U14 (11v11)': 'u14', U16: 'u16', U19: 'u19', 'U14 (7v7)': 'u14' },
    kinds: { 'U14 (7v7)': 'small' },
    series: 'shootingstar',
    tournamentId: 'h20231024165310123afecc2ae248c43',
    name: '2023 Shooting Star Thanksgiving',
    organizer: 'Performance Sport Events',
    start: '2023-11-24',
    end: '2023-11-26',
    venue: null,
    place: 'Midlothian and Richmond, Va.',
    sources: [
      FESTIVAL_2023,
      {
        url: `${PSE}/2023/11/SSTG23-Club-Packet.pdf`,
        what: 'Performance Sport Events’ club packet for the tournament (its dates and formats)',
        quote: 'November 24 – November 26, 2023 … U14 (11 vs 11)/U16/U19 Age Divisions = 18 … U14 (7 vs 7)/U12 Age Divisions = 12',
      },
    ],
    skipDivisions: ['GK/Shooter Showcase'],
  },
  // Two winter series of indoor days, each day a TourneyMachine tournament of its own.
  premierSticks('2023-12-02', 'h20231127190818150ef86688cda6549', 'December 2, 2023', ['Adult', 'U12']),
  premierSticks('2023-12-09', 'h202312042136008364963f1b8e51140', 'December 9, 2023', ['U12']),
  premierSticks(
    '2023-12-16',
    'h20231211150019403f8e7bb192a2240',
    'December 16, 2023',
    ['U12A'],
    ['U14A', 'U14B', 'U16A', 'U16B', 'U16C', 'U19A', 'U19B', 'U19C'],
  ),
  premierSticks('2023-12-23', 'h202312112305265920a87a072eead45', 'December 23, 2023', []),
  nookWinter(
    '2023-12-09',
    'h20231202132305913e06fae956a744c',
    'December 9, 2023',
    ['U14 - F', 'U14 - H', 'U14 - S', 'U16 - B', 'U16 - K', 'U16 - M', 'U16 - O', 'U16 - Z', 'U19 - A', 'U19 - G', 'U19 - L', 'U19 - R', 'U19 - T'],
    ['U10', 'U12 - C', 'U12 - D'],
  ),
  nookWinter(
    '2023-12-10',
    'h2023120404304965677cea04dd08443',
    'December 10, 2023',
    ['U14 - H', 'U14 - S', 'U16 - B', 'U16 - K', 'U16 - M', 'U19 - A', 'U19 - R'],
    ['U12 - C', 'U12 - D'],
  ),
  nookWinter(
    '2023-12-16',
    'h202312091805094594cbfd61a4f8443',
    'December 16, 2023',
    ['U14 - K', 'U14 - S'],
    ['U10 - C', 'U10 - D', 'U12 - A', 'U12 - B', 'U12 - M'],
  ),
  nookWinter(
    '2023-12-17',
    'h20231209210853530d397bbd0cd524c',
    'December 17, 2023',
    ['U14 - C', 'U14 - H', 'U14 - S', 'U14 - T', 'U16 - B', 'U16 - K', 'U16 - M', 'U16 - X', 'U16 - Z', 'U19 - L', 'U19 - P', 'U19 - R', 'U19- F'],
    [],
  ),
  premierSticks('2024-01-06', 'h20231227195746798f849d569fc1e4a', 'January 6, 2024', ['U12A', 'U12B'], ['U14A', 'U14B', 'U16A', 'U16B', 'U16C', 'U19A', 'U19B']),
  nookWinter(
    '2024-01-06',
    'h20231229170628676a97bc036856d41',
    'January 6, 2024',
    ['U14 - L', 'U14 - N', 'U14 - T', 'U14 - Z', 'U16 - K', 'U16 - R', 'U16- U', 'U16 - W', 'U19 - A', 'U19 - P', 'U19 - X'],
    ['U8', 'U10', 'U12- D', 'U12 - H', 'U12 - M', 'U12 - S'],
  ),
  nitq(
    'collegeville',
    'h202311281401488961cd2da5fa54f47',
    '2023-12-09',
    '2023-12-10',
    'Ursinus College',
    'Collegeville, Pa.',
    'December 9 | Ursinus College | 24 | U-16 | Collegeville, Pa. … December 10 | Ursinus College | 24 | U-19 | Collegeville, Pa.',
  ),
  nitq(
    'fitchburg',
    'h2023120518002807906e9377385554b',
    '2023-12-16',
    '2023-12-17',
    'Game On Fitchburg',
    'Fitchburg, Mass.',
    'December 16 | Game on Fitchburg | 24 | U-16 | Fitchburg, Mass. … December 17 | Game on Fitchburg | 24 | U-19 | Fitchburg, Mass.',
  ),
  nitq(
    'ithaca',
    'h202312060451150743eefd820e59042',
    '2023-12-16',
    '2023-12-17',
    'Ithaca College',
    'Ithaca, N.Y.',
    'December 16 | Ithaca College | 24 | U-16 | Ithaca, N.Y. … December 17 | Ithaca College | 24 | U-19 | Ithaca, N.Y.',
  ),
  nitq(
    'spooky-nook',
    'h20231205201724926b8c9decd8e1846',
    '2023-12-16',
    '2023-12-16',
    'Spooky Nook Sports',
    'Manheim, Pa.',
    'December 16 | Spooky Nook Sports | 24 | U-16 | Lancaster, Pa. … December 16 | Spooky Nook Sports | 24 | U-19 | Lancaster, Pa.',
  ),
  nitq(
    'virginia-beach',
    'h20231214164628240feab52625ead4e',
    '2024-01-06',
    '2024-01-07',
    'Virginia Beach Field House',
    'Virginia Beach, Va.',
    'January 6 | Virginia Beach Field House | 24 | U-16 | Virginia Beach, Va. … January 7 | Virginia Beach Field House | 24 | U-19 | Virginia Beach, Va.',
  ),
  nitq(
    'charlotte',
    'h2023122218450046096d5ec6ce71d40',
    '2024-01-06',
    '2024-01-07',
    'Sports Connection North Lake',
    'Charlotte, N.C.',
    'January 6 | Sports Connection North Lake | 24 | U-16 | Charlotte, N.C. … January 7 | Sports Connection North Lake | 24 | U-19 | Charlotte, N.C.',
  ),
  nitq(
    'downingtown',
    'h20231221195524060fb7918e5804949',
    '2024-01-07',
    '2024-01-07',
    'United Sports Training Center',
    'Downingtown, Pa.',
    'January 7 | United Sports Training Center | 24 | U-16 | Downingtown, Pa. … January 7 | United Sports Training Center | 24 | U-19 | Downingtown, Pa.',
  ),
  {
    id: 'winter-bash-2023',
    role: 'indoor',
    divisions: { 'U14 Division': 'u14', 'U16 Division': 'u16', 'U19 Division': 'u19' },
    series: 'winter-bash',
    tournamentId: 'h202312051348517487082469c4f6846',
    name: '2023 Winter Bash',
    organizer: 'Performance Sport Events',
    kind: 'indoor-tournament',
    start: '2023-12-16',
    end: '2023-12-17',
    venue: 'The Rim Sports Complex',
    place: 'Hampton, N.H.',
    sources: [
      {
        url: 'https://performancesportevents.com/tournament/winter-bash-2026/',
        what: 'Performance Sport Events’ page for the tournament (that it is indoor, six a side; read for the 2026 one)',
        quote: 'Guaranteed 4 x 25 minute games – 6v6, indoor rules',
      },
    ],
    notes: ['Its division younger than U-14 is not kept.'],
    formats: { 'U14 Division': 'indoor', 'U16 Division': 'indoor', 'U19 Division': 'indoor' },
    skipDivisions: ['U12 Division'],
  },
  {
    id: 'arctic-bash-2024',
    role: 'indoor',
    divisions: { U16: 'u16', U19: 'u19' },
    series: 'arctic-bash',
    tournamentId: 'h20231217173823612c837f905409f4b',
    name: '2024 Arctic Bash',
    organizer: 'Performance Sport Events',
    kind: 'indoor-tournament',
    start: '2024-01-06',
    end: '2024-01-07',
    venue: 'The Rim Sports Complex',
    place: 'Hampton, N.H.',
    sources: [
      {
        url: 'https://performancesportevents.com/tournament/arctic-bash-2027/',
        what: 'Performance Sport Events’ page for the tournament (that it is indoor, six a side; read for the 2027 one)',
        quote: 'Guaranteed 4 x 25 minute games – 6v6, indoor rules',
      },
    ],
    notes: ['Its U-14 division is not kept, for TourneyMachine has no score of it, nor its younger one.'],
    formats: { U16: 'indoor', U19: 'indoor' },
    skipDivisions: ['U12', 'U14'],
  },
  {
    // No page about it was found: that it is indoor is its name's, and the building's (NYA Sports & Fitness).
    id: 'aim-indoor-jamboree-2024',
    role: 'indoor',
    divisions: { U14: 'u14', U16: 'u16', U19: 'u19' },
    series: 'aim-indoor-jamboree',
    tournamentId: 'h20231229160855362a72b5acc9f674c',
    name: '2024 AIM Indoor Jamboree',
    organizer: 'AIM Athletes',
    kind: 'indoor-tournament',
    start: '2024-01-28',
    end: '2024-01-28',
    venue: 'NYA Sports & Fitness',
    place: 'Newtown, Conn.',
    sources: [],
    notes: ['Its division younger than U-14 is not kept.'],
    formats: { U14: 'indoor', U16: 'indoor', U19: 'indoor' },
    skipDivisions: ['U12'],
  },
  {
    id: 'winter-escape-2024',
    role: 'showcase',
    divisions: { OPEN: 'open' },
    series: 'winter-escape',
    tournamentId: 'h20231212195507396b735ef1803ed4d',
    name: '2024 NFHCA Winter Escape Showcase',
    organizer: 'NFHCA and Performance Sport Events',
    start: '2024-01-12',
    end: '2024-01-14',
    venue: 'Boombah Sports Complex',
    place: 'Sanford, Fla.',
    sources: [
      {
        url: 'https://nfhca.org/events/winter-escape-showcase/',
        what: 'The NFHCA’s page for the showcase (its 11v11 division is for every high school age; read for the 2027 event)',
        quote: '11v11 games for 2027-2030 grads. Each team has option to roster maximum of four 2031 grad athletes. … Two teams per club may participate per division.',
      },
    ],
    notes: [
      'A college-recruiting showcase of one 11v11 division for every high school age; no team finished first.',
      'TourneyMachine’s goalie and shooter showcase and its two skills-station listings are not games and are left out.',
    ],
    skipDivisions: ['GK/Shooter Showcase', 'READY2PLAY', 'UCS'],
  },
  {
    id: 'sunshine-showcase-2024',
    role: 'showcase',
    divisions: { 'U-14 Girls 11v11': 'u14', 'U-16 Girls': 'u16', 'U-19 Girls': 'u19', 'U-14 Girls 7v7': 'u14', 'U-14 Co-Ed': 'u14' },
    kinds: { 'U-14 Girls 7v7': 'small', 'U-14 Co-Ed': 'small' },
    series: 'sunshine-showcase',
    tournamentId: 'h202311301656089169c46b96015b04c',
    name: '2024 Sunshine Showcase',
    start: '2024-01-26',
    end: '2024-01-28',
    venue: 'ESPN Wide World of Sports Complex',
    place: 'Orlando, Fla.',
    sources: [
      {
        url: `${USAFH}/2024/january/26/sunshine-showcase`,
        what: 'USA Field Hockey’s page for the 2024 Sunshine Showcase (dates, venue and each division’s format)',
        quote:
          '2024 Sunshine Showcase at ESPN Wide World of Sports Complex … Games will take place Friday, January 26 through Sunday, January 28, 2024. … This premier tournament will offer the following divisions for 2024: U-10 Co-Ed (7v7), U-12 Co-Ed (7v7), U-14 Co-Ed (7v7), U-14 Girls (7v7), U-14 Girls (11v11), U-16 Girls (11v11) and U-19 Girls (11v11).',
      },
    ],
    formats: { 'U-10 Co-Ed': '7v7', 'U-12 Co-Ed': '7v7', 'U-14 Co-Ed': '7v7', 'U-16 Girls': '11v11', 'U-19 Girls': '11v11' },
  },
  {
    // No name is in both waves, as two were in 2025, so `separateDivisions` is not set (DESIGN §69.1).
    id: 'nit-u14-2024',
    role: 'indoor',
    divisions: { 'Wave 1': 'u14', 'Wave 2': 'u14' },
    series: 'nit-u14',
    tournamentId: 'h20240204193142610f85d145b33c047',
    name: '2024 U-14 National Indoor Tournament',
    start: '2024-02-16',
    end: '2024-02-19',
    venue: 'Spooky Nook Sports',
    place: 'Manheim, Pa.',
    sources: [
      {
        url: `${USAFH}/2024/February/16/nit`,
        what: 'USA Field Hockey’s page for the 2024 National Indoor Tournament (each weekend’s dates and venue)',
        quote: 'U-14 Girls & Co-Ed NIT | February 16-19, 2024 | Spooky Nook Sports, Lancaster, Pa.',
      },
    ],
  },
  {
    id: 'nif-2024',
    role: 'festival',
    divisions: PLAIN,
    series: 'nif',
    tournamentId: 'h20240131153647224e49fde47f5f240',
    name: '2024 National Indoor Festival',
    start: '2024-02-17',
    end: '2024-02-19',
    venue: 'Virginia Beach Sports Center',
    place: 'Virginia Beach, Va.',
    sources: [
      {
        url: `${USAFH}/2024/February/17/national-indoor-festival`,
        what: 'USA Field Hockey’s page for the 2024 National Indoor Festival (dates and venue)',
        quote:
          'registration will be opening soon for the 2024 National Indoor Festival (NIF), presented by Team IP, at the Virginia Beach Sports Center in Virginia Beach, Va. … The NIF games will begin on Saturday, February 17, 2024 and conclude on Monday, February 19, 2024.',
      },
    ],
    notes: [
      'A National Indoor Festival: USA Field Hockey’s indoor event for club teams that is not a qualifier or a championship (each pool crowns a pool winner).',
    ],
  },
  {
    id: 'nit-richmond-2024',
    role: 'indoor',
    divisions: { 'U-19 Girls': 'u19', 'U-19 Girls Tiers': 'u19' },
    series: 'nit-richmond',
    // TourneyMachine reuses this tournament's id from year to year: these are the 2024 games as read in December 2026.
    tournamentId: 'h2016041312393284480446becc5744e',
    name: '2024 U-19 National Indoor Tournament',
    start: '2024-02-23',
    end: '2024-02-25',
    venue: 'Greater Richmond Convention Center',
    place: 'Richmond, Va.',
    sources: [
      {
        url: `${USAFH}/2024/February/16/nit`,
        what: 'USA Field Hockey’s page for the 2024 National Indoor Tournament (each weekend’s dates and venue)',
        quote: 'U-19 Boys, U-19 Girls & Adult NIT | February 23-25, 2024 | Greater Richmond Convention Center, Richmond, Va.',
      },
    ],
    skipDivisions: ['Men', 'Women'],
  },
  {
    id: 'nit-u16-2024',
    role: 'indoor',
    divisions: { 'U-16 Girls': 'u16', 'U-16 Girls Tiers': 'u16' },
    series: 'nit-u16',
    tournamentId: 'h20240212215959786bf0148ee134e48',
    name: '2024 U-16 National Indoor Tournament',
    start: '2024-03-01',
    end: '2024-03-03',
    venue: 'Spooky Nook Sports',
    place: 'Manheim, Pa.',
    sources: [
      {
        url: `${USAFH}/2024/February/16/nit`,
        what: 'USA Field Hockey’s page for the 2024 National Indoor Tournament (each weekend’s dates and venue)',
        quote: 'U-16 Girls NIT | March 1-3, 2024 | Spooky Nook Sports, Lancaster, Pa.',
      },
    ],
  },
  {
    id: 'shooting-star-jamboree-2024',
    role: 'showcase',
    divisions: { 'U14 11v11 Team Division': 'u14', 'U14 7v7 Team Division': 'u14', 'U16 Team Division': 'u16', 'U19 Team Division': 'u19' },
    kinds: { 'U14 7v7 Team Division': 'small' },
    series: 'shooting-star-jamboree',
    tournamentId: 'h20240203171411789d23f701e0e2e49',
    name: '2024 Shooting Star Jamboree',
    organizer: 'Performance Sport Events',
    start: '2024-04-13',
    end: '2024-04-14',
    venue: 'DE Turf Sports Complex',
    place: 'Frederica, Del.',
    sources: [
      {
        url: `${PSE}/2024/03/Club-info-packet-24-Jamboree-2.0.pdf`,
        what: 'Performance Sport Events’ club packet for the tournament (its dates and formats)',
        quote: 'April 13-14, 2024 … 11 vs 11 – U14/U16/U19 Age Divisions = 18 … 7 vs 7 – U12/U14 Age Divisions = 12',
      },
    ],
    notes: ['Its U-12 division is not kept.'],
    skipDivisions: ['U12 Team Division'],
  },
  {
    id: 'ncc-2024',
    role: 'championship',
    divisions: PLAIN,
    series: 'ncc',
    tournamentId: 'h20240501204035227b26f236effb048',
    name: '2024 National Club Championships',
    start: '2024-06-22',
    end: '2024-06-30',
    venue: null,
    place: 'Virginia Beach, Va.',
    sources: [
      {
        url: `${USAFH}/2024/june/22/ncc`,
        what: 'USA Field Hockey’s page for the 2024 National Club Championship (each age group’s days)',
        quote: 'Jun 22, 2024 - Jun 30, 2024 | National | Virginia Beach, VA, USA … U-14 Girls June 22-24, 2024 U-16 Girls June 25-27, 2024 U-19 Girls June 28-30, 2024',
      },
      {
        url: 'https://www.usafieldhockey.com/news/2024/october/18/usa-field-hockey-releases-updated-national-club-rankings-2024',
        what: 'USA Field Hockey’s October 2024 ranking (the U-19 places that three placing games would have settled, each shared)',
        quote: 'T-9th: North East Elite … T-9th: Wizards FHC … T-11th: Aim FH … T-11th: PA Revolution … T-15th: Pinnacle FH … T-15th: Delaware Sharks',
      },
    ],
    // Every game from 3:40 p.m. of the last day on is printed 0-0, and no other game of the division ended level at 0-0.
    // As in 2025, when USA Field Hockey said such games were not played (history-editions.ts); for 2024 its shared places say it.
    unplayed: { 'U19 Girls': ['B38', 'B41', 'B44'] },
    divisionNotes: { 'U19 Girls': 'TourneyMachine prints the last three placing games 0-0. They are read as not played: USA Field Hockey shares each place they would have settled.' },
  },
];

export const HISTORY_2023_24_TM_EDITIONS: readonly TmEditionConfig[] = EVENTS.map((e) => ({
  id: e.id,
  series: e.series,
  tournamentId: e.tournamentId,
  name: e.name,
  organizer: e.organizer ?? 'USA Field Hockey',
  kind: e.kind ?? 'national-event',
  region: 'national',
  start: e.start,
  end: e.end,
  venue: e.venue,
  place: e.place,
  next: { calendarId: null, href: null },
  sources: [...e.sources],
  notes: [...(e.notes ?? [])],
  ...(e.formats ? { formats: e.formats } : {}),
  ...(e.unplayed ? { unplayed: e.unplayed } : {}),
  ...(e.divisionNotes ? { divisionNotes: e.divisionNotes } : {}),
  ...(e.skipDivisions ? { skipDivisions: e.skipDivisions } : {}),
  clubs: {},
  clubNote: null,
}));

/** A table or a standings list of a region's results page: the heading it is under, and which one there when several are. */
export interface RccPageBlock {
  /** The heading, verbatim: 'U-14 Region 3'. */
  heading: string;
  /** The table's place under the heading, from 0; every one when unset. */
  tables?: readonly number[];
  /** The standings' entries that are this division's, [from, to), from 0; every one when unset. */
  standings?: readonly [from: number, to: number];
}

export interface RccPageDivision {
  name: 'U-14 Girls' | 'U-16 Girls' | 'U-19 Girls';
  age: RatingAge;
  /** Where the page prints its games and its final standings: under its own heading, except in Region 7. */
  games: readonly RccPageBlock[];
  standings: RccPageBlock;
  /** Printed name → the name the team has in the file, for a misprint or a team the page names two ways. */
  aliases?: Readonly<Record<string, string>>;
}

/**
 * Regional championships of 2024 held as one tournament, read from the region's page of results. They were read once, on
 * 2026-12-24, and no script reads them again: `games`, `standings` and `aliases` record where the page's own order or
 * spelling was read past.
 */
export interface RccPageEdition {
  /** `rcc-region-<region>[-<ages>]-2024`, as the 2025 and 2026 ones are. */
  id: string;
  series: string;
  name: string;
  /** The region's results page. */
  url: string;
  /** The first and last game days, checked against the games. */
  start: string;
  end: string;
  venue: string;
  place: string;
  /** The rows of USA Field Hockey's page for the championships that give these dates and venues, verbatim. */
  rows: string;
  divisions: readonly RccPageDivision[];
}

const RCC_PAGE = `${USAFH}/2024/may/04/rcc`;

type Ages = readonly RatingAge[];
const AGE_LABEL: Readonly<Record<RatingAge, 'U-14' | 'U-16' | 'U-19'>> = { u14: 'U-14', u16: 'U-16', u19: 'U-19' };

interface RccOptions {
  aliases?: Partial<Record<RatingAge, Readonly<Record<string, string>>>>;
  /** A division whose games or standings are not (only) under its own heading. */
  blocks?: Partial<Record<RatingAge, Pick<RccPageDivision, 'games' | 'standings'>>>;
  /** All of the region's age groups together: the id and the name give no ages. */
  whole?: true;
}

function rcc(region: string, ages: Ages, start: string, end: string, venue: string, place: string, rows: string, o: RccOptions = {}): RccPageEdition {
  const r = region.toLowerCase();
  return {
    id: `rcc-region-${r}${o.whole ? '' : `-${ages.join('-')}`}-2024`,
    series: `rcc-region-${r}`,
    name: `2024 Regional Club Championship, Region ${region}${o.whole ? '' : ` (${ages.map((a) => AGE_LABEL[a]).join(' and ')})`}`,
    url: `${RCC_PAGE}/result-${region === '8S' ? '8s' : region}`,
    start,
    end,
    venue,
    place,
    rows: `Region ${region} … ${rows}`,
    divisions: ages.map((age): RccPageDivision => {
      const heading = `${AGE_LABEL[age]} Region ${region}`;
      const { games, standings } = o.blocks?.[age] ?? { games: [{ heading }], standings: { heading } };
      return { name: `${AGE_LABEL[age]} Girls`, age, games, standings, ...(o.aliases?.[age] ? { aliases: o.aliases[age] } : {}) };
    }),
  };
}

const NEE = { 'NorthEast Elite': 'North East Elite' } as const;

/**
 * The 2024 Regional Club Championships, May 4 to June 9, 2024: 29 divisions of ten regions. Region 11 had no U-14
 * division. The dates, venues and towns are those of the championships' page.
 */
export const HISTORY_2023_24_RCC_EDITIONS: readonly RccPageEdition[] = [
  rcc('3', ['u14'], '2024-06-08', '2024-06-09', 'Seacoast United Outdoor Complex', 'Epping, N.H.', 'June 8-9 | U-14 | Seacoast United Outdoor Complex | Epping, N.H.', {
    aliases: { u14: NEE },
  }),
  rcc('3', ['u16'], '2024-06-01', '2024-06-02', 'College of the Holy Cross', 'Worcester, Mass.', 'June 1-2 | U-16 | College of the Holy Cross | Worcester, Mass.', {
    aliases: { u16: { ...NEE, 'Maint Styx': 'Maine Styx' } },
  }),
  rcc('3', ['u19'], '2024-06-08', '2024-06-09', 'Brown University', 'Providence, R.I.', 'June 8-9 | U-19 | Brown University | Providence, R.I.', {
    aliases: { u19: { Coastl: 'Coastal', 'Striker Stars': 'Strikers Stars' } },
  }),
  rcc('4', ['u14'], '2024-06-01', '2024-06-02', 'Sacred Heart Greenwich', 'Greenwich, Conn.', 'June 1-2 | U-14 | Sacred Heart Greenwich | Greenwich, Conn.'),
  rcc(
    '4',
    ['u16', 'u19'],
    '2024-06-08',
    '2024-06-09',
    'Sacred Heart Greenwich',
    'Greenwich, Conn.',
    'June 8-9 | U-16 | Sacred Heart Greenwich | Greenwich, Conn. | June 8-9 | U-19 | Sacred Heart Greenwich | Greenwich, Conn.',
    // The standings' 7th, "Rye HC", is the tables' "Rye FHA", which won the game for 7th.
    { aliases: { u16: { 'Rye HC': 'Rye FHA' } } },
  ),
  rcc('5', ['u14'], '2024-05-18', '2024-05-19', 'Penn State University', 'State College, Pa.', 'May 18-19 | U-14 | Penn State University | State College, Pa.', {
    aliases: { u14: { 'Next Level PA': 'Next Level (PA)' } },
  }),
  rcc('5', ['u16'], '2024-05-25', '2024-05-26', 'Ursinus College', 'Collegeville, Pa.', 'May 25-26 | U-16 | Ursinus College | Collegeville, Pa.'),
  rcc('5', ['u19'], '2024-05-11', '2024-05-12', 'The Training Center', 'Spring City, Pa.', 'May 11-12 | U-19 | The Training Center | Spring City, Pa.'),
  rcc('6', ['u14'], '2024-06-08', '2024-06-09', 'Lafayette College', 'Easton, Pa.', 'June 8-9 | U-14 | Lafayette College | Easton, Pa.', {
    aliases: { u14: { 'South Jersey Edge': 'SJ Edge' } },
  }),
  rcc('6', ['u16'], '2024-05-25', '2024-05-26', 'Lafayette College', 'Easton, Pa.', 'May 25-26 | U-16 | Lafayette College | Easton, Pa.', {
    aliases: { u16: { 'Mid-Jersey Kngihts': 'Mid-Jersey Knights' } },
  }),
  rcc('6', ['u19'], '2024-05-11', '2024-05-12', 'Lafayette College', 'Easton, Pa.', 'May 11-12 | U-19 | Lafayette College | Easton, Pa.', {
    aliases: { u19: { NJGRIT: 'NJ GRIT' } },
  }),
  rcc(
    '7',
    ['u14', 'u19'],
    '2024-05-18',
    '2024-05-19',
    'University of Delaware',
    'Newark, Del.',
    'May 17-19 | U-14 | University of Delaware | Newark, Del. … May 17-19 | U-19 | University of Delaware | Newark, Del.',
    {
      aliases: { u14: { 'Next Level MD': 'Next Level' }, u19: { 'DE Sharks': 'Delaware Sharks' } },
      // The page prints U-16's second day and its standings under U-19's heading, after U-19's own.
      blocks: { u19: { games: [{ heading: 'U-19 Region 7', tables: [0, 1] }], standings: { heading: 'U-19 Region 7', standings: [0, 4] } } },
    },
  ),
  rcc('7', ['u16'], '2024-06-01', '2024-06-02', 'University of Delaware', 'Newark, Del.', 'May 31 - June 2 | U-16 | University of Delaware | Newark, Del.', {
    aliases: { u16: { 'So MD Eliminators': 'SoMD Eliminators', 'SoMD Elimiinators': 'SoMD Eliminators' } },
    blocks: {
      u16: {
        games: [{ heading: 'U-16 Region 7' }, { heading: 'U-19 Region 7', tables: [2] }],
        standings: { heading: 'U-19 Region 7', standings: [4, 16] },
      },
    },
  }),
  rcc('8N', ['u14'], '2024-06-08', '2024-06-09', 'Regional Training Center', 'Virginia Beach, Va.', 'June 8-9 | U-14 | Regional Training Center | Virginia Beach, Va.'),
  rcc('8N', ['u16'], '2024-05-25', '2024-05-26', 'Regional Training Center', 'Virginia Beach, Va.', 'May 25-26 | U-16 | Regional Training Center | Virginia Beach, Va.', {
    aliases: { u16: { Relentless: 'Relentless FH' } },
  }),
  rcc('8N', ['u19'], '2024-05-04', '2024-05-05', 'Regional Training Center', 'Virginia Beach, Va.', 'May 4-5 | U-19 | Regional Training Center | Virginia Beach, Va.'),
  rcc('8S', ['u14'], '2024-06-08', '2024-06-09', 'Queens University', 'Charlotte, N.C.', 'June 8-9 | U-14 | Queens University | Charlotte, N.C.'),
  rcc('8S', ['u16'], '2024-05-04', '2024-05-05', 'Queens University', 'Charlotte, N.C.', 'May 4-5 | U-16 | Queens University | Charlotte, N.C.'),
  rcc('8S', ['u19'], '2024-05-18', '2024-05-19', 'Queens University', 'Charlotte, N.C.', 'May 18-19 | U-19 | Queens University | Charlotte, N.C.', {
    aliases: { u19: { 'Bully City': 'Bull City', Atlanta: 'Atlanta FHC', 'Florida United FH': 'Florida United' } },
  }),
  rcc(
    '9',
    ['u14', 'u16', 'u19'],
    '2024-05-10',
    '2024-05-12',
    'University of Michigan',
    'Ann Arbor, Mich.',
    'May 10-11 | U-14 | University of Michigan | Ann Arbor, Mich. | May 11-12 | U-16 | University of Michigan | Ann Arbor, Mich. | May 11-12 | U-19 | University of Michigan | Ann Arbor, Mich.',
    {
      whole: true,
      aliases: {
        // Pool B's third team is "Bluegrass Bermuda" in one game and "Bluegrass Premier" in the other.
        u14: { 'Bluegrass Premier': 'Bluegrass Bermuda', 'Fer de Lance': 'FDL', 'FH Life': 'FHL' },
        u16: { 'Fer de Lance': 'FDL', 'FH Life': 'FHL' },
        u19: { 'FH Life': 'FHL' },
      },
    },
  ),
  rcc(
    '10',
    ['u14', 'u16', 'u19'],
    '2024-05-11',
    '2024-05-12',
    'Sport Port & Villa Duchesne',
    'St. Louis, Mo.',
    'May 11-12 | U-14 | Sport Port & Villa Duchesne | St. Louis, Mo. | May 11-12 | U-16 | Sport Port & Villa Duchesne | St. Louis, Mo. | May 11-12 | U-19 | Sport Port & Villa Duchesne | St. Louis, Mo.',
    { whole: true },
  ),
  rcc(
    '11',
    ['u16', 'u19'],
    '2024-05-04',
    '2024-05-05',
    'Chula Vista Elite Athlete Training Center',
    'Chula Vista, Calif.',
    'May 4-5 | U-16 | Chula Vista Elite Athlete Training Center | Chula Vista, Calif. | May 4-5 | U-19 | Chula Vista Elite Athlete Training Center | Chula Vista, Calif.',
    { whole: true },
  ),
];

/** The 2023-24 seasons of Junior Premier Hockey's leagues, in the shape of jph-editions.ts. Its indoor league had a U-14 division. */
export const HISTORY_2023_24_JPH_EDITIONS: readonly JphEditionConfig[] = [
  {
    id: 'jpil-2024',
    series: 'jpil',
    name: '2024 Junior Premier Indoor League',
    start: '2023-12-23',
    end: '2024-02-17',
    place: null,
    format: 'indoor',
    competitions: [
      { id: 197, title: 'JPIL U14 Division', division: 'U-14', age: 'u14' },
      { id: 196, title: 'JPIL Elite U16', division: 'U-16', age: 'u16' },
      { id: 195, title: 'JPIL Elite U19', division: 'U-19', age: 'u19' },
    ],
  },
  {
    id: 'jpol-2024',
    series: 'jpol',
    name: '2024 Junior Premier Outdoor League',
    start: '2024-04-13',
    end: '2024-06-09',
    place: null,
    format: '11v11',
    competitions: [
      { id: 210, title: '2024 U14 JPOL Combined Regions', division: 'U-14 Combined', age: 'u14' },
      { id: 208, title: '2024 Region 8: South U14 JPOL', division: 'U-14 Region 8, South', age: 'u14' },
      { id: 212, title: '2024 JPOL U16 Elite', division: 'U-16 Elite', age: 'u16' },
      { id: 213, title: '2024 Region 1-4: Northeast/ New York U16 JPOL', division: 'U-16 Regions 1 to 4, Northeast and New York', age: 'u16' },
      { id: 203, title: '2024 Region 5: Pennsylvania U16 JPOL', division: 'U-16 Region 5, Pennsylvania', age: 'u16' },
      { id: 205, title: '2024 Region 6: New Jersey U16 JPOL', division: 'U-16 Region 6, New Jersey', age: 'u16' },
      { id: 201, title: '2024 Region 7: Chesapeake U16 JPOL', division: 'U-16 Region 7, Chesapeake', age: 'u16' },
      { id: 207, title: '2024 Region 8: South U16 JPOL', division: 'U-16 Region 8, South', age: 'u16' },
      { id: 211, title: '2024 JPOL U19 Elite', division: 'U-19 Elite', age: 'u19' },
      { id: 214, title: '2024 Region 1-4: Northeast/ New York U19 JPOL', division: 'U-19 Regions 1 to 4, Northeast and New York', age: 'u19' },
      { id: 204, title: '2024 Region 5: Pennsylvania U19 JPOL', division: 'U-19 Region 5, Pennsylvania', age: 'u19' },
      { id: 206, title: '2024 Region 6: New Jersey U19 JPOL', division: 'U-19 Region 6, New Jersey', age: 'u19' },
      { id: 202, title: '2024 Region 7: Chesapeake U19 JPOL', division: 'U-19 Region 7, Chesapeake', age: 'u19' },
      { id: 209, title: '2024 Region 8: South U19 JPOL', division: 'U-19 Region 8, South', age: 'u19' },
    ],
  },
];

/** The events as the rating reads them (src/domain/club-rating/rated-events.ts). */
export const HISTORY_2023_24_RATED_EVENTS: readonly RatedEvent[] = [
  ...EVENTS.map(
    ({ id, role, kind, divisions, kinds, separateDivisions }): RatedEvent => ({
      id,
      source: 'ranking',
      role,
      divisions,
      ...(kinds ? { kinds } : {}),
      ...(separateDivisions ? { separateDivisions } : {}),
      ...(role === 'indoor' && kind === 'indoor-tournament' ? { noDepth: true as const } : {}),
    }),
  ),
  ...HISTORY_2023_24_RCC_EDITIONS.map(
    (e): RatedEvent => ({ id: e.id, source: 'ranking', role: 'championship', divisions: Object.fromEntries(e.divisions.map((d) => [d.name, d.age])) }),
  ),
  // As jph-editions.ts reads the later seasons: the indoor league as `indoor`, the outdoor one as a `showcase`, a club's
  // squad in Elite and its squad in its region's league as two.
  ...HISTORY_2023_24_JPH_EDITIONS.map(
    (e): RatedEvent => ({
      id: e.id,
      source: 'ranking',
      role: e.series === 'jpil' ? 'indoor' : 'showcase',
      divisions: Object.fromEntries(e.competitions.map((c) => [c.division, c.age])),
      separateDivisions: true,
    }),
  ),
];
