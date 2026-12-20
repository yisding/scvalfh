/**
 * USA Field Hockey's National Indoor Tournament Qualifiers (NITQ) on TourneyMachine (DESIGN §53, DATA-SOURCES §1.16g):
 * indoor U-16 and U-19 tournaments held at sites around the country each December and January, captured by
 * `pnpm fetch-past-results --set ranking` into data/field-hockey/ranking-results/<id>.json as inputs to the national
 * club rating only. No page of the site prints them.
 *
 * To add a qualifier once it has finished: find its TourneyMachine id (TourneyMachine's search,
 * https://api.tourneymachine.com/v2/Tournaments/Search?query=NITQ, lists the season's qualifiers while they are current),
 * add a line below with the dates USA Field Hockey's season page states, then run
 * `pnpm fetch-past-results --set ranking --edition nitq-<site>-<year>` and `pnpm build-club-rating`. The rating reads
 * every edition here (scripts/lib/club-rating/events.ts), so nothing else needs editing; a team name the club identity
 * file does not know fails the rating's tests until it is tied to a club or listed (data/field-hockey/club-rating/club-identity.json).
 *
 * The 2025-26 qualifiers were not on TourneyMachine: USA Field Hockey posted each site's results as PDF sheets, listed
 * in NITQ_SHEET_SITES below and captured by `pnpm fetch-nitq-sheets` (scripts/lib/nitq-sheets.ts).
 *
 * USA Field Hockey's season pages give each site's dates and age groups; TourneyMachine gives the venue in its title.
 * USA Field Hockey publishes no final places for a qualifier, only the teams that qualify for the NIT, so no edition
 * here has placements beyond TourneyMachine's own champion line.
 */

import type { PastSource } from '../../lib/past-results/schema';
import type { NitqSheet, NitqSheetSite } from './nitq-sheets';
import type { TmEditionConfig } from './past-results-tm';

interface NitqSeason {
  /** USA Field Hockey's page for the season's qualifiers. */
  page: string;
  /** The page's sentence on what the qualifiers are, verbatim. */
  about: string;
}

interface NitqSite {
  /** The town, as an id word: `nitq-<site>-<year>`. */
  site: string;
  season: NitqSeason;
  tournamentId: string;
  start: string;
  end: string;
  venue: string;
  place: string;
  /** The site's row of the season page's host table, verbatim. */
  row: string;
  /** The age groups played, when not both (one site of 2026-27 plays U-16 alone). */
  ages?: ReadonlyArray<'u16' | 'u19'>;
}

const DIVISION = { u16: 'U-16 Girls', u19: 'U-19 Girls' } as const;

const S2026_27: NitqSeason = {
  page: 'https://www.usafieldhockey.com/events/2026/december/12/2026-27-nitq',
  about:
    'The NITQs are regionally held tournaments, for teams in the U-16 Girls and U-19 Girls divisions to qualify for the NIT. … Pool placement varies depending on submitted team ratings. Only the top 12 teams advance to the NIT.',
};

/**
 * The finished qualifiers, oldest first. Known and not yet finished on 2026-12-20, to add once they are (TourneyMachine
 * ids): Brighton, Mich., Legacy Center Sports Complex, Dec. 19-20, 2026, h20261210104552317114ec94fb4a946 (also the
 * site's live /nitq page, data/field-hockey/nitq.json); Ithaca, N.Y., Ithaca College, Dec. 19-20, 2026,
 * h20261211142502628f95a89b0a09743. USA Field Hockey's season page lists eleven more sites through Jan. 18, 2027.
 */
const SITES: readonly NitqSite[] = [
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
];

