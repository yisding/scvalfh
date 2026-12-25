/**
 * How /rankings' file is made (src/ingest/club-rating/rankings.ts, DESIGN §78, §79), on made-up clubs and games: what the
 * real file has no case of today, such as a club with open-division games alone, or one whose province nobody gave.
 */

import { describe, expect, it } from 'vitest';

import { ClubPlacesFileSchema } from '../../../src/domain/club-rating/club-places-schema';
import type { RankingsClub, WaitingClub } from '../../../src/domain/club-rating/rankings-schema';
import { NationalClubsFileSchema } from '../../../src/domain/tournaments/national-clubs-schema';
import { DEFAULT_BUILD, rateSeason } from '../../../src/ingest/club-rating/build';
import type { RatedGame } from '../../../src/ingest/club-rating/games';
import { buildRankings } from '../../../src/ingest/club-rating/rankings';

const EMPTY_REGISTRY = { checkedOn: '2026-12-25', sources: [{ url: 'https://example.org/', what: 'made up' }], teams: [], events: {} };
const EMPTY_PLACES = { checkedOn: '2026-12-25', sources: [{ url: 'https://example.org/', what: 'made up' }], unplaced: [] };

type Registered = Record<string, unknown> & { slug: string };
const registered = (slug: string, over: object = {}): Registered => ({ slug, name: `${slug[0]!.toUpperCase()}${slug.slice(1)}`, match: [slug], state: 'PA', ...over });

/** Six clubs that play at every age group, each in a town of its own. */
const SIX = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
const TOWNS: Record<string, [string, number, number]> = {
  alpha: ['Erie, Pa.', -80.08, 42.12],
  bravo: ['Pittsburgh, Pa.', -79.98, 40.44],
  charlie: ['Harrisburg, Pa.', -76.88, 40.27],
  delta: ['Lancaster, Pa.', -76.3, 40.04],
  echo: ['York, Pa.', -76.73, 39.96],
  foxtrot: ['Reading, Pa.', -75.93, 40.34],
};
const spot = (slug: string, [place, lon, lat] = TOWNS[slug]!, over: object = {}) => ({
  slug,
  place,
  lonlat: [lon, lat],
  precision: 'town',
  source: { url: 'https://example.org/', quote: place },
  ...over,
});

const game = (season: string, age: RatedGame['age'], a: string, b: string, over: Partial<RatedGame> = {}): RatedGame => ({
  event: `${season}-${age}`,
  role: 'showcase',
  season,
  age,
  date: `${season.slice(0, 4)}-11-20`,
  teams: [a, b],
  score: [2, 1],
  ...over,
});
/** Each of `clubs` against each other at an age group. */
const round = (season: string, age: RatedGame['age'], clubs: readonly string[]) => clubs.flatMap((a, i) => clubs.slice(i + 1).map((b) => game(season, age, a, b)));

/** Last season and this one, the six clubs playing in both, with what a test adds. */
function made({ clubs = [], spots = [], games = [], drop = [] }: { clubs?: Registered[]; spots?: object[]; games?: RatedGame[]; drop?: string[] } = {}) {
  const identity = NationalClubsFileSchema.parse({ ...EMPTY_REGISTRY, clubs: [...SIX.map((slug) => registered(slug)), ...clubs] });
  const places = ClubPlacesFileSchema.parse({ ...EMPTY_PLACES, clubs: [...SIX.filter((s) => !drop.includes(s)).map((s) => spot(s)), ...spots].sort((a, b) => ((a as Registered).slug < (b as Registered).slug ? -1 : 1)) });
  const all = [...(['2025-26', '2026-27'] as const).flatMap((season) => (['u14', 'u16', 'u19'] as const).flatMap((age) => round(season, age, SIX))), ...games];
  const rankings = buildRankings(rateSeason(all, identity, { ...DEFAULT_BUILD, draws: 5, season: '2026-27' }), all, identity, places);
  const find = <T extends RankingsClub | WaitingClub>(list: readonly T[], slug: string) => list.find((c) => c.slug === slug)!;
  return { rankings, ranked: (slug: string) => find(rankings.clubs, slug), waiting: (slug: string) => find(rankings.waiting, slug) };
}

/** A club ranked last season at U-16. */
const lastSeason = (slug: string) => SIX.map((other) => game('2025-26', 'u16', slug, other));
const VANCOUVER = spot('golf', ['Vancouver, British Columbia', -123.11, 49.26], { state: 'BC' });

