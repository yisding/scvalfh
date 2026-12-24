/**
 * USA Field Hockey's 2026 Regional Club Championships outside Region 11 (DESIGN §50, DATA-SOURCES §1.16e): the 21
 * TourneyMachine tournaments of Regions 3 to 10, captured by `pnpm fetch-past-results --set ranking` into
 * data/field-hockey/ranking-results/<id>.json. They are kept as inputs to a national club rating, and since DESIGN §58
 * the site prints them as tournament editions with no club ties (no California team plays in them; Region 11's
 * edition, which ties its teams to clubs, stays in src/ingest/tournament-captures/past-results-editions.ts).
 *
 * One edition per TourneyMachine tournament: most regions played each age group on its own weekend, often at its own
 * venue, and an edition has one set of dates and one place. Each division's facts beyond TourneyMachine's pages are
 * quoted from USA Field Hockey's pages, read 2026-12-19:
 *   - the region's results page (`…/rcc/r<region>`): each division's "Qualified" teams and "Final Standings";
 *   - the RCC event page (`…/rcc`): each division's dates, venue and city, and how NCC places are shared out.
 * `placements` are the Final Standings in TourneyMachine's spelling of each team, matched by hand ("Northeast Elite"
 * and "NEE" are one team: TourneyMachine prints "NEE"). Where USA Field Hockey prints two teams level ("1. New
 * Heights 1. Jersey Intensity"), the shared places stay open (null) and the division note says why.
 *
 * No team is tied to a club of data/field-hockey/clubs.json: none of these clubs is on the site.
 */

import type { PastSource } from '../../domain/tournaments/past-results-schema';
import type { TmEditionConfig } from '../../domain/club-rating/capture-config';

const USAFH_RCC_2026 = 'https://www.usafieldhockey.com/events/2026/april/04/rcc';

const SLOTS_QUOTE =
  'NCC advancements are based off of qualified finish placements. Slots are assigned based off of region weight, which is different per age division, factoring in team counts, USA Field Hockey Club Ranking and 2025 NCC regional finish.';

interface RccDivision {
  /** TourneyMachine's division name. */
  tmName: string;
  /** The division's row of the RCC event page's table for its region, verbatim. */
  schedule: string;
  /** The division's block of the region's results page, verbatim. */
  results: string;
  /** The Final Standings in TourneyMachine's spelling, first place first; null for a place USA Field Hockey leaves shared. */
  placements: ReadonlyArray<string | null>;
  /** The qualified teams as USA Field Hockey names them. */
  qualified: readonly string[];
  /** Why places are open, when they are. */
  tie?: string;
}

interface RccTournament {
  /** USA Field Hockey's region: '3' … '10', '8N', '8S'. */
  region: string;
  tournamentId: string;
  start: string;
  end: string;
  venue: string;
  place: string;
  divisions: readonly RccDivision[];
}

const AGES = ['U-14', 'U-16', 'U-19'];

function ageOf(d: RccDivision): string {
  const age = AGES.find((a) => d.tmName.startsWith(a));
  if (!age) throw new Error(`RCC division ${d.tmName}: no age`);
  return age;
}

