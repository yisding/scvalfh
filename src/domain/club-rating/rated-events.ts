/**
 * The events a national club rating reads (DESIGN §52), listed by hand: an event counts only once it is named here,
 * with each division it rates and that division's age group. Nothing is read by a division's name alone.
 *
 * - `archive`: an edition of the /club-results archive (data/field-hockey/past-results/<id>.json).
 * - `ranking`: an edition kept for the rating only (data/field-hockey/ranking-results/<id>.json, §50).
 * - `live`: a file the festival pipeline refreshes (data/field-hockey/festival.json, shootingstar.json). The file is
 *   replaced by next year's event, so the entry names the tournament it must hold; once the event is archived the
 *   entry moves to `archive`.
 *
 * `championship` events (the Regional and National Club Championships) take one team per club and age group, its A
 * side; at a `showcase` a club may bring several teams and need not bring its best (§51.4). `indoor` events (the
 * National Indoor Tournament and its qualifiers) are rated like showcases, each team its own side, with their own
 * weight (§53.2). `festival` events (the National Indoor Festivals) are indoor events too, but weigh less again: a
 * festival is where clubs bring their second and third teams, and at an indoor game's weight its games cost the
 * forward-chain test about a point of championship winners (§55.3).
 *
 * Since §68 the list also holds clubs' own tournaments (src/domain/club-rating/club-event-editions.ts), Junior Premier Hockey's
 * two leagues (jph-editions.ts) and the Winter Escape's open division, whose teams are half U-16 and half U-19 (`open`).
 *
 * Since §70 it holds the U-14 to U-19 divisions that are not girls' eleven a side too, each named in `kinds`: 7v7 (and
 * 6v6, once one posts scores) as `small`, girls' or co-ed, and the indoor festivals' co-ed U-14 as `coed`.
 *
 * Left out on purpose: U-12 and younger (tested, §70.4), divisions for adult and boys' teams, and the events §68.4
 * tested and skipped; it also lists the ones still to capture. The 2027 Winter Escape is not listed until it is over: its file is
 * refreshed while it is played, and the rating's own files are not (§68.2 has its line). Cal Cup 2025 (May 2025), left out
 * while 2024-25 had no other event to tie it to, is rated since 2024-25 was captured (DESIGN §53.8).
 *
 * Pure, with no filesystem, so the scripts (src/ingest/club-rating/, which re-exports it) and the site read one
 * definition: the national club pages tie an archived team to a club only in a division named here (DESIGN §59.3).
 */

import { CLUB_EVENT_RATED } from './club-event-editions';
import { JPH_RATED_EVENTS } from './jph-editions';
import { NIF_RATED_EVENTS } from './nif-editions';
import { NITQ_SHEET_SITES, NITQ_TM_EDITIONS, nitqDivisions } from './nitq-editions';
import { HISTORY_RATED_EVENTS } from './history-editions';

export const RATING_AGES = ['u14', 'u16', 'u19'] as const;
export type RatingAge = (typeof RATING_AGES)[number];

/**
 * A rated game's age: an age group's, or `open`, one division for high school girls of every age (the Winter Escape's:
 * "11v11 games for 2027-2030 grads"). Such a team is no age group's, and no source says which of its players are: it is
 * read as half its club's U-16 and half its U-19 (DESIGN §68.2).
 */
export const GAME_AGES = [...RATING_AGES, 'open'] as const;
export type GameAge = (typeof GAME_AGES)[number];

/** The age groups an open division's teams are drawn from, in equal parts (§68.2). */
export const OPEN_AGES = ['u16', 'u19'] as const satisfies readonly RatingAge[];

export type RatedEventRole = 'championship' | 'showcase' | 'indoor' | 'festival';

/**
 * What a division that is not girls' eleven a side, nor a girls' indoor one, is (§70):
 *
 * - `small`: seven or six a side outdoors, girls' or co-ed. A game counts as an 11v11 showcase game does.
 * - `coed`: an indoor division co-ed teams play in, some of them beside girls' teams. A game weighs what a National Indoor
 *   Festival's does.
 *
 * Both tell about a club's level at the age group, and neither about its depth or its place in the ranking's minimum of
 * games: a 7v7 or co-ed team is no squad the club could send to a championship.
 */
export type DivisionKind = 'small' | 'coed';

/** What a rated game is: its division's kind, or else its event's role. */
export type GameRole = RatedEventRole | DivisionKind;
export const GAME_ROLES = ['championship', 'showcase', 'indoor', 'festival', 'small', 'coed'] as const satisfies readonly GameRole[];

