/**
 * What /rankings shows (data/field-hockey/club-rankings.json, DESIGN §78) against the files it is made of: the season's
 * rating file and the one before, the national club registry and the clubs' places. That it equals a rebuild, its overall
 * places and their ranges included, is club-rating-file.test.ts's to say, on the draws that test makes.
 */

import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { ClubPlacesFileSchema } from '../../src/domain/club-rating/club-places-schema';
import { RATING_AGES, type RatingAge } from '../../src/domain/club-rating/rated-event';
import { milesBetween, project } from '../../src/domain/club-rating/us-projection';
import { CANADA, PROVINCE_NAMES } from '../../src/core/us-states';
import { DEFAULT_BUILD, rateSeason } from '../../src/ingest/club-rating/build';
import { readRatedGames } from '../../src/ingest/club-rating/games';
import { readIdentity } from '../../src/ingest/club-rating/identity';
import { countOverall, MIN_OVERALL_PLACES, PLACES_FILE, rankingsText, takesOver } from '../../src/ingest/club-rating/rankings';
import { RatingFileSchema, type RatingFile } from '../../src/ingest/club-rating/rating-schema';
import { CLUB_RANKINGS_FILE, readClubRankings } from '../../src/store/tournaments/club-rankings';
import { REPO } from '../support/helpers';

const rankings = readClubRankings(REPO);
const { clubs, waiting } = rankings;
const everyone = [...clubs, ...waiting];
const read = (file: string) => readFileSync(path.join(REPO, file), 'utf8');
const seasonFile = (season: string): RatingFile => RatingFileSchema.parse(JSON.parse(read(`data/field-hockey/club-rating/${season}.json`)));
const [now, last] = [seasonFile(rankings.season), seasonFile(rankings.lastSeason)];
const registry = new Map(readIdentity(REPO).clubs.map((c) => [c.slug, c]));
const places = ClubPlacesFileSchema.parse(JSON.parse(read(PLACES_FILE)));
const spots = new Map(places.clubs.map((c) => [c.slug, c]));

const rankedAt = (f: RatingFile, age: RatingAge) => new Map(f.ages[age].clubs.map((c) => [c.club, c]));
const rankedIn = (f: RatingFile) => new Set(RATING_AGES.flatMap((age) => f.ages[age].clubs.map((c) => c.club)));