function list(names: readonly string[]): string {
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** One tournament as a TourneyMachine edition config. */
export function rccEdition(t: RccTournament): TmEditionConfig {
  const ages = t.divisions.map(ageOf);
  const all = ages.length === AGES.length;
  const region = t.region.toLowerCase();
  const id = `rcc-region-${region}-${all ? '' : `${ages.map((a) => a.replace('-', '').toLowerCase()).join('-')}-`}2026`;
  const page = `${USAFH_RCC_2026}/r${region}`;
  const sources: PastSource[] = [
    {
      url: page,
      what: `USA Field Hockey’s Region ${t.region} results page (final standings, and the teams that qualified for the NCC)`,
      quote: t.divisions.map((d) => d.results).join(' … '),
    },
    {
      url: USAFH_RCC_2026,
      what: 'USA Field Hockey’s 2026 RCC page (each division’s dates and venue, and how NCC places are shared out)',
      quote: `${t.divisions.map((d) => d.schedule).join(' … ')} … ${SLOTS_QUOTE}`,
    },
  ];
  return {
    id,
    series: `rcc-region-${region}`,
    tournamentId: t.tournamentId,
    name: `2026 Regional Club Championship, Region ${t.region}${all ? '' : ` (${list(ages)})`}`,
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: t.start,
    end: t.end,
    venue: t.venue,
    place: t.place,
    next: { calendarId: null, href: null },
    sources,
    notes: [
      'USA Field Hockey ranks each division’s teams under “Final Standings” and names the ones that qualified for the National Club Championship: its 24 places per age group are shared out among the regions by a weighting of team counts, its club ranking and the 2025 NCC.',
    ],
    divisionNotes: Object.fromEntries(
      t.divisions.map((d) => [d.tmName, [`${list(d.qualified)} qualified for the National Club Championship.`, d.tie].filter(Boolean).join(' ')]),
    ),
    placements: Object.fromEntries(t.divisions.filter((d) => d.placements.length > 0).map((d) => [d.tmName, d.placements])),
    clubs: {},
    clubNote: null,
  };
}

const TOURNAMENTS: readonly RccTournament[] = [
  {
    region: '3',
    tournamentId: 'h2026050615245515138739a521e1946',
    start: '2026-06-06',
    end: '2026-06-07',
    venue: 'Seacoast United Outdoor Complex',
    place: 'Epping, N.H.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 June 6-7 Seacoast United Outdoor Complex Epping, N.H.',
        results: 'U-14 Qualified Northeast Elite Pine Tree Premier Final Standings NEE Pine Tree Wizards Patriot Strikers',
        placements: ['NEE', 'Pine Tree', 'Wizards', 'Patriot', 'Strikers'],
        qualified: ['Northeast Elite', 'Pine Tree Premier'],
      },
    ],
  },
  {
    region: '3',
    tournamentId: 'h20260504142041954850d3c9a798948',
    start: '2026-05-30',
    end: '2026-05-31',
    venue: 'Bryant University',
    place: 'Smithfield, R.I.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 30-31 Bryant University Smithfield, R.I.',
        results: 'U-16 Qualified Patriot Wizards Final Standings Patriot Wizards NEE Allegiance',
        placements: ['Patriot U16', 'Wizards', 'North East Elite', 'Allegiance'],
        qualified: ['Patriot', 'Wizards'],
      },
    ],
  },
  {
    region: '3',
    tournamentId: 'h20260515134304327e29e422d9bca4e',
    start: '2026-06-13',
    end: '2026-06-14',
    venue: 'Boston University and Tufts University',
    place: 'Boston and Medford, Mass.',
    divisions: [
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 June 13-14 Boston University & Tuft University Boston, Mass.',
        results: 'U-19 Qualified Northeast Elite Wizards Final Standings Northeast Elite Wizards True Grit Strikers Allegiance',
        placements: ['NEE', 'Wizards', 'True Grit', 'Strikers', 'Allegiance'],
        qualified: ['Northeast Elite', 'Wizards'],
      },
    ],
  },
  {
    region: '4',
    tournamentId: 'h20260511171328635d5952a8739c744',
    start: '2026-05-30',
    end: '2026-05-31',
    venue: 'Sacred Heart Greenwich and Greenwich Academy',
    place: 'Greenwich, Conn.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 30-31 Sacred Heart Greenwich & Greenwich Academy Greenwich Conn.',
        results: 'U-14 Qualified AGH CT Elite Final Standings AGH CT Elite FHCC Hartford Havoc New York Elite',
        placements: ['AGH', 'CT Elite', 'FHCC', 'Hartford Havoc', 'New York Elite'],
        qualified: ['AGH', 'CT Elite'],
      },
    ],
  },
  {
    region: '4',
    tournamentId: 'h202605181321302099291abb022cf43',
    start: '2026-06-06',
    end: '2026-06-07',
    venue: 'Sacred Heart Greenwich and Greenwich Academy',
    place: 'Greenwich, Conn.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 June 6-7 Sacred Heart Greenwich & Greenwich Academy Greenwich Conn.',
        results: 'U-16 Qualified AGH CT Elite Final Standings AGH CT Elite Rye HTC FHCC',
        placements: ['AGH', 'CT Elite', 'Rye FHA', 'HTC', 'FHCC'],
        qualified: ['AGH', 'CT Elite'],
      },
    ],
  },
  {
    region: '4',
    tournamentId: 'h20260518201649856dd6e0242a17841',
    start: '2026-06-13',
    end: '2026-06-14',
    venue: 'Wesleyan University',
    place: 'Middletown, Conn.',
    divisions: [
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 June 13-14 Wesleyan University Middletown, Conn.',
        results: 'U-19 Qualified AGH Rye FHA Final Standings AGH Rye FHA HTC FHCC CT Elite',
        placements: ['AGH', 'Rye FHA', 'HTC', 'FHCC', 'CT Elite'],
        qualified: ['AGH', 'Rye FHA'],
      },
    ],
  },
  {
    region: '5',
    tournamentId: 'h202604221824051519065258ee37a4b',
    start: '2026-05-16',
    end: '2026-05-17',
    venue: 'The Training Center',
    place: 'Spring City, Pa.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 16-17 The Training Center Spring City, Pa.',
        results: 'U-14 Qualified WC Eagles Mayhem PA United Final Standings WC Eagles Mayhem PA United Next Level PA PA Revs',
        placements: ['WC Eagles', 'Mayhem', 'PA United', 'Next Level PA', 'PA Revolution'],
        qualified: ['WC Eagles', 'Mayhem', 'PA United'],
      },
    ],
  },
  {
    region: '5',
    tournamentId: 'h20260428210144011a2b42f4cc54149',
    start: '2026-05-23',
    end: '2026-05-24',
    venue: 'Bryn Mawr College',
    place: 'Bryn Mawr, Pa.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 23-24 Bryn Mawr College Bryn Mawr, Pa.',
        results: 'U-16 Qualified WC Eagles Next Level Mayhem Final Standings WC Eagles Next Level Mayhem X-Calibur',
        placements: ['WC Eagles', 'Next Level PA', 'Mayhem', 'X-Calibur'],
        qualified: ['WC Eagles', 'Next Level', 'Mayhem'],
      },
    ],
  },
  {
    region: '5',
    tournamentId: 'h2026042217474373372fad871733e44',
    start: '2026-05-09',
    end: '2026-05-10',
    venue: 'Lafayette College',
    place: 'Easton, Pa.',
    divisions: [
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 9-10 Lafayette College Easton, Pa.',
        results: 'U-19 Qualified WC Eagles CPFH X-Calibur Final Standings WC Eagles CPFH X-Calibur Alley Cats',
        placements: ['WC Eagles', 'CPFH', 'X-Calibur', 'Alley Cats'],
        qualified: ['WC Eagles', 'CPFH', 'X-Calibur'],
      },
    ],
  },
  {
    region: '6',
    tournamentId: 'h20260424183638020cff6f0ad64c04a',
    start: '2026-05-23',
    end: '2026-05-24',
    venue: 'Monmouth University',
    place: 'West Long Branch, N.J.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 23-24 Monmouth University West Long Branch, N.J.',
        results: 'U-14 Qualified Spirit of USA UPRISE NJ GRIT Final Standings Spirit of USA UPRISE NJ GRIT Blue Star',
        placements: ['Spirit of USA', 'UPRISE', 'NJ GRIT', 'Blue Star'],
        qualified: ['Spirit of USA', 'UPRISE', 'NJ GRIT'],
      },
    ],
  },
  {
    region: '6',
    tournamentId: 'h202604032044117318f733a5411d247',
    start: '2026-05-02',
    end: '2026-05-03',
    venue: 'Monmouth University',
    place: 'West Long Branch, N.J.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 2-3 Monmouth University West Long Branch, N.J.',
        results: 'U-16 Qualified South Jersey Edge New Heights Spirit of USA Final Standings South Jersey Edge New Heights Spirit of USA Centercourt',
        placements: ['South Jersey Edge', 'New Heights', 'Spirit of USA', 'Centercourt'],
        qualified: ['South Jersey Edge', 'New Heights', 'Spirit of USA'],
      },
    ],
  },
  {
    region: '6',
    tournamentId: 'h20260415203705467fa9282edb7af47',
    start: '2026-05-09',
    end: '2026-05-10',
    venue: 'Monmouth University',
    place: 'West Long Branch, N.J.',
    divisions: [
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 9-10 Monmouth University West Long Branch, N.J.',
        results:
          'U-19 Qualified New Heights Jersey Intensity Centercourt Final Standings 1. New Heights 1. Jersey Intensity 3. Centercourt 4. South Jersey Edge',
        placements: [null, null, 'Centercourt', 'South Jersey Edge'],
        qualified: ['New Heights', 'Jersey Intensity', 'Centercourt'],
        tie: 'USA Field Hockey lists New Heights and Jersey Intensity both first (“1. New Heights 1. Jersey Intensity”), so the first two places are left open; their final, B11, ended 0–0.',
      },
    ],
  },
  {
    region: '7',
    tournamentId: 'h20260429161754136f870b92bb5e34b',
    start: '2026-05-23',
    end: '2026-05-24',
    venue: 'Garrison Forest School',
    place: 'Owings Mills, Md.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 23-24 Garrison Forest School Baltimore, Md.',
        results: 'U-14 Qualified Warhawks H2O Freedom HKY Final Standings Warhawks H2O Freedom HKY Wolves',
        placements: ['Warhawks', 'H2O', 'Freedom HKY', 'Wolves'],
        qualified: ['Warhawks', 'H2O', 'Freedom HKY'],
      },
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 23-24 Garrison Forest School Baltimore, Md.',
        results: 'U-19 Qualified Warhawks Freedom HKY Final Standings Warhawks Freedom HKY Next Level MD H2O',
        placements: ['Warhawks', 'Freedom HKY', 'Next Level MD', 'H2O'],
        qualified: ['Warhawks', 'Freedom HKY'],
      },
    ],
  },
  {
    region: '7',
    tournamentId: 'h202605121540462269f53d899167b46',
    start: '2026-06-06',
    end: '2026-06-07',
    venue: 'Garrison Forest School',
    place: 'Owings Mills, Md.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 June 6-7 Garrison Forest School Baltimore, Md.',
        results: 'U-16 Qualified Freedom HKY Next Level MD Warhawks Final Standings Freedom HKY Next Level MD Warhawks H2O',
        placements: ['Freedom HKY', 'Next Level MD', 'Warhawks', 'H2O'],
        qualified: ['Freedom HKY', 'Next Level MD', 'Warhawks'],
      },
    ],
  },
  {
    region: '8N',
    tournamentId: 'h202603201755240329015ad5398c147',
    start: '2026-04-04',
    end: '2026-04-05',
    venue: 'Regional Training Center',
    place: 'Virginia Beach, Va.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 April 4-5 Regional Training Center Virginia Beach, Va.',
        results: 'U-14 Qualified Focus Relentless Final Standings 1. Focus Pink 1. Relentless Blaze 3. Hammers Blue 4. TCOYO Prana 5. Elevate',
        placements: [null, null, 'Hammers U14 Blue', 'TCOYO Prana U14', 'Elevate U14'],
        qualified: ['Focus', 'Relentless'],
        tie: 'USA Field Hockey lists Focus Pink and Relentless Blaze both first (“1. Focus Pink 1. Relentless Blaze”), so the first two places are left open.',
      },
    ],
  },
  {
    region: '8N',
    tournamentId: 'h2026050114020758843b11e70651a4d',
    start: '2026-05-23',
    end: '2026-05-24',
    venue: 'Regional Training Center',
    place: 'Virginia Beach, Va.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 23-24 Regional Training Center Virginia Beach, Va.',
        results: 'U-16 Qualified Relentless Saints Final Standings Relentless Saints Focus TCOYO',
        placements: ['Relentless', 'Saints', 'Focus', 'TCOYO'],
        qualified: ['Relentless', 'Saints'],
      },
    ],
  },
  {
    region: '8N',
    tournamentId: 'h202604101506286169e2fb693552842',
    start: '2026-05-02',
    end: '2026-05-03',
    venue: 'Regional Training Center',
    place: 'Virginia Beach, Va.',
    divisions: [
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 2-3 Regional Training Center Virginia Beach, Va.',
        results: 'U-19 Qualified Focus Relentless Final Standings Focus Relentless Metro HC Saints Hockey Hammers NoVa Xtreme',
        placements: ['Focus Black', 'Relentless U19 Blaze', 'Metro HC', 'U19 Saints Hockey Rocks', 'Hammers U19 Blue', 'NoVa Field Hockey Xtreme'],
        qualified: ['Focus', 'Relentless'],
      },
    ],
  },
  {
    region: '8S',
    tournamentId: 'h20260410130720232e46b712ce95349',
    start: '2026-05-02',
    end: '2026-05-03',
    venue: 'Duke University',
    place: 'Durham, N.C.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 2-3 Duke University Durham, N.C.',
        results: 'U-14 Qualified Key Biscayne BULL CITY Final Standings Key Biscayne BULL CITY Charlotte Ambush Florida United',
        placements: ['Key Biscayne Field Hockey', 'BULL CITY', 'Charlotte Ambush Cavalry', 'Florida United'],
        qualified: ['Key Biscayne', 'BULL CITY'],
      },
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 2-3 Duke University Durham, N.C.',
        results:
          'U-19 Qualified BULL CITY Florida United Final Standings BULL CITY Florida United Charlotte Ambush Key Biscayne Atlanta FHC Rise Up FHC',
        placements: ['BULL CITY', 'Florida United', 'Charlotte Ambush Camo', 'Key Biscayne Field Hockey', 'Atlanta FHC', 'Rise Up FHC'],
        qualified: ['BULL CITY', 'Florida United'],
      },
    ],
  },
  {
    region: '8S',
    tournamentId: 'h20260428150635608ef883fab73384c',
    start: '2026-05-23',
    end: '2026-05-24',
    venue: 'Queens University of Charlotte',
    place: 'Charlotte, N.C.',
    divisions: [
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 23-24 Queens University of Charlotte Charlotte, N.C.',
        results: 'U-16 Qualified Florida United BULL CITY Final Standings Florida United BULL CITY Key Biscayne Charlotte Ambush Rise Up',
        placements: ['Florida United U16', 'BULL CITY', 'Key Biscayne FH U16', 'Charlotte Ambush Tankers', 'Rise Up FHC'],
        qualified: ['Florida United', 'BULL CITY'],
      },
    ],
  },
  {
    region: '9',
    tournamentId: 'h20260428205408517bfd94bc868214e',
    start: '2026-05-29',
    end: '2026-05-31',
    venue: 'University of Louisville',
    place: 'Louisville, Ky.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 29-31 University of Louisville Louisville, Ky.',
        results: 'U-14 Qualified IFHCK FDL Pinnacle Final Standings IFHCK FDL Pinnacle FHL',
        placements: ['IFHCK', 'FDL', 'Pinnacle Field Hockey', 'FHL'],
        qualified: ['IFHCK', 'FDL', 'Pinnacle'],
      },
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 29-31 University of Louisville Louisville, Ky.',
        results: 'U-16 Qualified IFHCK Pinnacle Final Standings IFHCK Pinnacle FHL FDL Bluegrass Premier',
        placements: ['IFHCK', 'Pinnacle Field Hockey', 'FHL', 'FDL', 'Bluegrass Premier'],
        qualified: ['IFHCK', 'Pinnacle'],
      },
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 29-31 University of Louisville Louisville, Ky.',
        results: 'U-19 Qualified IFHCK FHL Pinnacle Final Standings IFHCK FHL Pinnacle FDL',
        placements: ['IFHCK', 'FHL', 'Pinnacle Field Hockey', 'FDL'],
        qualified: ['IFHCK', 'FHL', 'Pinnacle'],
      },
    ],
  },
  {
    region: '10',
    tournamentId: 'h202604131948150905de1d63c187d4b',
    start: '2026-05-09',
    end: '2026-05-10',
    venue: 'Sport Port and Villa Duchesne',
    place: 'Maryland Heights and St. Louis, Mo.',
    divisions: [
      {
        tmName: 'U-14 Girls',
        schedule: 'U-14 May 9-10 Sport Port & Villa Duchesne St. Louis, Mo.',
        results: 'U-14 Qualified Texas Pride Gateway Windy City Final Standings Texas Pride Gateway Windy City Lone Star Aim',
        placements: ['Texas Pride', 'Gateway', 'Windy City', 'Lone Star', 'Aim'],
        qualified: ['Texas Pride', 'Gateway', 'Windy City'],
      },
      {
        tmName: 'U-16 Girls',
        schedule: 'U-16 May 9-10 Sport Port & Villa Duchesne St. Louis, Mo.',
        results: 'U-16 Qualified Windy City Texas Pride Aim Final Standings Windy City Texas Pride Aim Lone Star Gateway',
        placements: ['Windy City', 'Texas Pride', 'Aim', 'Lone Star', 'Gateway'],
        qualified: ['Windy City', 'Texas Pride', 'Aim'],
      },
      {
        tmName: 'U-19 Girls',
        schedule: 'U-19 May 9-10 Sport Port & Villa Duchesne St. Louis, Mo.',
        results: 'U-19 Qualified Windy City Texas Pride Gateway Final Standings Windy City Texas Pride Gateway Aim Lonestar',
        placements: ['Windy City', 'Texas Pride', 'Gateway', 'Aim', 'Lone Star'],
        qualified: ['Windy City', 'Texas Pride', 'Gateway'],
      },
    ],
  },
];

export const RANKING_TM_EDITIONS: readonly TmEditionConfig[] = TOURNAMENTS.map(rccEdition);