describe('the rankings file', () => {
  it('has each club’s places, its state and town, and the nearest other club', () => {
    const { rankings, ranked } = made();
    expect(rankings.counts).toEqual({ overall: 6, hs: 6, u14: 6, u16: 6, u19: 6 });
    expect(rankings.waiting).toEqual([]);
    expect(ranked('delta')).toMatchObject({ state: 'PA', place: 'Lancaster, Pa.', precision: 'town', kinds: [], notes: [], absent: {}, near: { slug: 'echo' } });
    // The first of a pair always wins by one, so their order is the alphabet's.
    expect(rankings.clubs.map((c) => c.slug)).toEqual(SIX);
    for (const c of rankings.clubs) expect(c.views.overall!.range[0] <= c.views.overall!.rank && c.views.overall!.rank <= c.views.overall!.range[1], c.slug).toBe(true);
  });

  it('ranks a Canadian club in its province, with a note, and one from farther away nowhere', () => {
    const at = (slug: string) => round('2026-27', 'u19', [slug, ...SIX]).filter((g) => g.teams[0] === slug);
    const { ranked, rankings } = made({
      clubs: [registered('golf', { state: 'Canada' }), registered('hotel', { state: 'Canada' }), registered('india', { state: 'Canada', region: 'Ontario', evidence: [{ url: 'https://example.org/', quote: 'Ontario' }] }), registered('juliet', { state: 'Jamaica' })],
      spots: [VANCOUVER],
      games: ['golf', 'hotel', 'india', 'juliet'].flatMap(at),
    });
    expect(ranked('golf')).toMatchObject({ state: 'BC', place: 'Vancouver, British Columbia', precision: 'town', notes: ['canada'], find: ['Canada'] });
    // Without a row in club-places.json its province is not known: on the list, in no state.
    expect(ranked('hotel')).toMatchObject({ state: null, place: 'Canada', at: null, precision: 'none', near: null, notes: ['canada'] });
    expect(ranked('india')).toMatchObject({ state: null, place: 'Ontario', precision: 'none' });
    expect(rankings.clubs.map((c) => c.slug)).not.toContain('juliet');
  });

  it('is refused, and says what to add, for a spot whose province or state nobody gave', () => {
    const games = lastSeason('golf');
    const { state: _, ...noProvince } = VANCOUVER as ReturnType<typeof spot> & { state: string };
    expect(() => made({ clubs: [registered('golf', { state: 'Canada' })], spots: [noProvince], games })).toThrow(/golf is in Canada: its row in .*club-places\.json needs the postal code of its state or province/);
    expect(() => made({ clubs: [registered('golf', { state: 'Canada' })], spots: [{ ...VANCOUVER, state: 'ZZ' }], games })).toThrow(/not the postal code/);
    expect(() => made({ clubs: [registered('golf', { state: 'BC' })], games })).toThrow(/a club in a province of Canada has/);
  });

  it('has a club with no spot in the middle of its state', () => {
    const { ranked } = made({ drop: ['alpha'] });
    expect(ranked('alpha')).toMatchObject({ state: 'PA', place: 'Pennsylvania', at: null, precision: 'state', near: null });
  });

  it('keeps a club ranked last season alone, with the games it has toward a rank', () => {
    const clubs = [registered('golf', { state: 'Canada' })];
    const now = (over: Partial<RatedGame>, n = 3) => Array.from({ length: n }, () => game('2026-27', 'u16', 'golf', 'alpha', over));
    const waits = (games: RatedGame[]) => made({ clubs, spots: [VANCOUVER], games: [...lastSeason('golf'), ...games] }).waiting('golf');
    expect(waits([])).toMatchObject({ games: 0, last: { u16: expect.any(Number) } });
    expect(waits([])).not.toHaveProperty('uncounted');
    expect(waits(now({}))).toMatchObject({ games: 3 });
    expect(waits(now({ role: 'small' }))).toMatchObject({ games: 3 });
    // Any number of open-division games ranks nobody (§68.2), nor co-ed ones (§70.2), but it has played.
    expect(waits(now({ age: 'open' }, 5))).toMatchObject({ games: 0, uncounted: true });
    expect(waits(now({ role: 'coed' }, 5))).toMatchObject({ games: 0, uncounted: true });
    expect(waits([...now({ age: 'open' }, 5), ...now({}, 1)])).not.toHaveProperty('uncounted');
  });

  it('puts a joint squad at each of its clubs’ towns, and at those there are when one has none', () => {
    const clubs = [registered('golf'), registered('hotel', { state: 'DE' }), registered('golf-hotel', { name: 'Golf/Hotel', match: ['golf hotel'], joint: { members: ['golf', 'hotel'], together: true, note: 'made up' } })];
    const own = spot('golf-hotel', ['Scranton, Pa.', -75.66, 41.41]);
    const [golf, hotel] = [spot('golf', ['Scranton, Pa.', -75.66, 41.41]), spot('hotel', ['Dover, Del.', -75.52, 39.16])];
    const games = SIX.map((other) => game('2026-27', 'u16', 'golf hotel', other));
    const { ranked } = made({ clubs, spots: [own, golf, hotel], games });
    expect(ranked('golf-hotel')).toMatchObject({ place: 'Golf and Hotel, Scranton, Pa., and Dover, Del.', also: [{ slug: 'hotel', name: 'Hotel', place: 'Dover, Del.' }] });
    // Its nearest is by whichever of its towns is nearer: Dover's.
    expect(ranked('golf-hotel').near).toMatchObject({ slug: 'delta' });
    const half = made({ clubs, spots: [own, golf], games }).ranked('golf-hotel');
    expect(half.place).toBe('Scranton, Pa.');
    expect(half).not.toHaveProperty('also');
  });

  it('says of a club’s missing age groups whether it has played there, and of its games whether any was outdoors', () => {
    const indoors = (season: string) => round(season, 'u19', ['golf', ...SIX]).filter((g) => g.teams[0] === 'golf').map((g): RatedGame => ({ ...g, role: 'indoor' }));
    const { ranked } = made({ clubs: [registered('golf')], games: [...indoors('2026-27'), game('2025-26', 'u16', 'golf', 'alpha', { role: 'indoor' })] });
    expect(ranked('golf')).toMatchObject({ kinds: ['indoor-only'], absent: { u14: 'no-games', u16: 'not-yet' } });
    expect(ranked('golf').views.overall).toBeUndefined();
    const since = made({ clubs: [registered('golf')], games: [...indoors('2026-27'), ...lastSeason('golf')] });
    expect(since.ranked('golf').kinds).toEqual(['indoor-so-far']);
  });
});
