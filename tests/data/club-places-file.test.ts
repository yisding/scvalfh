/**
 * Where the ranked clubs are (data/field-hockey/club-places.json, DESIGN §78): every club ranked this season or last, and
 * each club of a joint squad among them, has a spot or a reason it has none; its printed place agrees with the registry's
 * or says why not; a town rests on a page's words or, for the few no page names, on the owner's; and each spot is in the
 * state the club is counted in, by the shapes of the map it is drawn on (public/maps/us-states.svg).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { ClubPlacesFileSchema } from '../../src/domain/club-rating/club-places-schema';
import { RATING_AGES } from '../../src/domain/club-rating/rated-event';
import { project } from '../../src/domain/club-rating/us-projection';
import { CANADA, PROVINCE_NAMES, US_STATE_NAMES } from '../../src/core/us-states';
import { readIdentity } from '../../src/ingest/club-rating/identity';
import { RatingFileSchema } from '../../src/ingest/club-rating/rating-schema';
import { PLACES_FILE } from '../../src/ingest/club-rating/rankings';
import { MAP_STATES } from '../../src/site/features/tournaments/rankings/us-states';
import { readClubRankings } from '../../src/store/tournaments/club-rankings';
import { REPO } from '../support/helpers';

const text = readFileSync(path.join(REPO, PLACES_FILE), 'utf8');
const { clubs, unplaced } = ClubPlacesFileSchema.parse(JSON.parse(text));
const registry = new Map(readIdentity(REPO).clubs.map((c) => [c.slug, c]));
const stateOf = (c: (typeof clubs)[number]) => c.state ?? registry.get(c.slug)!.state;

/** The clubs ranked at an age group in a season's file. */
const ranked = (season: string) => {
  const { ages } = RatingFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey/club-rating', `${season}.json`), 'utf8')));
  return RATING_AGES.flatMap((age) => ages[age].clubs.map((c) => c.club));
};

type Point = readonly [x: number, y: number];

/** Each state's and province's outline on the map: its rings, whose paths are straight lines between absolute points. */
const outlines = new Map(
  [...readFileSync(path.join(REPO, 'public/maps/us-states.svg'), 'utf8').matchAll(/<path id="([A-Z]{2})" d="([^"]+)"/g)].map(([, state, d]) => {
    expect(d, state).toMatch(/^(?:M[\d.,L-]+Z)+$/);
    return [state!, d!.split('Z').filter(Boolean).map((ring) => ring.slice(1).split('L').map((p) => p.split(',').map(Number) as unknown as Point))];
  }),
);

/** Whether a point is inside a state's outline: a line from it crosses the rings an odd number of times. */
function isInside([x, y]: Point, rings: readonly Point[][]): boolean {
  let inside = false;
  for (const ring of rings) {
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length]!;
      if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) inside = !inside;
    });
  }
  return inside;
}

/** How far a point is from the nearest outline, in map units: some 3 miles each. */
function offCoast([x, y]: Point): number {
  let least = Infinity;
  for (const ring of [...outlines.values()].flat()) {
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length]!;
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      least = Math.min(least, Math.hypot(ax + dx * t - x, ay + dy * t - y));
    });
  }
  return least;
}

