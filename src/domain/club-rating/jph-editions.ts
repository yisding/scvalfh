/**
 * Junior Premier Hockey's two leagues (DESIGN §68.3, DATA-SOURCES §1.16m): the Junior Premier Indoor League (JPIL, U-16
 * and U-19, December to February, Pottstown, Pa.) and the Junior Premier Outdoor League (JPOL, 11v11, April to June, by
 * region, "Combined" and "Elite"). A season of a league is one edition, `jpil-<year it ends>` or `jpol-<year>`,
 * captured by `pnpm fetch-jph-results` into data/field-hockey/ranking-results/<id>.json, each AltiusLive competition
 * one division.
 *
 * Rated as `indoor` and `showcase` events: a club may enter several teams in one age group (JPOL's Elite and its
 * region's), so a league side is no championship side. Reading JPOL as a championship made the forecasts much worse.
 *
 * **One name, two squads.** In 2025 South Jersey Edge, Warhawks and Alley Cats each entered one squad in Elite and
 * another in their region's league under one name, on some days at two fields at once: they are rated as two
 * (`separateDivisions`).
 *
 * **"Coed" in AltiusLive's settings is not a co-ed division.** Some competitions are marked "Coed" and others "Womens",
 * in the same league and season. Junior Premier Hockey's Boys' Participation Policy (rev. April 1, 2025) lets a boy
 * play for a girls' club team if its opponents agree, at most one on the field indoors and two outdoors, and none in
 * JPOL Elite. The teams are the same girls' club teams that play the regionals, so all are rated as girls' divisions,
 * not as co-ed ones (§70).
 *
 * **A season under way** is captured with its scheduled games unscored; run the capture again after each playing day
 * (`pnpm fetch-jph-results --edition jpil-2027`), then `pnpm build-club-rating`.
 *
 * To add a season: its competitions are listed at jph.altiusrt.com/competitions. The 2024 leagues are in
 * history-2023-24-editions.ts; earlier ones are there too, but no season before 2023-24 is rated.
 */

import type { RatedEvent, RatingAge } from './rated-event';

export interface JphCompetition {
  /** AltiusLive's id: jph.altiusrt.com/competitions/<id>. */
  id: number;
  /** Its name there, checked by the capture. */
  title: string;
  /** The division's name in the edition. */
  division: string;
  age: RatingAge;
}

export interface JphEditionConfig {
  id: string;
  series: 'jpil' | 'jpol';
  name: string;
  /** The first and last game days, checked against the games. */
  start: string;
  end: string;
  place: string | null;
  /** "indoor" or "11v11". */
  format: string;
  competitions: readonly JphCompetition[];
}

const JPIL = { series: 'jpil', place: 'Pottstown, Pa.', format: 'indoor' } as const;
const JPOL = { series: 'jpol', place: null, format: '11v11' } as const;

