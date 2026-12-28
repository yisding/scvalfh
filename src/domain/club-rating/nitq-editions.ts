/**
 * USA Field Hockey's National Indoor Tournament Qualifiers (NITQ) on TourneyMachine (DESIGN §53, DATA-SOURCES §1.16g):
 * indoor U-16 and U-19 tournaments held at sites around the country each December and January, captured by
 * `pnpm fetch-past-results --set ranking` into data/field-hockey/ranking-results/<id>.json as inputs to the national
 * club rating only. No page of the site prints them.
 *
 * To add a qualifier once it has finished: find its TourneyMachine id (TourneyMachine's search,
 * https://api.tourneymachine.com/v2/Tournaments/Search?query=NITQ, lists the season's qualifiers while they are
 * current), add a line below with the dates USA Field Hockey's season page states, then run
 * `pnpm fetch-past-results --set ranking --edition nitq-<site>-<NIT year>` and `pnpm build-club-rating`. The rating
 * reads every edition here (src/domain/club-rating/rated-events.ts), so nothing else needs editing; a team name the
 * club identity file does not know fails the rating's tests until it is tied to a club or listed
 * (data/field-hockey/national-clubs.json).
 *
 * Some sites were not run on TourneyMachine: USA Field Hockey posted their results as PDF sheets, listed in
 * NITQ_SHEET_SITES below and captured by `pnpm fetch-nitq-sheets` (src/ingest/tournament-captures/nitq-sheets.ts). The
 * TourneyMachine ids of past seasons are the ones USA Field Hockey's season pages link, or TourneyMachine's own search
 * found while current.
 *
 * USA Field Hockey's season pages give each site's dates and age groups; TourneyMachine gives the venue in its title.
 * USA Field Hockey publishes no final places for a qualifier, only the teams that qualify for the NIT, so no edition
 * here has placements beyond TourneyMachine's own champion line.
 */

import type { PastSource } from '../tournaments/past-results-schema';
import type { NitqSheet, NitqSheetSite, TmEditionConfig } from './capture-config';

interface NitqSeason {
  /** USA Field Hockey's page for the season's qualifiers. */
  page: string;
  /** What the page is, for the source line. */
  what: string;
  /** The page's sentence on what the qualifiers are, or its heading, verbatim. */
  about: string;
}

interface NitqSite {
  /** The town, as an id word: `nitq-<site>-<NIT year>`. */
  site: string;
  season: NitqSeason;
  tournamentId: string;
  start: string;
  end: string;
  venue: string;
  place: string;
  /** The site's row of the season page, verbatim. */
  row: string;
  /** The age groups played, when not both (Millersville's 2026 qualifier played U-16 alone). */
  ages?: ReadonlyArray<'u16' | 'u19'>;
}

const DIVISION = { u16: 'U-16 Girls', u19: 'U-19 Girls' } as const;

/**
 * The year of the National Indoor Tournament a qualifier leads to, which names it (USA Field Hockey's "2025 NIT
 * Qualified Teams" are 2024-25's): the qualifiers of December 2025 and January 2026 are 2026's. One site hosts once a
 * season, so `nitq-<site>-<year>` is unique even where a site hosts in both January and December of a calendar year.
 */
export function nitYear(start: string): number {
  const year = Number(start.slice(0, 4));
  return Number(start.slice(5, 7)) >= 8 ? year + 1 : year;
}

const S2024_25: NitqSeason = {
  page: 'https://www.usafieldhockey.com/events/2025/february/14/nit/qualified-teams',
  what: 'USA Field Hockey’s page of the teams that qualified for the 2025 National Indoor Tournament (each site and its day per age group)',
  about: '2025 NIT Qualified Teams',
};

const S2025_26: NitqSeason = {
  page: 'https://www.usafieldhockey.com/events/2025/december/13/2025-26-nitq/hosts',
  what: 'USA Field Hockey’s page of the 2025-26 qualifier sites (each site’s dates and age groups)',
  about: '2025-26 NITQ Host Locations',
};

