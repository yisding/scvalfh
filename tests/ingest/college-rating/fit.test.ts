/** The college rating's fit and its draws (src/ingest/college-rating/fit.ts, envelope.ts), on made-up seasons. */
import { describe, expect, it } from 'vitest';

import type { Division } from '../../../src/domain/college-rating/divisions';
import { Envelope } from '../../../src/ingest/college-rating/envelope';
import { fitCollege } from '../../../src/ingest/college-rating/fit';
import { COLLEGE_PARAMS, type CollegeParams } from '../../../src/ingest/college-rating/params';
import type { CollegeResults, ResultGame } from '../../../src/ingest/college-rating/results-schema';
import { seededRandom } from '../../../src/ingest/club-rating/rank-draws';

const P: CollegeParams = { ...COLLEGE_PARAMS, marginCap: 20 };

function season(year: number, divisions: Record<string, Division>, games: ResultGame[]): CollegeResults {
  return { season: year, source: 'https://www.ncaa.com/scoreboard/fieldhockey', capturedOn: '2027-01-02', schools: Object.entries(divisions).map(([slug, d]) => [slug, slug, d, null]), games };
}
const day = (year: number, n: number) => new Date(Date.UTC(year, 8, 1 + n)).toISOString().slice(0, 10);

/** Every pair of `teams` at each one's field `times` times, with exactly the margin their strengths and the home edge say. */
function rounds(year: number, strength: Record<string, number>, home: number, times = 1): ResultGame[] {
  const out: ResultGame[] = [];
  for (let t = 0; t < times; t++) {
    for (const h of Object.keys(strength)) {
      for (const a of Object.keys(strength)) {
        if (h === a) continue;
        const margin = strength[h]! - strength[a]! + home;
        out.push([day(year, out.length % 60), h, a, Math.max(0, margin), Math.max(0, -margin), 0]);
      }
    }
  }
  return out;
}
const of = (fit: ReturnType<typeof fitCollege>) => Object.fromEntries(fit.teams.map((t) => [t.slug, t.strength]));