export const JPH_EDITIONS: readonly JphEditionConfig[] = [
  {
    ...JPIL,
    id: 'jpil-2025',
    name: '2025 Junior Premier Indoor League',
    start: '2024-12-21',
    end: '2025-02-15',
    competitions: [
      { id: 215, title: '2025 JPIL Elite U16', division: 'U-16', age: 'u16' },
      { id: 216, title: '2025 JPIL Elite U19', division: 'U-19', age: 'u19' },
    ],
  },
  {
    ...JPOL,
    id: 'jpol-2025',
    name: '2025 Junior Premier Outdoor League',
    start: '2025-04-05',
    end: '2025-06-08',
    competitions: [
      { id: 220, title: '2025 U14 Combined JPOL', division: 'U-14 Combined', age: 'u14' },
      { id: 227, title: '2025 Region 8: South U14 JPOL', division: 'U-14 Region 8, South', age: 'u14' },
      { id: 231, title: '2025 JPOL Elite U16', division: 'U-16 Elite', age: 'u16' },
      { id: 233, title: '2025 Region 1-4: New England/New York U16 JPOL', division: 'U-16 Regions 1 to 4, New England and New York', age: 'u16' },
      { id: 224, title: '2025 Region 5: Pennsylvania U16 JPOL', division: 'U-16 Region 5, Pennsylvania', age: 'u16' },
      { id: 222, title: '2025 Region 6: New Jersey U16 JPOL', division: 'U-16 Region 6, New Jersey', age: 'u16' },
      { id: 226, title: '2025 Region 7: Chesapeake U16 JPOL', division: 'U-16 Region 7, Chesapeake', age: 'u16' },
      { id: 228, title: '2025 Region 8: South U16 JPOL', division: 'U-16 Region 8, South', age: 'u16' },
      { id: 230, title: '2025 JPOL Elite U19', division: 'U-19 Elite', age: 'u19' },
      { id: 232, title: '2025 Region 1-4: New England/New York U19 JPOL', division: 'U-19 Regions 1 to 4, New England and New York', age: 'u19' },
      { id: 223, title: '2025 Region 5: Pennsylvania U19 JPOL', division: 'U-19 Region 5, Pennsylvania', age: 'u19' },
      { id: 221, title: '2025 Region 6: New Jersey U19 JPOL', division: 'U-19 Region 6, New Jersey', age: 'u19' },
      { id: 225, title: '2025 Region 7: Chesapeake U19 JPOL', division: 'U-19 Region 7, Chesapeake', age: 'u19' },
      { id: 229, title: '2025 Region 8: South U19 JPOL', division: 'U-19 Region 8, South', age: 'u19' },
    ],
  },
  {
    ...JPIL,
    id: 'jpil-2026',
    name: '2026 Junior Premier Indoor League',
    start: '2025-12-20',
    end: '2026-02-14',
    competitions: [
      { id: 235, title: 'U16 JPIL Elite 2026', division: 'U-16', age: 'u16' },
      { id: 234, title: 'U19 JPIL Elite 2026', division: 'U-19', age: 'u19' },
    ],
  },
  {
    ...JPOL,
    id: 'jpol-2026',
    name: '2026 Junior Premier Outdoor League',
    start: '2026-04-18',
    end: '2026-06-07',
    competitions: [
      { id: 244, title: '2026 U14 Combined', division: 'U-14 Combined', age: 'u14' },
      { id: 249, title: '2026 Region 8: South U14 JPOL', division: 'U-14 Region 8, South', age: 'u14' },
      { id: 243, title: '2026 U16 JPOL Elite', division: 'U-16 Elite', age: 'u16' },
      { id: 245, title: '2026 U16 Combined', division: 'U-16 Combined', age: 'u16' },
      { id: 248, title: '2026 Region 8: South U16 JPOL', division: 'U-16 Region 8, South', age: 'u16' },
      { id: 242, title: '2026 U19 JPOL Elite', division: 'U-19 Elite', age: 'u19' },
      { id: 246, title: '2026 U19 Combined', division: 'U-19 Combined', age: 'u19' },
      { id: 247, title: '2026 Region 8: South U19 JPOL', division: 'U-19 Region 8, South', age: 'u19' },
    ],
  },
  {
    ...JPIL,
    id: 'jpil-2027',
    name: '2027 Junior Premier Indoor League',
    start: '2026-12-19',
    end: '2027-02-13',
    competitions: [
      { id: 251, title: '2027 U16 JPIL Elite', division: 'U-16', age: 'u16' },
      { id: 250, title: '2027 U19 JPIL Elite', division: 'U-19', age: 'u19' },
    ],
  },
];

/** A league's season as the rating reads it. */
export const jphRatedEvent = (e: JphEditionConfig): RatedEvent => ({
  id: e.id,
  source: 'ranking',
  role: e.series === 'jpil' ? 'indoor' : 'showcase',
  divisions: Object.fromEntries(e.competitions.map((c) => [c.division, c.age])),
  separateDivisions: true,
  // JPIL is Elite alone, so it has no flights.
  ...(e.series === 'jpol' ? { topFlights: e.competitions.map((c) => c.division).filter((d) => d.endsWith(' Elite')) } : {}),
});

/** The leagues as the rating reads them (src/domain/club-rating/rated-events.ts). */
export const JPH_RATED_EVENTS: readonly RatedEvent[] = JPH_EDITIONS.map(jphRatedEvent);
