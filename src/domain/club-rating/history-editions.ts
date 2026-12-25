/**
 * USA Field Hockey's 2024-25 events on TourneyMachine (DESIGN §53.8, DATA-SOURCES §1.16h): the season before the
 * rating's first published one, captured by `pnpm fetch-past-results --set ranking` into
 * data/field-hockey/ranking-results/<id>.json so that 2025-26 is rated with a prior, as 2026-27 is. Kept as inputs to
 * the national club rating; since DESIGN §58 the site prints them as tournament editions, with no club ties.
 *
 * Each tournament id is the one USA Field Hockey's event page links: the 2024 National Hockey Festival
 * (…/events/2024/november/29/festival), the 2025 Sunshine Showcase (…/events/2025/january/24/sunshine-showcase), the
 * 2025 National Club Championships (…/events/2025/June/24/ncc), the 2025 National Indoor Tournament
 * (…/events/2025/February/14/nit) and the 2025 Regional Club Championships
 * (…/events/2025/april/26/rcc/results/r<region>). The dates are TourneyMachine's, which the capture checks against its
 * pages. Only TourneyMachine's page is quoted, but where another says what its scores do not: the rating reads the games
 * alone, so no placement or qualifier from another page is kept.
 *
 * Not captured, for want of a source: the 2025 Region 7 U-16 and Region 8N U-14 championships (USA Field Hockey links no
 * results). The 2024 Shooting Star Thanksgiving Showcase and the 2025 Winter Escape are in club-event-editions.ts. Region 5's U-19 championship was posted as a PDF sheet only:
 * HISTORY_SHEET_EDITIONS, captured by `pnpm fetch-nitq-sheets` (DESIGN §71).
 */

import type { DivisionKind, RatedEvent, RatingAge } from './rated-event';
import type { NitqSheetSite, TmEditionConfig } from './capture-config';

interface HistoryEvent {
  id: string;
  /** How the rating reads it (src/domain/club-rating/rated-events.ts). */
  role: RatedEvent['role'];
  /** TourneyMachine's division name → age group, for the rating: every other division is kept but not rated. */
  divisions: Readonly<Record<string, RatingAge>>;
  /** As RatedEvent's: the divisions that are 7v7 or co-ed (§70). */
  kinds?: Readonly<Record<string, DivisionKind>>;
  /** As RatedEvent's: a name in two divisions of one age group is two teams. */
  separateDivisions?: true;
  series: string;
  tournamentId: string;
  name: string;
  start: string;
  end: string;
  place: string;
  /**
   * TourneyMachine divisions not captured: a showcase that is no competition, and adult and boys' divisions the rating
   * never reads.
   */
  skipDivisions?: readonly string[];
  /** As TmEditionConfig's: games printed 0-0 and never played, with the pages that say so and a note for each division. */
  unplayed?: TmEditionConfig['unplayed'];
  sources?: TmEditionConfig['sources'];
  divisionNotes?: TmEditionConfig['divisionNotes'];
}

function edition(e: HistoryEvent): TmEditionConfig {
  return {
    id: e.id,
    series: e.series,
    tournamentId: e.tournamentId,
    name: e.name,
    start: e.start,
    end: e.end,
    place: e.place,
    ...(e.skipDivisions ? { skipDivisions: e.skipDivisions } : {}),
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    venue: null,
    next: { calendarId: null, href: null },
    sources: e.sources ?? [],
    ...(e.unplayed ? { unplayed: e.unplayed } : {}),
    ...(e.divisionNotes ? { divisionNotes: e.divisionNotes } : {}),
    notes: [],
    clubs: {},
    clubNote: null,
  };
}

/** A 2025 Regional Club Championship tournament: `rcc-region-<region>[-<ages>]-2025`. */
function rcc(
  region: string,
  ages: string,
  divisions: Readonly<Record<string, RatingAge>>,
  tournamentId: string,
  start: string,
  end: string,
  place: string,
): HistoryEvent {
  const r = region.toLowerCase();
  return {
    id: `rcc-region-${r}${ages ? `-${ages}` : ''}-2025`,
    role: 'championship',
    divisions,
    series: `rcc-region-${r}`,
    tournamentId,
    name: `2025 Regional Club Championship, Region ${region}${
      ages
        ? ` (${ages
            .toUpperCase()
            .replace(/-/g, ', ')
            .replace(/U(\d+)/g, 'U-$1')})`
        : ''
    }`,
    start,
    end,
    place,
  };
}

/** A championship's three girls' divisions, as TourneyMachine names them at most sites. */
const PLAIN = { 'U14 Girls': 'u14', 'U16 Girls': 'u16', 'U19 Girls': 'u19' } as const;
const HYPHEN = { 'U-14 Girls': 'u14', 'U-16 Girls': 'u16', 'U-19 Girls': 'u19' } as const;