const S2026_27: NitqSeason = {
  page: 'https://www.usafieldhockey.com/events/2026/december/12/2026-27-nitq',
  what: 'USA Field Hockey’s page for the season’s National Indoor Tournament Qualifiers (each site’s dates and age groups)',
  about:
    'The NITQs are regionally held tournaments, for teams in the U-16 Girls and U-19 Girls divisions to qualify for the NIT. … Pool placement varies depending on submitted team ratings. Only the top 12 teams advance to the NIT.',
};

/** A 2024-25 site's two lines of the qualified-teams page, U-16's and U-19's. */
const row2425 = (name: string, u16: string, u19: string) =>
  `U-16 Girls NIT Qualified Teams: … ${name} | ${u16} | … U-19 Girls NIT Qualified Teams: … ${name} | ${u19} |`;

/**
 * The finished qualifiers on TourneyMachine, oldest first. Brighton's 2026-27 tournament is also the site's live /nitq
 * page (data/field-hockey/nitq.json). USA Field Hockey's 2026-27 page lists ten more sites through Jan. 18, 2027, to
 * add as each finishes. Not found on TourneyMachine or posted as a sheet: The Training Center's 2026 qualifier (Spring
 * City, Pa., Jan. 17-18, 2026).
 */
const SITES: readonly NitqSite[] = [
  // 2024-25: the 2025 NIT's qualifiers. York, State College, Ellicott City and Spring City posted sheets (below).
  {
    site: 'collegeville',
    season: S2024_25,
    tournamentId: 'h20241127183259009e71364416ec047',
    start: '2024-12-14',
    end: '2024-12-15',
    venue: 'Ursinus College',
    place: 'Collegeville, Pa.',
    row: row2425('Ursinus College', 'December 14', 'December 15'),
  },
  {
    site: 'lock-haven',
    season: S2024_25,
    tournamentId: 'h20241202131922999752699fdf90947',
    start: '2024-12-14',
    end: '2024-12-15',
    venue: 'Lock Haven University',
    place: 'Lock Haven, Pa.',
    row: row2425('Lock Haven', 'December 14', 'December 15'),
  },
  {
    site: 'ithaca',
    season: S2024_25,
    tournamentId: 'h20241209180937071748fbe3e321f46',
    start: '2024-12-21',
    end: '2024-12-22',
    venue: 'Ithaca College',
    place: 'Ithaca, N.Y.',
    row: row2425('Ithaca College', 'December 21', 'December 22'),
  },
  {
    site: 'brighton',
    season: S2024_25,
    tournamentId: 'h20241210155821259928738971b3b48',
    start: '2024-12-21',
    end: '2024-12-22',
    venue: 'Legacy Center Sports Complex',
    place: 'Brighton, Mich.',
    row: row2425('Legacy Center Sports Complex', 'December 21', 'December 22'),
  },
  {
    site: 'downingtown',
    season: S2024_25,
    tournamentId: 'h20241217155830380703ec305ca5142',
    start: '2024-12-29',
    end: '2024-12-29',
    venue: 'United Sports Training Center',
    place: 'Downingtown, Pa.',
    row: row2425('United Sports Training Center', 'December 29', 'December 29'),
  },
  {
    site: 'hampton',
    season: S2024_25,
    tournamentId: 'h202412201733100053fade101286d47',
    start: '2025-01-04',
    end: '2025-01-05',
    venue: 'The Rim Sports Complex',
    place: 'Hampton, N.H.',
    row: row2425('The Rim Sports Complex', 'January 4', 'January 5'),
  },
  {
    site: 'virginia-beach',
    season: S2024_25,
    tournamentId: 'h20241227214012833926be7fe86aa42',
    start: '2025-01-04',
    end: '2025-01-05',
    venue: 'Virginia Beach Field House',
    place: 'Virginia Beach, Va.',
    row: row2425('Virginia Beach Field House', 'January 4', 'January 5'),
  },
  {
    site: 'charlotte',
    season: S2024_25,
    tournamentId: 'h20241230205047324b7172af25d9e4d',
    start: '2025-01-04',
    end: '2025-01-05',
    venue: 'Sports Connection North Lake',
    place: 'Charlotte, N.C.',
    row: row2425('Sports Connection North Lake', 'January 4', 'January 5'),
  },
  {
    site: 'fitchburg',
    season: S2024_25,
    tournamentId: 'h202501022053041708fe4b3a13c2149',
    start: '2025-01-11',
    end: '2025-01-12',
    venue: 'Game On Fitchburg',
    place: 'Fitchburg, Mass.',
    row: row2425('Game On Fitchburg', 'January 11', 'January 12'),
  },
  {
    site: 'louisville',
    season: S2024_25,
    tournamentId: 'h20250108213641990716a5840fc1248',
    start: '2025-01-18',
    end: '2025-01-19',
    venue: 'Kentucky Expo Center',
    place: 'Louisville, Ky.',
    row: row2425('Kentucky Expo Center', 'January 18', 'January 19'),
  },
  // 2025-26: the 2026 NIT's qualifiers. Meadowbrook posted sheets (below).
  {
    site: 'collegeville',
    season: S2025_26,
    tournamentId: 'h20251127204655453b743fd674ad145',
    start: '2025-12-13',
    end: '2025-12-14',
    venue: 'Ursinus College',
    place: 'Collegeville, Pa.',
    row: 'Ursinus College (PA) December 13-14, 2025 U-16 & U-19',
  },
  {
    site: 'ithaca',
    season: S2025_26,
    tournamentId: 'h202512051630403509ee10c8e80664a',
    start: '2025-12-20',
    end: '2025-12-21',
    venue: 'Ithaca College',
    place: 'Ithaca, N.Y.',
    row: 'Ithaca College (NY) December 20-21, 2025 U-16 & U-19',
  },
  {
    site: 'brighton',
    season: S2025_26,
    tournamentId: 'h20251205172716183e6c218a2fe6245',
    start: '2025-12-20',
    end: '2025-12-21',
    venue: 'Legacy Center Sports Complex',
    place: 'Brighton, Mich.',
    row: 'Legacy Center Sports Complex (MI) December 20-21, 2025 U-16 & U-19',
  },
  {
    site: 'downingtown',
    season: S2025_26,
    tournamentId: 'h20251210172303469ef554a79a31c4d',
    start: '2025-12-27',
    end: '2025-12-27',
    venue: 'United Sports',
    place: 'Downingtown, Pa.',
    row: 'United Sports (PA) December 27, 2025 U-16 & U-19',
  },
  {
    site: 'fitchburg',
    season: S2025_26,
    tournamentId: 'h20251222135106379ec73904888524e',
    start: '2026-01-03',
    end: '2026-01-04',
    venue: 'Game On Fitchburg',
    place: 'Fitchburg, Mass.',
    row: 'Game On Fitchburg (MA) January 3-4, 2026 U-16 & U-19',
  },
  {
    site: 'york',
    season: S2025_26,
    tournamentId: 'h202512222035425041ce239ccead741',
    start: '2026-01-03',
    end: '2026-01-04',
    venue: 'York College of Pennsylvania',
    place: 'York, Pa.',
    row: 'York College of PA (PA) January 3-4, 2026 U-16 & U-19',
  },
  {
    site: 'charlotte',
    season: S2025_26,
    tournamentId: 'h2025122220420996223865bd27b4b4b',
    start: '2026-01-03',
    end: '2026-01-04',
    venue: 'Sports Connection North Lake',
    place: 'Charlotte, N.C.',
    row: 'Sports Connection North Lake (NC) January 3-4, 2026 U-16 & U-19',
  },
  {
    site: 'virginia-beach',
    season: S2025_26,
    tournamentId: 'h202512261912499193c79e481c3d14a',
    start: '2026-01-10',
    end: '2026-01-11',
    venue: 'Virginia Beach Field House',
    place: 'Virginia Beach, Va.',
    row: 'Virginia Beach Field House (VA) January 10-11, 2026 U-16 & U-19',
  },
  {
    site: 'hampton',
    season: S2025_26,
    tournamentId: 'h20251226191505253c1de68d7091544',
    start: '2026-01-10',
    end: '2026-01-11',
    venue: 'The Rim Sports Complex',
    place: 'Hampton, N.H.',
    row: 'The Rim Sports Complex (NH) January 10-11, 2026 U-16 & U-19',
  },
  {
    site: 'millersville',
    season: S2025_26,
    tournamentId: 'h202512261916469993c2f35937c1040',
    start: '2026-01-10',
    end: '2026-01-10',
    venue: 'Millersville University',
    place: 'Millersville, Pa.',
    row: 'Millersville University (PA) January 10, 2026 U-16',
    ages: ['u16'],
  },
  {
    site: 'monroeville',
    season: S2025_26,
    tournamentId: 'h20251230212936317c4e6f7bd3a064b',
    start: '2026-01-10',
    end: '2026-01-11',
    venue: 'All American+ Field House',
    place: 'Monroeville, Pa.',
    row: 'All American+ Field House (PA) January 10-11, 2026 U-16 & U-19',
  },
  {
    site: 'lock-haven',
    season: S2025_26,
    tournamentId: 'h202601062031594542c04640df55449',
    start: '2026-01-17',
    end: '2026-01-18',
    venue: 'Lock Haven University',
    place: 'Lock Haven, Pa.',
    row: 'Lock Haven University (PA) January 17-18, 2026 U-16 & U-19',
  },
  {
    site: 'louisville',
    season: S2025_26,
    tournamentId: 'h20260106223355459e2154bb670c747',
    start: '2026-01-17',
    end: '2026-01-18',
    venue: 'Kentucky Expo Center',
    place: 'Louisville, Ky.',
    row: 'Kentucky Expo Center (KY) January 17-18, 2026 U-16 & U-19',
  },
  // 2026-27: the 2027 NIT's qualifiers.
  {
    site: 'collegeville',
    season: S2026_27,
    tournamentId: 'h2026120222322767611717e9ef87146',
    start: '2026-12-12',
    end: '2026-12-13',
    venue: 'Ursinus College',
    place: 'Collegeville, Pa.',
    row: 'Dec. 12-13, 2026 Collegeville, PA U-16 & U-19',
  },
  {
    site: 'brighton',
    season: S2026_27,
    tournamentId: 'h20261210104552317114ec94fb4a946',
    start: '2026-12-19',
    end: '2026-12-20',
    venue: 'Legacy Center Sports Complex',
    place: 'Brighton, Mich.',
    row: 'Dec. 19-20, 2026 Brighton, MI U-16 & U-19',
  },
  {
    site: 'ithaca',
    season: S2026_27,
    tournamentId: 'h20261211142502628f95a89b0a09743',
    start: '2026-12-19',
    end: '2026-12-20',
    venue: 'Ithaca College',
    place: 'Ithaca, N.Y.',
    row: 'Dec. 19-20, 2026 Ithaca, NY U-16 & U-19',
  },
  {
    site: 'downingtown',
    season: S2026_27,
    tournamentId: 'h202612191954499434c2b27ecd9c841',
    start: '2026-12-27',
    end: '2026-12-27',
    venue: 'United Sports',
    place: 'Downingtown, Pa.',
    row: 'Dec. 27, 2026 Downingtown, PA U-16 & U-19',
  },
];