describe('the clubs’ places', () => {
  it('cover every club ranked this season or last, and each club of a joint squad ranked as one', () => {
    const known = new Set([...clubs, ...unplaced].map((c) => c.slug));
    const { season, lastSeason } = readClubRankings(REPO);
    const lines = [...new Set([lastSeason, season].flatMap(ranked))];
    const missing = lines.flatMap((slug) => [slug, ...(registry.get(slug)!.joint?.members ?? [])]).filter((slug) => !known.has(slug));
    expect(
      missing,
      `add each to ${PLACES_FILE}: under "clubs" with its town as a page of its own prints it, that page's words and the town's longitude and latitude; or under "unplaced", with why no page says. Then run pnpm build-club-rating`,
    ).toEqual([]);
  });

  it('are of clubs of the registry, whose state each has', () => {
    for (const c of [...clubs, ...unplaced]) expect(registry.has(c.slug), c.slug).toBe(true);
    for (const c of clubs) expect(Object.keys({ ...US_STATE_NAMES, ...PROVINCE_NAMES }), c.slug).toContain(stateOf(c));
  });

  it('print the registry’s region, or a note says why not; a state of their own differs from the registry’s, and says why', () => {
    for (const c of clubs) {
      const club = registry.get(c.slug)!;
      if (club.region !== undefined && c.place !== club.region) expect(c.note, `${c.slug}: ${c.place}, where the registry has ${club.region}`).toBeTruthy();
      if (c.state === undefined) continue;
      expect(c.state, c.slug).not.toBe(club.state);
      // A province needs none: it is in the country the registry has.
      expect(club.state === CANADA, c.slug).toBe(c.state in PROVINCE_NAMES);
      if (club.state !== CANADA) expect(c.note, c.slug).toBeTruthy();
    }
    // A club whose town the registry knows has a spot.
    for (const { slug } of unplaced) expect(registry.get(slug)!.region ?? '', slug).not.toContain(',');
  });

  it('are a town and its state where the spot is a town’s, the state always written the same way', () => {
    const written = new Map<string, string>();
    for (const c of clubs.filter((x) => x.precision === 'town')) {
      expect(c.place, c.slug).toMatch(/^[A-Z][A-Za-z.' -]+(?:, [A-Z][a-z]+ County)?, [A-Z][A-Za-z. ]+$/);
      const state = c.place.split(', ').at(-1)!;
      expect(written.get(state) ?? stateOf(c), `${c.slug}: ${state}`).toBe(stateOf(c));
      written.set(state, stateOf(c)!);
    }
    expect(new Set(written.values()).size).toBe(written.size);
  });

  it('are an area’s words where no page gives the town to rest on: never one town, and a note says which town the spot is', () => {
    const towns = new Set(clubs.filter((c) => c.precision === 'town').map((c) => c.place));
    for (const c of clubs.filter((x) => x.precision === 'area')) {
      expect(c.place, `${c.slug}: name the area, as "Carroll County, Md."`).toMatch(/\b[Cc]ount(?:y|ies)\b|\band\b|^South|^Long Island|^Hampton Roads|^Hudson Valley|^Halton/);
      expect(towns.has(c.place), c.slug).toBe(false);
      expect(c.note, c.slug).toMatch(/\bspot is\b/);
    }
  });

  it('rest on words that name the town, or a note says what they show', () => {
    const plain = (s: string) => s.toLowerCase().replace(/\bmt\b\.?/g, 'mount').replace(/[^a-z0-9]+/g, ' ');
    for (const c of clubs.filter((x) => x.precision === 'town')) {
      if (!('quote' in c.source)) continue;
      if (!plain(c.source.quote).includes(plain(c.place.split(',')[0]!))) expect(c.note, `${c.slug}: ${c.source.quote}`).toBeTruthy();
    }
  });

  it('rest on the owner’s word for the eight towns and two areas no page read names, each with a note that says so', () => {
    const given = clubs.filter((c) => 'owner' in c.source);
    // A page that names the town replaces the owner's word: then the club leaves this list.
    expect(given.map((c) => c.slug)).toEqual(['beastie', 'dragonrunners', 'goa-reds', 'kings', 'la-tigers', 'oklahoma-fhc', 'owego', 'pa-accelerated', 'rapid-fire-elite', 'rise-up']);
    for (const c of given) expect(c.note, c.slug).toMatch(/^The owner’s word\b/);
    // Instagram refuses programs, so an address there is what the owner gave, never a page read.
    for (const c of clubs) if ('url' in c.source) expect(c.source.url, c.slug).not.toContain('instagram.com');
    const row = { ...given[0]!, source: { owner: '2026-12-25', link: 'https://www.instagram.com/p/x/?igsh=y' } };
    const file = { checkedOn: '2026-12-25', sources: [{ url: 'https://a.com/', what: 'a' }], unplaced: [] };
    expect(ClubPlacesFileSchema.safeParse({ ...file, clubs: [row] }).success).toBe(false);
    expect(ClubPlacesFileSchema.safeParse({ ...file, clubs: [{ ...given[0]!, note: undefined }] }).success).toBe(false);
    expect(ClubPlacesFileSchema.safeParse({ ...file, clubs: [given[0]] }).success).toBe(true);
  });

  it('put five clubs in Moorpark, and leave two of no known town without a spot', () => {
    expect(clubs.filter((c) => c.place === 'Moorpark, Calif.').map((c) => c.slug)).toEqual(['bulldogs', 'dragonrunners', 'kings', 'la-tigers', 'vcrd']);
    expect(unplaced.map((c) => c.slug)).toEqual(['banana-devils', 'bearcats']);
  });

  it('have each spot in the state or province the club is counted in, or by a hair off its simplified coast', () => {
    expect([...outlines.keys()].sort()).toEqual([...Object.keys(US_STATE_NAMES), ...Object.keys(PROVINCE_NAMES)].sort());
    const off = clubs.filter((c) => {
      const spot = project(c.lonlat);
      const inside = [...outlines].filter(([, rings]) => isInside(spot, rings)).map(([state]) => state);
      expect(inside.every((s) => s === stateOf(c)), `${c.slug} (${stateOf(c)}) is drawn in ${inside.join(', ')}`).toBe(true);
      return inside.length === 0;
    });
    // Farther out is in the water: the Gazetteer's middle of a city on the coast takes in its part of the sea.
    for (const c of off) expect(offCoast(project(c.lonlat)), `${c.slug}: take the middle of the town on land`).toBeLessThan(0.2);
    expect(off.length).toBeLessThanOrEqual(12);
  });

  it('hold no email address, phone number or link to a person’s page', () => {
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.\w/);
    expect(text).not.toMatch(/\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/);
    expect(text).not.toMatch(/\/(?:staff|coaches|roster|players?)\b/);
  });

  it('are on a map whose states’ frames and names are their outlines’ own', () => {
    expect(Object.keys(MAP_STATES).sort()).toEqual([...outlines.keys()].sort());
    for (const [code, { box, label }] of Object.entries(MAP_STATES)) {
      const points = outlines.get(code)!.flat();
      const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
      const own = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      // Ontario is shown by its south alone, where its clubs are (§79).
      if (code === 'ON') box.forEach((x, i) => expect(i < 2 ? x - own[i]! : own[i]! - x, `${code} ${i}`).toBeGreaterThan(-0.15));
      else box.forEach((x, i) => expect(Math.abs(x - own[i]!), `${code} ${i}: ${x}, not ${own[i]}`).toBeLessThan(0.15));
      expect(isInside(label as Point, outlines.get(code)!), `${code}'s name`).toBe(true);
    }
  });
});