const EVENTS: readonly HistoryEvent[] = [
  {
    id: 'national-hockey-festival-2024',
    role: 'showcase',
    divisions: { 'U14 (11v11)': 'u14', U16: 'u16', U19: 'u19', 'U14 Girls (7v7)': 'u14', 'U14 Co-ed (7v7)': 'u14' },
    kinds: { 'U14 Girls (7v7)': 'small', 'U14 Co-ed (7v7)': 'small' },
    series: 'national-hockey-festival',
    tournamentId: 'h20241017200032839f8cc8601e7ae40',
    name: '2024 National Hockey Festival',
    start: '2024-11-29',
    end: '2024-12-01',
    place: 'Naples, Fla.',
    skipDivisions: ['Gk/Shooter Showcase'],
  },
  {
    id: 'sunshine-showcase-2025',
    role: 'showcase',
    divisions: { 'U-14 Girls 11v11': 'u14', 'U-16 Girls': 'u16', 'U-19 Girls': 'u19', 'U-14 Girls 7v7': 'u14', 'U-14 Co-Ed': 'u14' },
    kinds: { 'U-14 Girls 7v7': 'small', 'U-14 Co-Ed': 'small' },
    series: 'sunshine-showcase',
    tournamentId: 'h202412291755380621113c34da91e4a',
    name: '2025 Sunshine Showcase',
    start: '2025-01-24',
    end: '2025-01-26',
    place: 'Orlando, Fla.',
  },
  {
    id: 'nit-u14-2025',
    role: 'indoor',
    divisions: { 'Wave 1': 'u14', 'Wave 2': 'u14' },
    // "Krossfire U14" and "U14 Hammers Gold" are each in both waves, in two pools with five games in each
    // (DESIGN §69.1).
    separateDivisions: true,
    series: 'nit-u14',
    tournamentId: 'h202501311241283346b0278776eab4e',
    name: '2025 U-14 National Indoor Tournament',
    start: '2025-02-14',
    end: '2025-02-17',
    place: 'Manheim, Pa.',
  },
  {
    id: 'nit-richmond-2025',
    role: 'indoor',
    divisions: { 'U-19 Girls': 'u19', 'U-19 Girls Tiers': 'u19' },
    series: 'nit-richmond',
    tournamentId: 'h20250206215504642b59e6cb2a3a04a',
    name: '2025 U-19 National Indoor Tournament',
    start: '2025-02-21',
    end: '2025-02-23',
    place: 'Richmond, Va.',
    // U-17 Boys prints a pool with no teams, which the archive's schema refuses.
    skipDivisions: ['Men', 'U-17 Boys', 'Women'],
  },
  {
    id: 'nit-u16-2025',
    role: 'indoor',
    divisions: { 'U-16 Girls': 'u16', 'U-16 Girls Tiers': 'u16' },
    series: 'nit-u16',
    tournamentId: 'h20250217183141637173c5763917b4a',
    name: '2025 U-16 National Indoor Tournament',
    start: '2025-02-28',
    end: '2025-03-02',
    place: 'Manheim, Pa.',
  },
  rcc('8N', 'u19', { 'U19 RCC': 'u19' }, 'h202504151540279713c5cf2db09e34e', '2025-04-26', '2025-04-27', 'Virginia Beach, Va.'),
  rcc('8S', 'u19', { 'U19 Girls': 'u19' }, 'h2025041620464926791601c02c0224c', '2025-04-26', '2025-04-27', 'Charlotte, N.C.'),
  rcc('6', 'u14', { 'U14 Girls': 'u14' }, 'h20250416210356780132bcfc0a85445', '2025-05-03', '2025-05-04', 'West Long Branch, N.J.'),
  rcc('8N', 'u16', { 'U16 Girls': 'u16' }, 'h20250418164056885dfb6cb54c1dc44', '2025-05-03', '2025-05-04', 'Virginia Beach, Va.'),
  rcc('11', '', { U16: 'u16', U19: 'u19' }, 'h20250501154904299ccd75ed73c644a', '2025-05-03', '2025-05-04', 'Chula Vista, Calif.'),
  rcc('9', '', PLAIN, 'h20250423190939320253be5e8bf4e40', '2025-05-09', '2025-05-11', 'Ann Arbor, Mich.'),
  rcc('6', 'u19', { 'U19 Girls': 'u19' }, 'h202505061502035256a77cb08652c40', '2025-05-10', '2025-05-11', 'West Long Branch, N.J.'),
  rcc('10', '', HYPHEN, 'h202504251432104402e951715cba242', '2025-05-10', '2025-05-11', 'Maryland Heights, Mo.'),
  rcc('5', 'u16', { 'U-16 Girls': 'u16' }, 'h20250430185830975e0368d9ccf2240', '2025-05-17', '2025-05-18', 'University Park, Pa.'),
  rcc('5', 'u14', { 'U-14 Girls': 'u14' }, 'h20250513173111838ee1114abe2a64e', '2025-05-24', '2025-05-25', 'Easton, Pa.'),
  rcc('7', 'u14-u19', { 'U-14 Girls': 'u14', 'U-19 Girls': 'u19' }, 'h202505121304106943696a2b3ddf748', '2025-05-24', '2025-05-25', 'Elkridge, Md.'),
  rcc('8S', 'u14-u16', { 'U14 Girls': 'u14', 'U16 Girls': 'u16' }, 'h202505091629025436c482f4f7e7a46', '2025-05-24', '2025-05-25', 'Charlotte, N.C.'),
  rcc('3', 'u14', { 'U-14 Girls': 'u14' }, 'h20250519124805069a8428c46fb2942', '2025-05-31', '2025-06-01', 'Epping, N.H.'),
  rcc('3', 'u16', { 'U-16 Girls': 'u16' }, 'h20250520182043740f8e1be9fce9941', '2025-05-31', '2025-06-01', 'Smithfield, R.I.'),
  rcc('4', '', PLAIN, 'h20250530143051141331ebc15384147', '2025-06-07', '2025-06-08', 'Greenwich, Conn.'),
  rcc('3', 'u19', { 'U-19 Girls': 'u19' }, 'h2025053016443786390ece720ff444c', '2025-06-14', '2025-06-15', 'Wellesley, Mass.'),
  rcc('6', 'u16', { 'U16 Girls': 'u16' }, 'h202505271946265607c01ea9ee0044d', '2025-06-14', '2025-06-15', 'West Long Branch, N.J.'),
  {
    id: 'ncc-2025',
    role: 'championship',
    divisions: PLAIN,
    series: 'ncc',
    tournamentId: 'h20250602174908718e824fa91b96545',
    name: '2025 National Club Championships',
    start: '2025-06-24',
    end: '2025-07-02',
    place: 'Virginia Beach, Va.',
    unplayed: { 'U19 Girls': ['B37', 'B38', 'B41', 'B44'] },
    sources: [
      {
        url: 'https://www.usafieldhockey.com/news/2025/july/03/2025-ncc-concludes-wc-eagles-garner-clean-sweep-with-u-19-gold',
        what: 'USA Field Hockey’s report of the U-19 championship (the placing games the weather stopped, and the places they left shared)',
        quote:
          'Due to the weather delays, several placement games were not able to be played, leading to several co-finishes. … T-9. AGH T-9. Freedom HKY T-11. IFHCK T-11. Spirit of USA T-13. Pinnacle T-13. Washington Wolves T-15. HTC CA T-15. FHL',
      },
    ],
    divisionNotes: { 'U19 Girls': 'Weather stopped the last four placing games. TourneyMachine prints them 0-0; USA Field Hockey says they were not played, and shares each place.' },
  },
];

