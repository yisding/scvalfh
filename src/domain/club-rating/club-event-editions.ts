/**
 * Tournaments run by clubs and by the coaches' association that the national club rating reads (DESIGN §68.1, DATA-SOURCES
 * §1.16m), on TourneyMachine, captured by `pnpm fetch-past-results --set ranking` into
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
import type { DivisionKind, GameAge, RatedEvent, RatedEventRole } from './rated-events';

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
  /** TourneyMachine divisions not captured: younger than any the rating reads, or no competition. */
  skipDivisions: readonly string[];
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
    notes: ['Captured as an input to the national club rating. Its U-12 division is not kept.'],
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
      'Captured as an input to the national club rating. A college-recruiting showcase of one 11v11 division for every high school age; no team finished first.',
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
    notes: ['Captured as an input to the national club rating. Its divisions younger than U-14 are not kept.'],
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
    notes: ['Captured as an input to the national club rating. TourneyMachine had posted no score for any of its three finals when it was read.'],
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
    notes: ['Captured as an input to the national club rating. Its divisions younger than U-14 are not kept.'],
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
  formats: Object.fromEntries(
    Object.keys(e.divisions).map((d) => [d, e.kind === 'indoor-tournament' ? 'indoor' : e.kinds?.[d] === 'small' ? '7v7' : '11v11']),
  ),
  clubs: {},
  clubNote: null,
}));

/** The events as the rating reads them (src/domain/club-rating/rated-events.ts). */
export const CLUB_EVENT_RATED: readonly RatedEvent[] = EVENTS.map(({ id, role, divisions, kinds }) => ({
  id,
  source: 'ranking',
  role,
  divisions,
  ...(kinds ? { kinds } : {}),
}));
