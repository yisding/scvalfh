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

import type { PastEdition, PastSource } from '../past-results/schema';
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
    // The 2026 edition is one of last season's results (scripts/lib/past-results-editions.ts).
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

/** The events as the rating reads them (lib/club-rating/rated-events.ts). */
export const CLUB_EVENT_RATED: readonly RatedEvent[] = EVENTS.map(({ id, role, divisions, kinds }) => ({
  id,
  source: 'ranking',
  role,
  divisions,
  ...(kinds ? { kinds } : {}),
}));