const nitqName = (start: string, place: string) => `${nitYear(start)} National Indoor Tournament Qualifier, ${place}`;

/** One qualifier as a TourneyMachine edition config. */
export function nitqEdition(s: NitqSite): TmEditionConfig {
  const sources: PastSource[] = [{ url: s.season.page, what: s.season.what, quote: `${s.season.about} … ${s.row}` }];
  return {
    id: `nitq-${s.site}-${nitYear(s.start)}`,
    series: `nitq-${s.site}`,
    tournamentId: s.tournamentId,
    name: nitqName(s.start, s.place),
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: s.start,
    end: s.end,
    venue: s.venue,
    place: s.place,
    next: { calendarId: null, href: null },
    sources,
    notes: ['An indoor qualifier for USA Field Hockey’s National Indoor Tournament: each site’s top 12 teams in each age group advance.'],
    clubs: {},
    clubNote: null,
  };
}

export const NITQ_TM_EDITIONS: readonly TmEditionConfig[] = SITES.map(nitqEdition);

/** A qualifier's TourneyMachine division names → age group, for the rating (src/domain/club-rating/rated-events.ts). */
export function nitqDivisions(id: string): Record<string, 'u16' | 'u19'> {
  const sheets = NITQ_SHEET_SITES.find((s) => s.id === id);
  if (sheets) return Object.fromEntries(sheets.sheets.map((sh) => [sh.division, sh.division === DIVISION.u16 ? 'u16' : 'u19']));
  const site = SITES.find((s) => nitqEdition(s).id === id);
  if (!site) throw new Error(`nitq: no qualifier ${id}`);
  return Object.fromEntries((site.ages ?? (['u16', 'u19'] as const)).map((age) => [DIVISION[age], age]));
}

