/**
 * How well the national club rating predicts (DESIGN §53.1, §64, §65): every event from the games before it well enough to
 * publish, its win odds better than a coin flip and as sure as they say, and its rank ranges holding where the clubs
 * turn out to have stood as often as they say. What each term of the model adds is club-rating-terms.test.ts's,
 * club-rating-small-sided.test.ts's and club-rating-names.test.ts's to say: four files, so they run side by side.
 */

import { describe, expect, it } from 'vitest';

import { checkRanges, checkRating, DEFAULT_BUILD, poolChecks, seasonFits, type CheckResult } from '../../../src/ingest/club-rating/build';
import { games, identity, resolver } from '../../support/club-rating-checks';

const fitOf = (season: string) => seasonFits(games, resolver, season).fits;

const checked = new Map<string, CheckResult[]>();
/** A season's whole check, odds included, run once. */
const checks = (season: string) => {
  if (!checked.has(season)) checked.set(season, checkRating(games, identity, season));
  return checked.get(season)!;
};
describe('the forward-chain test (§53.1): each event predicted from the season’s games before it', () => {
  const results = [...checks('2025-26'), ...checks('2026-27')];
  const of = checks;

  it('picks most championship winners, at every age, and their margins within 2.25 goals', () => {
    const championships = of('2025-26').filter((r) => r.role === 'championship');
    expect(championships.map((r) => r.age)).toEqual(['u14', 'u16', 'u19']);
    for (const r of championships) {
      expect(r.decisive, r.age).toBeGreaterThan(150);
      expect(r.hit, r.age).toBeGreaterThan(0.7);
    }
    const pooled = poolChecks(of('2025-26'), 'championship');
    expect(pooled.hit).toBeGreaterThan(0.75);
    expect(pooled.rmse).toBeLessThan(2.25);
  });

  it('counts a level forecast as a miss, and in no band of favourites', () => {
    const made = (event: string, date: string, score: [number, number]): (typeof games)[number] => ({ event, role: 'championship', season: '2024-25', age: 'u16', date, teams: ['WC Eagles', 'Windy City'], score });
    // The clubs' only earlier game is level, so the next event's forecasts are; each club then wins one.
    const own = [made('first', '2025-01-01', [0, 0]), made('second', '2025-02-01', [1, 0]), made('second', '2025-02-01', [0, 1])];
    const [r] = checkRating(own, identity, '2024-25');
    expect(r).toMatchObject({ games: 2, decisive: 2, hit: 0 });
    expect(r!.odds!.bands.every((b) => b.games === 0)).toBe(true);
  });

  it('picks most showcase and indoor winners, from last season alone at this season’s first showcases', () => {
    expect(poolChecks(of('2025-26'), 'showcase').hit).toBeGreaterThan(0.57);
    expect(poolChecks(of('2026-27'), 'showcase').hit).toBeGreaterThan(0.64);
    expect(poolChecks(results, 'indoor').hit).toBeGreaterThan(0.63);
  });

  it('never predicts a game from itself or a later one: an event’s first day bounds what is fit', () => {
    const nit = games.filter((g) => g.event === 'nit-u16-2026');
    const first = nit.reduce((m, g) => (g.date < m ? g.date : m), nit[0]!.date);
    const before = seasonFits(games, resolver, '2025-26', DEFAULT_BUILD.params, first).fits.u16;
    expect([...before.clubs.values()].some((c) => c.events.includes('nit-u16-2026'))).toBe(false);
    expect([...fitOf('2025-26').u16.clubs.values()].some((c) => c.events.includes('nit-u16-2026'))).toBe(true);
  });
});

describe('the win odds (§64.4)', () => {
  const all = () => ['2024-25', '2025-26', '2026-27'].flatMap(checks);

  it('beat a coin flip at every championship, showcase and indoor season', () => {
    for (const season of ['2024-25', '2025-26', '2026-27'])
      for (const role of ['championship', 'showcase', 'indoor'] as const) {
        const { games: n, odds } = poolChecks(checks(season), role);
        if (n > 0) expect(odds!.logLoss, `${season} ${role}`).toBeLessThan(odds!.coinLoss - 0.03);
      }
    const championships = poolChecks(all(), 'championship').odds!;
    expect(championships.logLoss).toBeLessThan(championships.coinLoss - 0.15);
  });

  it('are as sure as they say: favourites win about as often as the chance they were given', () => {
    const { bands } = poolChecks(all()).odds!;
    expect(bands.map((b) => b.from)).toEqual([0.5, 0.6, 0.7, 0.8, 0.9]);
    for (const b of bands) {
      expect(b.games, `${b.from}`).toBeGreaterThan(200);
      expect(Math.abs(b.won - b.said), `${b.from}`).toBeLessThan(0.04);
    }
  });
});

describe('the rank ranges (§64.3, §65, §78)', () => {
  it('hold four in five of the ranks the whole season says the clubs had that day', () => {
    for (const season of ['2024-25', '2025-26']) {
      const r = checkRanges(games, identity, season)!;
      expect(r.clubs, season).toBeGreaterThan(300);
      expect(r.held, season).toBeGreaterThan(0.77);
      expect(r.held, season).toBeLessThan(0.9);
      expect(r.topWidth, season).toBeLessThan(r.width);
      // So do the places over several age groups, which /rankings says of them too: "four times in five".
      for (const [view, over] of [['overall', r.overall], ['high school ages', r.hs]] as const) {
        expect(over.clubs, `${season} ${view}`).toBeGreaterThan(100);
        expect(over.held, `${season} ${view}`).toBeGreaterThan(0.77);
        expect(over.held, `${season} ${view}`).toBeLessThan(0.9);
      }
    }
    expect(checkRanges(games, identity, '2026-27')).toBeNull();
  });
});
