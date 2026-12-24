/**
 * USA Field Hockey's National Indoor Festivals on TourneyMachine (DESIGN §55, DATA-SOURCES §1.16k): the February
 * festival in Virginia Beach (NIF) and, since December 2025, a second one in Ocean City, Md. (NIF OC). Each is captured
 * by `pnpm fetch-past-results --set ranking` into data/field-hockey/ranking-results/<id>.json as an input to the
 * national club rating only, rated as `festival` events: indoor games, each team its own side, weighing a quarter of an
 * outdoor game's (§55.3). No page of the site prints them.
 *
 * Each tournament id is the one USA Field Hockey's event page links ("Schedule & Results", or "Schedule" on the 2025
 * Ocean City page); the dates are TourneyMachine's, which the capture checks against its pages. Every division is kept,
 * U-10 and U-12 co-ed included, but the rating reads only the U-14, U-16 and U-19 ones:
 *
 * - **U-14 is a girls' division only where TourneyMachine names it so.** Every festival offered a U-14 Co-Ed division
 *   beside U-14 Girls (the event pages' "Divisions & Pricing"). The 2025 NIF kept them apart ("Co-Ed U-14", "Girls
 *   U-14") and the 2026 Ocean City festival printed "U-14 Girls" alone; the 2026 NIF and the 2025 Ocean City festival
 *   print one "U14", and the 2026 NIF's holds teams that played the 2025 NIF's co-ed U-14 (Marojoka Fuchsia, Ambush Gray,
 *   Peninsula). Those two and the 2025 NIF's "Co-Ed U-14" are rated as `coed` (§70): a club's level counts them, its
 *   depth and its number of games do not.
 * - **U-16 and U-19** are rated whatever TourneyMachine calls them: no co-ed U-16 or U-19 division was offered, and the
 *   U-19 Boys division the event pages list has no division of its own on TourneyMachine, nor a team named as boys.
 *
 * To add a festival once it has finished: add a line below with its TourneyMachine id (USA Field Hockey's event page
 * links it), run `pnpm fetch-past-results --set ranking --edition <id>`, tie its new team names
 * (data/field-hockey/national-clubs.json; the rating's tests list them) and run `pnpm build-club-rating`.
 */

import type { PastSource } from '../tournaments/past-results-schema';
import type { DivisionKind, RatedEvent, RatingAge } from './rated-events';
import type { TmEditionConfig } from './capture-config';

interface Festival {
  id: string;
  series: 'nif' | 'nif-ocean-city';
  tournamentId: string;
  name: string;
  start: string;
  end: string;
  venue: string;
  place: string;
  /** USA Field Hockey's event page, and its lines quoted: dates, venue and divisions. */
  page: string;
  quote: string;
  /** TourneyMachine's division name → age group, for the rating: every other division is kept but not rated. */
  divisions: Readonly<Record<string, RatingAge>>;
  /** As RatedEvent's: the U-14 divisions co-ed teams played in (§70). */
  kinds?: Readonly<Record<string, DivisionKind>>;
}

const NOTE =
  'A National Indoor Festival: USA Field Hockey’s indoor event for club teams that is not a qualifier or a championship (each pool crowns a pool winner). Captured as an input to the national club rating.';