describe('the club rankings', () => {
  it('are of the season’s file, a line a club, under 700 bytes each', () => {
    expect(rankings).toMatchObject({ season: now.season, lastSeason: now.priorSeason, asOf: now.asOf, championships: now.championships, minGames: now.method.minGames });
    expect(read(CLUB_RANKINGS_FILE)).toBe(rankingsText(rankings));
    // The page holds every line (docs/operations/budgets.md): ranked clubs' are the longest, some 490 bytes.
    expect(statSync(path.join(REPO, CLUB_RANKINGS_FILE)).size / everyone.length).toBeLessThan(700);
  });

  it('list every club ranked at an age group, under the registry’s name', () => {
    expect(new Set(clubs.map((c) => c.slug))).toEqual(rankedIn(now));
    for (const c of clubs) expect(c.name, c.slug).toBe(registry.get(c.slug)!.name);
  });

  it('give each age group’s rank, range, goals and events as the season’s file does, and last season’s rank as its does', () => {
    for (const age of RATING_AGES) {
      const [these, those] = [rankedAt(now, age), rankedAt(last, age)];
      expect([rankings.counts[age], rankings.lastCounts[age]]).toEqual([these.size, those.size]);
      for (const c of clubs) {
        const r = these.get(c.slug);
        const expected = r && { rank: r.rank, range: r.range, goals: r.rating, events: r.events.length };
        expect(c.views[age], `${c.slug} ${age}`).toEqual(expected);
      }
      // Ranked there this season or not.
      for (const c of everyone) expect(c.last[age], `${c.slug} ${age}`).toBe(those.get(c.slug)?.rank);
    }
  });

  it('place a club overall by two age groups and at high school ages by both, unless it has only played indoors', () => {
    for (const c of clubs) {
      const outdoors = !c.kinds.includes('indoor-only');
      const ages = RATING_AGES.filter((age) => c.views[age]);
      expect(c.views.overall !== undefined, c.slug).toBe(outdoors && ages.length >= 2);
      expect(c.views.hs !== undefined, c.slug).toBe(outdoors && c.views.u16 !== undefined && c.views.u19 !== undefined);
    }
    // Placed clubs first, in order; then the rest.
    const overall = clubs.map((c) => c.views.overall?.rank);
    expect(overall).toEqual(clubs.map((_, i) => (i < rankings.counts.overall ? i + 1 : undefined)));
  });

  it('say of an age group a club is not ranked in whether it has played there, as the seasons’ files list who has', () => {
    const seen = (f: RatingFile, age: RatingAge) => [...f.ages[age].clubs, ...f.ages[age].unranked].map((c) => c.club);
    for (const age of RATING_AGES) {
      const played = new Set([...seen(now, age), ...seen(last, age)]);
      for (const c of clubs) {
        const expected = c.views[age] ? undefined : played.has(c.slug) ? 'not-yet' : 'no-games';
        expect(c.absent[age], `${c.slug} ${age}`).toBe(expected);
      }
    }
  });

  it('carry the rating’s flags for the West and for 7v7 games, and say which clubs are Canada’s', () => {
    for (const c of clubs) {
      const flags = RATING_AGES.flatMap((age) => (rankedAt(now, age).get(c.slug)?.flags ?? []).map((flag) => (flag === '7v7' ? `7v7-${age}` : flag)));
      const canada = registry.get(c.slug)!.state === CANADA;
      expect(c.notes.includes('canada'), c.slug).toBe(canada);
      expect(c.find.includes(CANADA), c.slug).toBe(canada);
      expect(c.notes.filter((note) => note !== 'canada'), c.slug).toEqual([...new Set(flags)].filter((f) => f === 'west' || f.startsWith('7v7')).sort((a, b) => Number(b === 'west') - Number(a === 'west')));
    }
  });

  it('put each club where club-places.json does, and one with no spot in its state', () => {
    for (const c of everyone) {
      const spot = spots.get(c.slug);
      // The registry has a Canadian club's country, not its province: without a spot, no state is known.
      const own = registry.get(c.slug)!.state ?? null;
      expect(c.state, c.slug).toBe(spot?.state ?? (own === CANADA ? null : own));
      if (!spot) {
        expect([c.at, c.precision], c.slug).toEqual([null, c.state === null ? 'none' : 'state']);
        continue;
      }
      expect(c.precision, c.slug).toBe(spot.precision);
      expect(Math.hypot(...project(spot.lonlat).map((x, i) => x - c.at![i]!)), c.slug).toBeLessThan(0.08);
      if (!c.also) expect(c.place, c.slug).toBe(spot.place);
    }
    expect(everyone.filter((c) => c.at === null).map((c) => c.slug).sort()).toEqual(places.unplaced.map((c) => c.slug));
  });

  it('rank Canada’s clubs in the one list with the states’, each in its province, and England’s touring squad in none (§79)', () => {
    const canadian = everyone.filter((c) => registry.get(c.slug)!.state === CANADA);
    expect(canadian.length).toBeGreaterThan(0);
    for (const c of canadian) {
      if (spots.has(c.slug)) expect(Object.keys(PROVINCE_NAMES), c.slug).toContain(c.state);
      else expect([c.state, c.place], c.slug).toEqual([null, registry.get(c.slug)!.region ?? CANADA]);
    }
    expect(everyone.filter((c) => c.state !== null && c.state in PROVINCE_NAMES)).toEqual(canadian.filter((c) => spots.has(c.slug)));
    expect(everyone.map((c) => c.slug)).not.toContain('red-lions');
  });

  it('put a joint squad at a spot for each of its clubs, and find it by their names', () => {
    const squads = everyone.filter((c) => registry.get(c.slug)!.joint?.together).sort((a, b) => (a.slug < b.slug ? -1 : 1));
    expect(squads.map((c) => [c.slug, c.place, (c.also ?? []).map((m) => [m.slug, m.name, m.place])])).toEqual([
      ['alpha-empower', 'Alpha and Empower, Ellicott City, Md., and Newark, Del.', [['empower-fha', 'Empower', 'Newark, Del.']]],
    ]);
    for (const c of everyone.filter((x) => x.also)) {
      expect(squads).toContain(c);
      // Every club of the squad is at the squad's own spot or at one of the others.
      const towns = registry.get(c.slug)!.joint!.members.map((slug) => spots.get(slug)!);
      const own = spots.get(c.slug)!;
      expect(towns.filter((t) => milesBetween(t.lonlat, own.lonlat) > 1).map((t) => t.slug), c.slug).toEqual(c.also!.map((m) => m.slug));
      expect(towns.length, c.slug).toBe(c.also!.length + 1);
    }
    const words = squads.find((c) => c.slug === 'alpha-empower')!;
    const found = [words.name, ...words.find].join(' ').toLowerCase();
    for (const asked of ['alpha', 'empower', 'alpha hockey', 'empower fha']) expect(found).toContain(asked);
  });

  it('list RUSH, VCRD and their joint squad RUSH Devils as three clubs, each in one town with its own places (§52.2)', () => {
    const [devils, rush, vcrd] = ['rush-devils', 'rush', 'vcrd'].map((slug) => everyone.find((c) => c.slug === slug)!);
    expect([devils, rush, vcrd].map((c) => [c!.name, c!.place, c!.also])).toEqual([
      ['RUSH Devils', 'Encinitas, Calif.', undefined],
      ['RUSH', 'Encinitas, Calif.', undefined],
      ['VCRD', 'Moorpark, Calif.', undefined],
    ]);
    const words = (c: typeof devils) => [c!.name, ...c!.find].join(' ').toLowerCase();
    expect(words(devils)).not.toMatch(/vcrd|ventura/);
    expect(words(rush)).not.toContain('devils');
    for (const asked of ['vcrd', 'ventura', 'red devils']) expect(words(vcrd)).toContain(asked);
    if (rankings.lastSeason === '2025-26') {
      expect(vcrd!.last.u16).toBeUndefined();
      for (const age of ['u16', 'u19'] as const) expect(devils!.last[age], age).toBeLessThan(rush!.last[age]!);
    }
  });

  it('name each club’s nearest neighbour in the file, by every town of a joint squad', () => {
    const townsOf = (slug: string) => {
      const { joint } = registry.get(slug)!;
      return [slug, ...(joint?.together ? joint.members : [])].filter((s) => spots.has(s)).map((s) => spots.get(s)!.lonlat);
    };
    const apart = (a: string, b: string) => Math.min(...townsOf(a).flatMap((x) => townsOf(b).map((y) => milesBetween(x, y))));
    for (const c of everyone.filter((x) => spots.has(x.slug))) {
      const miles = Math.min(...everyone.filter((o) => o !== c).map((o) => apart(c.slug, o.slug)));
      expect(apart(c.slug, c.near!.slug), c.slug).toBe(miles);
      expect(c.near!.miles, c.slug).toBe(Math.round(miles));
    }
    // A squad's second town counts as its first does.
    expect(everyone.some((c) => c.near && milesBetween(spots.get(c.slug)!.lonlat, spots.get(c.near.slug)!.lonlat) > c.near.miles + 1)).toBe(true);
  });

  it('keep every club ranked last season that is not yet ranked this one, with where it stood and no place now', () => {
    expect(new Set(everyone.map((c) => c.slug))).toEqual(new Set([...rankedIn(now), ...rankedIn(last)]));
    for (const c of waiting) {
      expect(rankedIn(now).has(c.slug), c.slug).toBe(false);
      expect(c.name).toBe(registry.get(c.slug)!.name);
      expect(c, c.slug).not.toHaveProperty('views');
      expect(c.last.hs === undefined, c.slug).toBe(c.last.u16 === undefined || c.last.u19 === undefined || c.last.overall === undefined);
      // Open-division and co-ed games are no part of the four a rank takes, but the page may not say it has played none.
      const seen = RATING_AGES.flatMap((age) => now.ages[age].unranked.filter((u) => u.club === c.slug));
      expect(c.games, c.slug).toBe(Math.max(0, ...seen.map((u) => u.games + u.smallGames)));
      expect(c.uncounted === true || c.games > 0, c.slug).toBe(seen.length > 0);
    }
    // Best overall place first, then those that had none.
    const overall = waiting.map((c) => c.last.overall ?? Infinity);
    expect(overall).toEqual([...overall].sort((a, b) => (a === b ? 0 : a - b)));
  });

  it('write the map’s name short, and find a club by the names that are not its own', () => {
    const by = new Map(clubs.map((c) => [c.slug, c]));
    expect(['mayhem', 'next-level-pa', 'next-level-md', 'rye-fha', 'atlanta-fhc', 'philly-hockey-club'].map((slug) => by.get(slug)!.short)).toEqual([
      'Mayhem',
      'Next Level (PA)',
      'Next Level',
      'Rye',
      'Atlanta',
      'Philly Hockey Club',
    ]);
    expect(by.get('sf-hawks')!.find).toContain('San Francisco Hawks');
    for (const c of clubs) expect(c.find, c.slug).not.toContain(c.name);
  });
});

describe('the season the rankings are of', () => {
  it('gives way to the next once that one has a list, and to an earlier one never', () => {
    expect(rankings.counts.overall).toBeGreaterThanOrEqual(MIN_OVERALL_PLACES);
    expect(takesOver('2027-28', MIN_OVERALL_PLACES - 1, '2026-27')).toBe(false);
    expect(takesOver('2027-28', MIN_OVERALL_PLACES, '2026-27')).toBe(true);
    // A correction to a game of the season shown.
    expect(takesOver('2026-27', 3, '2026-27')).toBe(true);
    expect(takesOver('2025-26', 154, '2026-27')).toBe(false);
  });

  it('has no list after its first small events', () => {
    const games = readRatedGames(REPO).filter((g) => g.date <= `${rankings.season.slice(0, 4)}-10-04`);
    const rated = rateSeason(games, readIdentity(REPO), { ...DEFAULT_BUILD, draws: 1, season: rankings.season });
    expect(countOverall(rated, games, readIdentity(REPO))).toBeLessThan(MIN_OVERALL_PLACES);
  });
});
