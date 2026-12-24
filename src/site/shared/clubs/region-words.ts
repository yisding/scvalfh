/**
 * How a page says where a club is based.
 */

import { listWords } from '../../../core/words';
import type { ClubRegion } from '../../../domain/clubs/clubs-schema';

/**
 * A region's heading, and how a sentence says a club is based there: "in San Francisco", "on the
 * Peninsula". The order is CLUB_REGIONS'.
 */
export const REGION_WORDS: Record<ClubRegion, { label: string; prep: 'in' | 'on'; place: string }> = {
  'san-francisco': { label: 'San Francisco', prep: 'in', place: 'San Francisco' },
  peninsula: { label: 'Peninsula', prep: 'on', place: 'the Peninsula' },
  'south-bay': { label: 'South Bay', prep: 'in', place: 'the South Bay' },
  'east-bay': { label: 'East Bay', prep: 'in', place: 'the East Bay' },
  marin: { label: 'Marin', prep: 'in', place: 'Marin' },
  'central-coast': { label: 'Central Coast', prep: 'on', place: 'the Central Coast' },
  // Not searched (SEARCHED_REGIONS): D-City (Davis) and Roseville FHC, met near the EAL teams' schools.
  // "Sacramento" alone would read as the city.
  sacramento: { label: 'Sacramento area', prep: 'in', place: 'the Sacramento area' },
  // Not searched (SEARCHED_REGIONS): Chico Hotshots, met near the EAL teams' schools.
  'north-state': { label: 'North State', prep: 'in', place: 'the North State' },
  // The Southern California areas of the 2026-10-06 sweep, each searched (SEARCHED_REGIONS).
  ventura: { label: 'Ventura County', prep: 'in', place: 'Ventura County' },
  'los-angeles': { label: 'Los Angeles', prep: 'in', place: 'Los Angeles' },
  'orange-county': { label: 'Orange County', prep: 'in', place: 'Orange County' },
  'inland-empire': { label: 'Inland Empire', prep: 'in', place: 'the Inland Empire' },
  'san-diego': { label: 'San Diego', prep: 'in', place: 'San Diego' },
  // Never searched (SEARCHED_REGIONS), so never in a "no club based …" sentence.
  elsewhere: { label: 'Elsewhere', prep: 'in', place: 'other places' },
};

/**
 * "on the Peninsula or the Central Coast", "in the East Bay or on the Central Coast": the
 * preposition is repeated only where it changes.
 */
export function basedWords(regions: readonly ClubRegion[]): string {
  return listWords(
    regions.map((r, i) => {
      const w = REGION_WORDS[r];
      return i > 0 && REGION_WORDS[regions[i - 1]].prep === w.prep ? w.place : `${w.prep} ${w.place}`;
    }),
    'or',
  );
}