const FESTIVALS: readonly Festival[] = [
  {
    id: 'nif-2025',
    series: 'nif',
    tournamentId: 'h20250131122639832abf5ea38b6214b',
    name: '2025 National Indoor Festival',
    start: '2025-02-15',
    end: '2025-02-17',
    venue: 'Virginia Beach Sports Center',
    place: 'Virginia Beach, Va.',
    page: 'https://www.usafieldhockey.com/events/2025/February/15/nif',
    quote:
      'Feb 15, 2025 - Feb 17, 2025 | Youth & Adult | Virginia Beach, VA, USA … Divisions & Pricing: U-10 Co-ed; U-12 Co-Ed; U-14 Girls; U-16 Girls; U-19 Boys; U-19 Girls; Recreational Co-Ed Adult',
    divisions: { 'Girls U-14': 'u14', 'Girls U-16': 'u16', 'Girls U-19': 'u19', 'Co-Ed U-14': 'u14' },
    kinds: { 'Co-Ed U-14': 'coed' },
  },
  {
    id: 'nif-2026',
    series: 'nif',
    tournamentId: 'h20260106155437085af5326bb19d644',
    name: '2026 National Indoor Festival',
    start: '2026-02-14',
    end: '2026-02-16',
    venue: 'Virginia Beach Sports Center',
    place: 'Virginia Beach, Va.',
    page: 'https://www.usafieldhockey.com/events/2026/february/14/nif',
    quote:
      'Feb 14, 2026 - Feb 16, 2026 | Youth & Adult | Virginia Beach, VA, USA … Divisions & Pricing: U-10 Co-Ed; U-12 Co-Ed; U-14 Co-Ed; U-14 Girls; U-16 Girls; U-19 Boys; U-19 Girls',
    divisions: { U16: 'u16', U19: 'u19', U14: 'u14' },
    kinds: { U14: 'coed' },
  },
  {
    id: 'nif-ocean-city-2025',
    series: 'nif-ocean-city',
    tournamentId: 'h2025110419290500278d26fd8bc434a',
    name: '2025 National Indoor Festival, Ocean City',
    start: '2025-12-20',
    end: '2025-12-21',
    venue: 'Roland E. Powell Convention Center',
    place: 'Ocean City, Md.',
    page: 'https://usafieldhockey.com/events/2025/december/19/nif-oc',
    quote:
      'Dec 20, 2025 - Dec 21, 2025 | Youth | Ocean City, MD, USA … Divisions & Pricing: U-10 Co-ed; U-12 Co-Ed; U-14 Co-Ed; U-14 Girls; U-16 Girls; U-19 Boys; U-19 Girls',
    divisions: { U16: 'u16', U19: 'u19', U14: 'u14' },
    kinds: { U14: 'coed' },
  },
  {
    id: 'nif-ocean-city-2026',
    series: 'nif-ocean-city',
    tournamentId: 'h20261201144557342540bc34a365d4c',
    name: '2026 National Indoor Festival, Ocean City',
    start: '2026-12-19',
    end: '2026-12-20',
    venue: 'Roland E. Powell Convention Center',
    place: 'Ocean City, Md.',
    page: 'https://www.usafieldhockey.com/events/2026/december/19/nifoc',
    quote:
      'Dec 19, 2026 - Dec 20, 2026 | Youth | Ocean City, MD, USA … Divisions & Pricing: U-10 Co-ed; U-12 Co-Ed; U-14 Co-Ed; U-14 Girls; U-16 Girls; U-19 Boys; U-19 Girls',
    divisions: { 'U-14 Girls': 'u14', 'U-16 Girls': 'u16', 'U-19 Girls': 'u19' },
  },
];

function edition(f: Festival): TmEditionConfig {
  const sources: PastSource[] = [
    { url: f.page, what: `USA Field Hockey’s page for the ${f.name} (dates, venue and divisions)`, quote: f.quote },
  ];
  return {
    id: f.id,
    series: f.series,
    tournamentId: f.tournamentId,
    name: f.name,
    start: f.start,
    end: f.end,
    venue: f.venue,
    place: f.place,
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    next: { calendarId: null, href: null },
    sources,
    notes: [NOTE],
    clubs: {},
    clubNote: null,
  };
}

export const NIF_TM_EDITIONS: readonly TmEditionConfig[] = FESTIVALS.map(edition);

/** The festivals as the rating reads them (src/domain/club-rating/rated-events.ts). */
export const NIF_RATED_EVENTS: readonly RatedEvent[] = FESTIVALS.map(({ id, divisions, kinds }) => ({
  id,
  source: 'ranking',
  role: 'festival',
  divisions,
  ...(kinds ? { kinds } : {}),
}));