export interface RatedEvent {
  /** The edition id (archive, ranking) or this list's own id for a live file. */
  id: string;
  source: 'archive' | 'ranking' | 'live';
  role: RatedEventRole;
  /** A live file's name under data/field-hockey/, and the TourneyMachine tournament it must hold. */
  live?: { file: string; tournamentId: string };
  /** Division name, exactly as the file prints it → age group, or `open`. Every other division is skipped. */
  divisions: Readonly<Record<string, GameAge>>;
  /** The rated divisions that are 7v7 (or 6v6) or co-ed (§70), by name; every other is of the event's role. */
  kinds?: Readonly<Record<string, DivisionKind>>;
  /**
   * The divisions are separate competitions, so a name in two of one age group is two squads (JPOL's Elite and its
   * region's, §68.3; the U-14 National Indoor Tournament's two waves, §69.1), and each is read with its division after
   * its name. Elsewhere it is one team at two stages, as in the U-16 and U-19 tournament's pools and tiers.
   */
  separateDivisions?: true;
  /**
   * The organizer drew the pools by strength, checked against last season's levels (§72.2): teams that meet are closer
   * than their clubs are, so forecasts of its games are pulled toward level (RatingParams.seededMargin).
   */
  seededPools?: true;
}

const RCC_DIVISIONS: Readonly<Record<RatingAge, string>> = { u14: 'U-14 Girls', u16: 'U-16 Girls', u19: 'U-19 Girls' };

/** A regional championship file's divisions, from its id: 'rcc-region-7-u14-u19-2026' holds U-14 and U-19, 'rcc-region-9-2026' all three. */
export function rccDivisions(id: string): Record<string, RatingAge> {
  const named = RATING_AGES.filter((age) => id.includes(`-${age}-`));
  const ages = named.length > 0 ? named : RATING_AGES;
  return Object.fromEntries(ages.map((age) => [RCC_DIVISIONS[age], age]));
}

/** Regions 3 to 10's 2026 championships, one entry per file of data/field-hockey/ranking-results/ (§50). */
const RCC_2026_IDS = [
  'rcc-region-3-u14-2026',
  'rcc-region-3-u16-2026',
  'rcc-region-3-u19-2026',
  'rcc-region-4-u14-2026',
  'rcc-region-4-u16-2026',
  'rcc-region-4-u19-2026',
  'rcc-region-5-u14-2026',
  'rcc-region-5-u16-2026',
  'rcc-region-5-u19-2026',
  'rcc-region-6-u14-2026',
  'rcc-region-6-u16-2026',
  'rcc-region-6-u19-2026',
  'rcc-region-7-u14-u19-2026',
  'rcc-region-7-u16-2026',
  'rcc-region-8n-u14-2026',
  'rcc-region-8n-u16-2026',
  'rcc-region-8n-u19-2026',
  'rcc-region-8s-u14-u19-2026',
  'rcc-region-8s-u16-2026',
  'rcc-region-9-2026',
  'rcc-region-10-2026',
] as const;

