/**
 * Where a town falls on the map of /rankings (DESIGN §78), and how far one is from another. The map is
 * public/maps/us-states.svg, whose shapes were drawn by Albers' equal-area conic with standard parallels 29.5 and 45.5,
 * scaled and centred as d3's `geoAlbersUsa().scale(1300).translate([487.5, 305])` does the lower 48 states. Alaska and
 * Hawaii are drawn there as insets, by projections of their own, so a point in either is refused. The south of
 * Canada is above the states, drawn by the same conic (§79).
 */

/** Longitude, then latitude, in degrees: east and north positive. */
export type LonLat = readonly [lon: number, lat: number];

/** Where a spot may be, in the map's own units: the lower 48 are drawn in 975 by 610 of them, and British Columbia reaches up to `top`. */
export const US_MAP = { width: 975, height: 610, top: -74 } as const;

const RAD = Math.PI / 180;
const SCALE = 1300;
const CENTRE = [487.5, 305] as const;

const SIN_SOUTH = Math.sin(29.5 * RAD);
const N = (SIN_SOUTH + Math.sin(45.5 * RAD)) / 2;
const C = 1 + SIN_SOUTH * (2 * N - SIN_SOUTH);

/** The conic about the meridian 96° W, in radii of the globe, y growing southward as the map's does; `lon` is measured from that meridian. */
function conic(lon: number, lat: number): [number, number] {
  const r = Math.sqrt(C - 2 * N * Math.sin(lat * RAD)) / N;
  return [r * Math.sin(lon * RAD * N), r * Math.cos(lon * RAD * N)];
}

/** What sits at the middle of the map. */
const MIDDLE = conic(-0.6, 38.7);

/**
 * Where a club may be: from Vancouver Island to West Quoddy Head, and from Key West to the 52nd parallel, where Canada is cut.
 * It refuses a latitude given first, a longitude without its minus, Alaska and Hawaii; and Canada's Atlantic coast, which is
 * drawn past the frame the page shows (RankingsMap.tsx).
 */
export const onMap = ([lon, lat]: LonLat): boolean => lon > -129 && lon < -66.5 && lat > 24 && lat < 52;

/** A point's x and y on the map, in its own units. Throws on one that is not on it. */
export function project(at: LonLat): [x: number, y: number] {
  if (!onMap(at)) throw new Error(`us-projection: ${at.join(', ')} is not in the lower 48 states or the south of Canada`);
  const [x, y] = conic(at[0] + 96, at[1]);
  return [CENTRE[0] + SCALE * (x - MIDDLE[0]), CENTRE[1] + SCALE * (y - MIDDLE[1])];
}

/** The earth's mean diameter, in miles. */
const DIAMETER = 7917.6;

/** The great-circle distance between two points, in miles. */
export function milesBetween(a: LonLat, b: LonLat): number {
  const half = (x: number) => Math.sin((x * RAD) / 2) ** 2;
  return DIAMETER * Math.asin(Math.sqrt(half(b[1] - a[1]) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * half(b[0] - a[0])));
}