describe('the college fit', () => {
  it('finds the strengths, the home edge and the gap between divisions that made the scores', () => {
    const divisions = { a: 'd1', b: 'd1', c: 'd1', x: 'd3', y: 'd3', z: 'd3' } as const;
    const fit = fitCollege([season(2026, divisions, rounds(2026, { a: 7, b: 5, c: 3, x: 1, y: 0, z: -1 }, 1, 20))], P);
    expect(fit.homeEdge).toBeCloseTo(1, 1);
    expect(of(fit).a! - of(fit).z!).toBeCloseTo(8, 0);
    expect(fit.level.d1 - fit.level.d3).toBeCloseTo(5, 0);
  });

  it('counts a margin up to the cap alone', () => {
    const at = (margin: number) => of(fitCollege([season(2026, { a: 'd1', b: 'd1' }, [[day(2026, 0), 'a', 'b', margin, 0, 1]])], { ...P, marginCap: 5 }));
    expect(at(9)).toEqual(at(5));
    expect(at(4).a).toBeLessThan(at(5).a!);
  });

  it('counts a game that went to a shootout as level, whoever won it', () => {
    const at = (...game: [home: number, away: number, neutral: 0 | 1, shootout?: 1]) => of(fitCollege([season(2026, { a: 'd1', b: 'd1' }, [[day(2026, 0), 'a', 'b', ...game]])], P));
    expect(at(2, 1, 1, 1)).toEqual(at(1, 1, 1));
    expect(at(1, 2, 1, 1)).toEqual(at(1, 1, 1));
    expect(at(2, 1, 1).a).toBeGreaterThan(at(1, 1, 1).a!);
  });

  it('gives no one an edge in a game without a host', () => {
    const games = (neutral: 0 | 1): ResultGame[] => [[day(2026, 0), 'a', 'b', 3, 0, neutral]];
    expect(fitCollege([season(2026, { a: 'd1', b: 'd1' }, games(1))], P).homeEdge).toBeCloseTo(0, 6);
    expect(fitCollege([season(2026, { a: 'd1', b: 'd1' }, games(0))], P).homeEdge).toBeGreaterThan(0.5);
  });

  it('starts a season at the carried share of last season’s distance, and new games take over', () => {
    const d = { a: 'd1', b: 'd1', c: 'd1' } as const;
    const last = season(2025, d, rounds(2025, { a: 3, b: 0, c: -3 }, 0, 20));
    const before = of(fitCollege([last], P));
    const idle = of(fitCollege([last, season(2026, d, [])], { ...P, carryover: 0.5 }));
    const gap = (s: Record<string, number>) => s.a! - s.c!;
    expect(gap(idle)).toBeCloseTo(gap(before) / 2, 5);
    const played = of(fitCollege([last, season(2026, d, rounds(2026, { a: -3, b: 0, c: 3 }, 0, 10))], { ...P, carryover: 0.5 }));
    expect(gap(played)).toBeLessThan(-4);
  });

  it('leaves a school its strength when it moves up a division', () => {
    const d = { a: 'd1', b: 'd1', c: 'd1', x: 'd2', y: 'd2', z: 'd2' } as const;
    const last = season(2025, d, rounds(2025, { a: 7, b: 6, c: 5, x: 2, y: 0, z: -2 }, 0, 20));
    const fit = fitCollege([last, season(2026, { ...d, x: 'd1' }, [])], { ...P, carryover: 1 });
    expect(of(fit).x).toBeCloseTo(of(fitCollege([last], P)).x!, 5);
    expect(fit.teams.find((t) => t.slug === 'x')!.division).toBe('d1');
  });

  it('starts a school that moves down a division as a new team, and lets it tie no levels', () => {
    const d = { a: 'd1', b: 'd1', c: 'd1', x: 'd2', y: 'd2', z: 'd2' } as const;
    const last = season(2025, d, rounds(2025, { a: 7, b: 6, c: 5, x: 2, y: 0, z: -2 }, 0, 20));
    const [idle, before] = [fitCollege([last, season(2026, { ...d, a: 'd2' }, [])], P), fitCollege([last], P)];
    expect(of(idle).a).toBeCloseTo(idle.level.d2, 6);
    expect(idle.level.d1 - idle.level.d2).toBeCloseTo(before.level.d1 - before.level.d2, 6);
  });

  it('carries a strength over a season a school sat out', () => {
    const d = { a: 'd1', b: 'd1', c: 'd1' } as const;
    const first = season(2024, d, rounds(2024, { a: 3, b: 0, c: -3 }, 0, 20));
    const without = season(2025, { b: 'd1', c: 'd1' }, []);
    expect(of(fitCollege([first, without, season(2026, d, [])], P)).a).toBeCloseTo(of(fitCollege([first], P)).a!, 6);
  });

  it('knows how far a score may be from what it expects, and its draws are as wide as that', () => {
    // Two teams that have met once, a new team's pull on each: by hand, the gap has variance 3 / (1 + 1/8) beside a game's own 3.
    const game: ResultGame = [day(2026, 0), 'a', 'b', 2, 0, 1];
    const fit = fitCollege([season(2026, { a: 'd1', b: 'd1' }, [game])], P);
    expect(fit.spread(game)).toBeCloseTo(3 + 3 / 1.125, 6);
    const gaps = [...fit.draws(4000, 5)].map(({ teams }) => teams[0]!.strength - teams[1]!.strength);
    const mean = gaps.reduce((x, y) => x + y, 0) / gaps.length;
    expect(gaps.reduce((x, y) => x + (y - mean) ** 2, 0) / gaps.length / (3 / 1.125)).toBeCloseTo(1, 1);
  });

  it('draws what the games leave open: around the fit, wider for a team with fewer of them, and the same for the same seed', () => {
    const d = { a: 'd1', b: 'd1', c: 'd1', e: 'd1' } as const;
    const fit = fitCollege([season(2026, d, [...rounds(2026, { a: 2, b: 0, c: -2 }, 0, 8), [day(2026, 61), 'a', 'e', 2, 0, 1]])], P);
    const draws = [...fit.draws(2000, 7)].map((s) => Object.fromEntries(s.teams.map((t) => [t.slug, t.strength])));
    const spread = (slug: string, against: string) => {
      const gaps = draws.map((s) => s[slug]! - s[against]!);
      const mean = gaps.reduce((x, y) => x + y, 0) / gaps.length;
      return [mean, Math.sqrt(gaps.reduce((x, y) => x + (y - mean) ** 2, 0) / gaps.length)] as const;
    };
    expect(spread('b', 'c')[0]).toBeCloseTo(of(fit).b! - of(fit).c!, 1);
    expect(spread('e', 'c')[1]).toBeGreaterThan(2 * spread('b', 'c')[1]);
    expect([...fit.draws(2, 7)]).toEqual([...fit.draws(2, 7)]);
  });
});

describe('the envelope solver', () => {
  it('solves what it was given', () => {
    const random = seededRandom(3);
    const first = [0, 0, 1, 0, 3, 2, 0];
    const a = first.map(() => first.map(() => 0));
    const matrix = new Envelope(first);
    const add = (i: number, j: number, v: number) => {
      a[i]![j]! += v;
      if (i !== j) a[j]![i]! += v;
      matrix.add(i, j, v);
    };
    first.forEach((f, i) => {
      for (let j = f; j < i; j++) add(i, j, random() - 0.5);
      add(i, i, 5);
    });
    const x = first.map((_, i) => i - 2.5);
    const b = Float64Array.from(a.map((row) => row.reduce((n, v, j) => n + v * x[j]!, 0)));
    matrix.factor();
    Array.from(matrix.back(matrix.forward(b))).forEach((v, i) => expect(v).toBeCloseTo(x[i]!, 9));
  });

  it('refuses a figure outside its rows, and an unknown nothing holds', () => {
    expect(() => new Envelope([0, 1]).add(1, 0, 1)).toThrow();
    expect(() => new Envelope([0]).factor()).toThrow('nothing holds');
  });
});
