/**
 * The map's projection (src/domain/club-rating/us-projection.ts, DESIGN §78): towns fall where d3's `geoAlbersUsa` at the
 * scale of public/maps/us-states.svg puts them, and a distance is the great circle's.
 */

import { describe, expect, it } from 'vitest';

import { milesBetween, project, US_MAP, type LonLat } from '../../../src/domain/club-rating/us-projection';

const SPRING_CITY: LonLat = [-75.546471, 40.176898];
const HOUSTON: LonLat = [-95.388806, 29.785743];
const MIAMI: LonLat = [-80.208615, 25.775163];
const NORTHBROOK: LonLat = [-87.835162, 42.128745];
const ATLANTA: LonLat = [-84.422675, 33.762909];

describe('a town on the map', () => {
  it.each([
    ['Spring City, Pa.', SPRING_CITY, 846.7, 233.5],
    ['Houston', HOUSTON, 510, 508.7],
    ['Miami', MIAMI, 822.3, 572.3],
    ['Northbrook, Ill.', NORTHBROOK, 634.3, 220.7],
    ['Atlanta', ATLANTA, 714.3, 404.9],
  ])('%s is where the map’s own projection puts it', (_, at, x, y) => {
    const [px, py] = project(at);
    expect(Math.abs(px - x)).toBeLessThan(0.1);
    expect(Math.abs(py - y)).toBeLessThan(0.1);
  });

  it('is on the map from corner to corner of the lower 48', () => {
    for (const corner of [[-124.7, 48.4], [-67, 44.8], [-81.8, 24.5], [-117.1, 32.5]] as const) {
      const [x, y] = project(corner);
      expect(x > 0 && x < US_MAP.width && y > 0 && y < US_MAP.height, corner.join(', ')).toBe(true);
    }
  });

  it('is refused outside them: an Alaskan or Hawaiian town, or a latitude given first', () => {
    for (const at of [[-149.9, 61.2], [-157.9, 21.3], [40.2, -75.5]] as const) expect(() => project(at), at.join(', ')).toThrow(/lower 48/);
  });
});

describe('the miles between two towns', () => {
  it('are the great circle’s, the same both ways, and none from a town to itself', () => {
    expect(milesBetween(MIAMI, HOUSTON)).toBeCloseTo(milesBetween(HOUSTON, MIAMI), 9);
    // A degree of latitude is 69.1 miles on a globe of the earth's mean size.
    expect(milesBetween([-90, 35], [-90, 36])).toBeCloseTo(69.09, 1);
    expect(milesBetween([-90, 40], [-91, 40])).toBeCloseTo(69.09 * Math.cos((40 * Math.PI) / 180), 1);
    expect(milesBetween(ATLANTA, ATLANTA)).toBe(0);
  });
});