/** One qualifier as a TourneyMachine edition config. */
export function nitqEdition(s: NitqSite): TmEditionConfig {
  const year = s.start.slice(0, 4);
  const sources: PastSource[] = [
    {
      url: s.season.page,
      what: 'USA Field Hockey’s page for the season’s National Indoor Tournament Qualifiers (each site’s dates and age groups)',
      quote: `${s.season.about} … ${s.row}`,
    },
  ];
  return {
    id: `nitq-${s.site}-${year}`,
    series: `nitq-${s.site}`,
    tournamentId: s.tournamentId,
    name: `${year} National Indoor Tournament Qualifier, ${s.place}`,
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: s.start,
    end: s.end,
    venue: s.venue,
    place: s.place,
    next: { calendarId: null, href: null },
    sources,
    notes: [
      'An indoor qualifier for USA Field Hockey’s National Indoor Tournament: the top 12 teams of each age group across all the season’s qualifier sites advance.',
    ],
    clubs: {},
    clubNote: null,
  };
}

export const NITQ_TM_EDITIONS: readonly TmEditionConfig[] = SITES.map(nitqEdition);

/** A qualifier's TourneyMachine division names → age group, for the rating (scripts/lib/club-rating/events.ts). */
export function nitqDivisions(id: string): Record<string, 'u16' | 'u19'> {
  const sheets = NITQ_SHEET_SITES.find((s) => s.id === id);
  if (sheets) return Object.fromEntries(sheets.sheets.map((sh) => [sh.division, sh.division === DIVISION.u16 ? 'u16' : 'u19']));
  const site = SITES.find((s) => nitqEdition(s).id === id);
  if (!site) throw new Error(`nitq: no qualifier ${id}`);
  return Object.fromEntries((site.ages ?? (['u16', 'u19'] as const)).map((age) => [DIVISION[age], age]));
}

const HOSTS_2025_26 = 'https://www.usafieldhockey.com/events/2025/december/13/2025-26-nitq/hosts';
const SHEETS_2025_26 = 'https://res.cloudinary.com/usopc-prod/image/upload';

interface SheetSite {
  site: string;
  start: string;
  end: string;
  venue: string;
  place: string;
  /** The site's heading, dates and age groups on USA Field Hockey's host page, verbatim. */
  host: string;
  sheets: readonly NitqSheet[];
}

function sheetSite(s: SheetSite): NitqSheetSite {
  const year = s.start.slice(0, 4);
  return {
    id: `nitq-${s.site}-${year}`,
    series: `nitq-${s.site}`,
    name: `${year} National Indoor Tournament Qualifier, ${s.place}`,
    start: s.start,
    end: s.end,
    venue: s.venue,
    place: s.place,
    sources: [
      { url: HOSTS_2025_26, what: 'USA Field Hockey’s page of the 2025-26 qualifier sites (each site’s dates and age groups)', quote: s.host },
    ],
    notes: [
      'An indoor qualifier for USA Field Hockey’s National Indoor Tournament, read from USA Field Hockey’s results sheets: the sheets print each game’s score, not its stage, and a crossover game sometimes a shorter name for a team, which is the team its pool games name.',
    ],
    sheets: s.sheets,
  };
}

/** The 2025-26 qualifiers, from USA Field Hockey's result sheets; oldest first. */
export const NITQ_SHEET_SITES: readonly NitqSheetSite[] = [
  sheetSite({
    site: 'meadowbrook',
    start: '2026-01-03',
    end: '2026-01-04',
    venue: 'Meadowbrook Athletic Center',
    place: 'Ellicott City, Md.',
    host: 'Meadowbrook Athletic Center (MD) January 3-4, 2026 U-16 & U-19',
    sheets: [
      {
        url: `${SHEETS_2025_26}/v1768227753/NGB%20Field%20Hockey/Events/2026%20NIT/Qualifiers/2026_Meadowbrook_Saturday_U16_NITQ.pdf`,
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
        url: `${SHEETS_2025_26}/v1768227603/NGB%20Field%20Hockey/Events/2026%20NIT/Qualifiers/2026_Meadowbrook_Sunday_U19_NITQ.pdf`,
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