export const RATED_EVENTS: readonly RatedEvent[] = [
  // 2024-25, the prior of 2025-26 (src/domain/club-rating/history-editions.ts), and Cal Cup 2025's one youth division.
  ...HISTORY_RATED_EVENTS,
  { id: 'cal-cup-2025', source: 'archive', role: 'showcase', divisions: { 'Women’s U19': 'u19' } },
  // 2025-26
  {
    id: 'shootingstar-2025',
    source: 'archive',
    role: 'showcase',
    seededPools: true,
    divisions: { 'U14 11v11 Team Division': 'u14', 'U16 Team Division': 'u16', 'U19 Team Division': 'u19', 'U14 7v7 GIRLS Team Division': 'u14' },
    kinds: { 'U14 7v7 GIRLS Team Division': 'small' },
  },
  {
    id: 'national-hockey-festival-2025',
    source: 'archive',
    role: 'showcase',
    seededPools: true,
    divisions: { 'U-14 Girls 11v11': 'u14', 'U-16 Girls 11v11': 'u16', 'U-19 Girls 11v11': 'u19', 'U-14 Girls 7v7': 'u14', 'U-14 Co-Ed': 'u14' },
    kinds: { 'U-14 Girls 7v7': 'small', 'U-14 Co-Ed': 'small' },
  },
  {
    id: 'sunshine-showcase-2026',
    source: 'archive',
    role: 'showcase',
    divisions: { 'U-14 Girls 11v11': 'u14', 'U-16 Girls': 'u16', 'U-19 Girls': 'u19', 'U-14 Girls 7v7': 'u14', 'U-14 Co-Ed': 'u14' },
    kinds: { 'U-14 Girls 7v7': 'small', 'U-14 Co-Ed': 'small' },
  },
  // One division for high school girls of every age (§68.2).
  { id: 'winter-escape-2026', source: 'archive', role: 'showcase', divisions: { 'OPEN DIVISION': 'open' } },
  { id: 'rcc-region-11-2026', source: 'archive', role: 'championship', divisions: { 'U-16 Girls': 'u16', 'U-19 Girls': 'u19' } },
  ...RCC_2026_IDS.map((id): RatedEvent => ({ id, source: 'ranking', role: 'championship', divisions: rccDivisions(id) })),
  // The 2026 National Indoor Tournament: U-14's two waves, and U-16's and U-19's pools and the tiers after them.
  { id: 'nit-u14-2026', source: 'archive', role: 'indoor', divisions: { 'Wave 1': 'u14', 'Wave 2': 'u14' }, separateDivisions: true },
  { id: 'nit-u16-2026', source: 'archive', role: 'indoor', divisions: { 'U-16 Girls': 'u16', 'U-16 Girls Tiers': 'u16' } },
  { id: 'nit-richmond-2026', source: 'archive', role: 'indoor', divisions: { 'U-19 Girls': 'u19', 'U-19 Girls Tiers': 'u19' } },
  // A 7v7 day of the Bay Area's clubs (§70.2).
  { id: 'infinity-spring-fling-2026', source: 'archive', role: 'showcase', divisions: { 'U19 Girls': 'u19' }, kinds: { 'U19 Girls': 'small' } },
  // Its U-14 is 7v7, its U-16 and U-19 are 11v11.
  {
    id: 'cal-cup-2026',
    source: 'archive',
    role: 'showcase',
    divisions: { 'U16 Girls': 'u16', 'U19 Womens': 'u19', 'U14 Girls': 'u14' },
    kinds: { 'U14 Girls': 'small' },
  },
  { id: 'ncc-2026', source: 'archive', role: 'championship', divisions: { 'U14 Girls': 'u14', 'U16 Girls': 'u16', 'U19 Girls': 'u19' } },
  // 2026-27
  {
    id: 'national-hockey-festival-2026',
    source: 'live',
    role: 'showcase',
    seededPools: true,
    live: { file: 'festival.json', tournamentId: 'h20260601141424398b290c0851f3e4c' },
    divisions: { 'U-14 Girls 11v11': 'u14', 'U-16 Girls 11v11': 'u16', 'U-19 Girls 11v11': 'u19', 'U-14 Girls 7v7': 'u14', 'U14 Co-Ed 7v7': 'u14' },
    kinds: { 'U-14 Girls 7v7': 'small', 'U14 Co-Ed 7v7': 'small' },
  },
  {
    id: 'shootingstar-2026',
    source: 'live',
    role: 'showcase',
    seededPools: true,
    live: { file: 'shootingstar.json', tournamentId: 'h20261020204131274ce70eb3d24cd40' },
    divisions: {
      'U14 11v11 Team Division': 'u14',
      'U16 Team Division': 'u16',
      'U19 Team Division': 'u19',
      'U14 7v7 GIRLS Team Division': 'u14',
      'U14 7v7 Co-Ed Team Division': 'u14',
    },
    kinds: { 'U14 7v7 GIRLS Team Division': 'small', 'U14 7v7 Co-Ed Team Division': 'small' },
  },
  // Every National Indoor Tournament Qualifier captured (src/domain/club-rating/nitq-editions.ts), whatever its season.
  ...[...NITQ_SHEET_SITES, ...NITQ_TM_EDITIONS].map(
    (e): RatedEvent => ({ id: e.id, source: 'ranking', role: 'indoor', divisions: nitqDivisions(e.id) }),
  ),
  // Every National Indoor Festival captured (src/domain/club-rating/nif-editions.ts), Virginia Beach's and Ocean City's, as festivals.
  ...NIF_RATED_EVENTS,
  // Clubs' own tournaments, and Junior Premier Hockey's indoor and outdoor leagues, whatever their season.
  ...CLUB_EVENT_RATED,
  ...JPH_RATED_EVENTS,
];

/**
 * The season a day falls in: August 1 to July 31 (USA Field Hockey's age chart, §51.5). '2026-11-27' → '2026-27'.
 */
export function seasonOf(date: string): string {
  const year = Number(date.slice(0, 4));
  const start = Number(date.slice(5, 7)) >= 8 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** The season before: '2026-27' → '2025-26'. */
export function previousSeason(season: string): string {
  const start = Number(season.slice(0, 4)) - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

const RATED_ARCHIVE: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  RATED_EVENTS.filter((e) => e.source !== 'live').map((e) => [e.id, new Set(Object.keys(e.divisions))]),
);

/**
 * Whether an archived edition's division is one the rating reads: `id` an archive or ranking edition's id, `division`
 * its name as the file prints it. A live file's entry (`source: 'live'`) is not an archived edition, so it never counts.
 */
export function isRatedArchiveDivision(id: string, division: string): boolean {
  return RATED_ARCHIVE.get(id)?.has(division) ?? false;
}