const SHEETS = 'https://res.cloudinary.com/usopc-prod/image/upload';
const SHEETS_2024_25 = 'NGB%20Field%20Hockey/Events/2024%20NIT/2024%20NITQ';
const SHEETS_2025_26 = 'NGB%20Field%20Hockey/Events/2026%20NIT/Qualifiers';

interface SheetSite {
  site: string;
  season: NitqSeason;
  start: string;
  end: string;
  venue: string;
  place: string;
  /** The site's heading, dates and age groups on USA Field Hockey's season page, verbatim. */
  host: string;
  sheets: readonly NitqSheet[];
}

function sheetSite(s: SheetSite): NitqSheetSite {
  return {
    id: `nitq-${s.site}-${nitYear(s.start)}`,
    series: `nitq-${s.site}`,
    name: nitqName(s.start, s.place),
    start: s.start,
    end: s.end,
    venue: s.venue,
    place: s.place,
    sources: [{ url: s.season.page, what: s.season.what, quote: `${s.season.about} … ${s.host}` }],
    notes: [
      'An indoor qualifier for USA Field Hockey’s National Indoor Tournament, read from USA Field Hockey’s results sheets: the sheets print each game’s score, not its stage, and a crossover game sometimes a shorter name for a team, which is the team its pool games name. A crossover the sheet names only by pool places (“A4 v F4”), and a game against an empty pool slot (printed “0”, scored 3-0), is not kept.',
    ],
    sheets: s.sheets,
  };
}