export const HISTORY_TM_EDITIONS: readonly TmEditionConfig[] = EVENTS.map(edition);

/** The championship USA Field Hockey posted as a result sheet, not on TourneyMachine (DESIGN §71). */
export const HISTORY_SHEET_EDITIONS: readonly NitqSheetSite[] = [
  {
    id: 'rcc-region-5-u19-2025',
    series: 'rcc-region-5',
    name: '2025 Regional Club Championship, Region 5 (U-19)',
    start: '2025-04-26',
    end: '2025-04-27',
    venue: 'The Training Center',
    place: 'Spring City, Pa.',
    sources: [
      {
        url: 'https://www.usafieldhockey.com/events/2025/april/26/rcc',
        what: 'USA Field Hockey’s page for the 2025 Regional Club Championships (each region’s dates and venues)',
        quote: 'Region 5 … April 26-27 U-19 The Training Center Spring City, Pa.',
      },
    ],
    notes: ['Read from USA Field Hockey’s results sheet, which prints each game’s score, not its stage.'],
    outdoor: { heading: 'Regional Club Championship Game-By-Game Results', event: 'the championship' },
    sheets: [
      {
        url: 'https://res.cloudinary.com/usopc-prod/image/upload/v1745941722/NGB%20Field%20Hockey/Events/2025%20NCC/RCC/Results/2025_R5_U19_RCC_Results.pdf',
        division: 'U-19 Girls',
        date: '2025-04-26',
        dayTwo: '2025-04-27',
        // The second day is in capitals, two names shortened: each team by its name on the first.
        aliases: {
          'ELEC SURGE': 'Electric Surge',
          MAYHEM: 'Mayhem',
          'PA REVOLUTION': 'PA Revolution',
          'PA UNITED': 'PA United',
          POWERHOUSE: 'PowerHouse',
          'WC EAGLES': 'WC Eagles',
          XCALIBUR: 'X-Calibur',
        },
      },
    ],
  },
];

/** The events as the rating reads them (src/domain/club-rating/rated-events.ts). */
export const HISTORY_RATED_EVENTS: readonly RatedEvent[] = [
  ...EVENTS.map(ratedEvent),
  { id: 'rcc-region-5-u19-2025', source: 'ranking', role: 'championship', divisions: { 'U-19 Girls': 'u19' } },
];

function ratedEvent({ id, role, divisions, kinds, separateDivisions }: HistoryEvent): RatedEvent {
  return { id, source: 'ranking', role, divisions, ...(kinds ? { kinds } : {}), ...(separateDivisions ? { separateDivisions } : {}) };
}