/** The qualifiers USA Field Hockey posted as result sheets; oldest first. */
export const NITQ_SHEET_SITES: readonly NitqSheetSite[] = [
  sheetSite({
    site: 'york',
    season: S2024_25,
    start: '2024-12-21',
    end: '2024-12-22',
    venue: 'York College of Pennsylvania',
    place: 'York, Pa.',
    host: row2425('York College', 'December 21', 'December 22'),
    sheets: [
      {
        url: `${SHEETS}/v1734976182/${SHEETS_2024_25}/2024-25_York_Saturday_U16_NIQ_Schedule_-_York_Edit_-_Game_Results.pdf`,
        division: 'U-16 Girls',
        date: '2024-12-21',
        aliases: {
          BAYS: 'BAYS U16',
          'PA REVS': 'PA Revolution',
          'PA REVS NICKEL': 'PA Revolution Nickel',
          'PA REVS TITANIUM': 'PA Revolution Titanium',
          'WARHAWKS POPPY': 'Warhawks U16 Poppy',
          'WC EAGLES D': 'U16 WC Eagles D',
          'WC EAGLES E': 'U16 WC Eagles E',
          'WC EAGLES M': 'U16 WC Eagles M',
        },
      },
      {
        url: `${SHEETS}/v1734976177/${SHEETS_2024_25}/2024-25_York_Sunday_U19_NIQ_Schedule_2_.xlsx_-_Game_Results.pdf`,
        division: 'U-19 Girls',
        date: '2024-12-22',
        aliases: {
          BAYS: 'BAYS U19',
          'MID-JERSEY KNIGHTS WHITE': 'Mid Jersey Knights White',
          'PA REVS COBALT': 'PA Revolution Cobalt',
          'PA REVS STEEL': 'PA Revolution Steel',
          'STATELINE FH': 'Stateline Field Hockey',
          'WARHAWKS CRIMSON': 'Warhawks U19 Crimson',
        },
      },
    ],
  }),
  sheetSite({
    site: 'state-college',
    season: S2024_25,
    start: '2025-01-04',
    end: '2025-01-05',
    venue: 'Nittany Valley Sports Centre',
    place: 'State College, Pa.',
    host: row2425('Nittany Valley Sports Centre', 'January 4', 'January 5'),
    sheets: [
      {
        url: `${SHEETS}/v1736182902/${SHEETS_2024_25}/2025_Nittany_Valley_Saturday_U16_NIQ_Results.pdf`,
        division: 'U-16 Girls',
        date: '2025-01-04',
        aliases: {
          'Excalibur 1': 'Xcalibur 1',
          'Next Level - PA Blue': 'Next Level-PA Blue',
          'Next Level - PA Maize': 'Next Level-PA Maize',
        },
      },
      {
        url: `${SHEETS}/v1736262721/${SHEETS_2024_25}/2025_Nittany_Valley_Sunday_U19_NIQ_Results.pdf`,
        division: 'U-19 Girls',
        date: '2025-01-05',
      },
    ],
  }),
  sheetSite({
    site: 'meadowbrook',
    season: S2024_25,
    start: '2025-01-04',
    end: '2025-01-05',
    venue: 'Meadowbrook Athletic Center',
    place: 'Ellicott City, Md.',
    host: row2425('Meadowbrook Athletic Center', 'January 4', 'January 5'),
    sheets: [
      { url: `${SHEETS}/v1736204760/${SHEETS_2024_25}/2025_Meadowbrook_U16_NIQ_Results.pdf`, division: 'U-16 Girls', date: '2025-01-04' },
      { url: `${SHEETS}/v1736204565/${SHEETS_2024_25}/U19_2025_Meadowbrook_NITQ_results.pdf`, division: 'U-19 Girls', date: '2025-01-05' },
    ],
  }),
  sheetSite({
    site: 'spring-city',
    season: S2024_25,
    start: '2025-01-11',
    end: '2025-01-12',
    venue: 'The Training Center',
    place: 'Spring City, Pa.',
    host: row2425('The Training Center', 'January 11', 'January 12'),
    sheets: [
      {
        url: `${SHEETS}/v1736798292/${SHEETS_2024_25}/2025_Training_Center_Saturday_U16_NIQ_Results.pdf`,
        division: 'U-16 Girls',
        date: '2025-01-11',
      },
      { url: `${SHEETS}/v1736798291/${SHEETS_2024_25}/2025_Training_Center_Sunday_U19_Results.pdf`, division: 'U-19 Girls', date: '2025-01-12' },
    ],
  }),
  sheetSite({
    site: 'meadowbrook',
    season: S2025_26,
    start: '2026-01-03',
    end: '2026-01-04',
    venue: 'Meadowbrook Athletic Center',
    place: 'Ellicott City, Md.',
    host: 'Meadowbrook Athletic Center (MD) January 3-4, 2026 U-16 & U-19',
    sheets: [
      {
        url: `${SHEETS}/v1768227753/${SHEETS_2025_26}/2026_Meadowbrook_Saturday_U16_NITQ.pdf`,
        division: 'U-16 Girls',
        date: '2026-01-03',
        aliases: {
          'NL Blue': 'Next Level u16 Blue',
          'NL U16 Gray': 'Next Level u16 Grey',
          'S. MD Eliminators': 'Southern Maryland Eliminators',
          'Vipers Pink': 'Viper Pink',
          'Vipers Steel': 'Viper Steel',
        },
      },
      {
        url: `${SHEETS}/v1768227603/${SHEETS_2025_26}/2026_Meadowbrook_Sunday_U19_NITQ.pdf`,
        division: 'U-19 Girls',
        date: '2026-01-04',
        aliases: {
          'Metro Black': 'Metro HC Black',
          'Next Level Blue': 'Next Level u19 Blue',
          'Next Level Grey': 'Next Level u19 Grey',
          'S. MD Eliminators': 'Southern Maryland Eliminators',
        },
      },
    ],
  }),
];
