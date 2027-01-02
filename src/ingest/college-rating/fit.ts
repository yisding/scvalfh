/**
 * The college rating's fit (DESIGN §83): every game of every season since 2021 at once, by least
 * squares, as the high school ratings fit one season's (src/domain/ratings/ratings.ts). The strengths are those for which
 *
 *     strength(home) − strength(visitor) + home edge ≈ goal margin
 *
 * holds best, each margin capped and a shootout's none (`marginOf`), and the edge only where the home side is at home (`hasHost`). A team's strength in a season is its division's level and its own distance from that.
 *
 * - The three levels are the same in every season, because few games are between divisions, some of them only a dozen or
 *   so a season: what joins the divisions is all of those games, and the schools that have moved from one to another.
 * - A team's distance is its own in each season, pulled toward where the season before left it, and in its first season here
 *   toward 0, its division's average.
 * - A school that moves up a division brings its strength along. One that moves down starts as a new team (§83.1): what it
 *   was is no guide to it, and a tie to it would pull the two levels together.
 *
 * The pulls are a prior, so the fit is the middle of a distribution over every strength at once; `draws` takes exact draws of
 * it, which is what a likely range is read from.
 */

import { DIVISIONS, type Division } from '../../domain/college-rating/divisions';
import { normalDraws, seededRandom } from '../club-rating/rank-draws';
import { Envelope } from './envelope';
import type { CollegeParams } from './params';
import { hasHost, marginOf } from './results';
import type { CollegeResults, ResultGame } from './results-schema';

/** Holds the three levels in place, since only their differences are in the games: too little to move one. */
const LEVEL_WEIGHT = 1e-3;

/** Unknowns and their signs or shares. */
type Terms = ReadonlyArray<readonly [unknown: number, share: number]>;

/** One line of the least squares: its unknowns, what they should add up to, and its weight in games. */
interface Line {
  terms: Terms;
  value: number;
  weight: number;
}

export interface Strength {
  slug: string;
  division: Division;
  /** In goals, on the scale all teams and seasons share. */
  strength: number;
}

/** What one solution says: the fit's own, or a draw's. */
export interface Solution {
  /** The last season's teams, by slug. */
  teams: Strength[];
  level: Readonly<Record<Division, number>>;
  /** Goals a game. */
  homeEdge: number;
}

export interface CollegeFit extends Solution {
  /** How far the margin of a game of the last season may be from what the fit expects, squared: the luck of a game, and what the fit does not know of the two. */
  spread: (game: ResultGame) => number;
  /** `count` draws of everything at once, the same for the same seed. */
  draws: (count: number, seed: number) => Generator<Solution>;
}

const capped = (margin: number, cap: number): number => Math.max(-cap, Math.min(cap, margin));

/** The fit's unknowns, numbered: each season's teams in turn, then what all seasons share. */
function unknowns(seasons: readonly CollegeResults[]) {
  const numbers = seasons.map(() => new Map<string, number>());
  let n = 0;
  seasons.forEach(({ schools }, s) => {
    for (const [slug] of schools) numbers[s]!.set(slug, n++);
  });
  const level = Object.fromEntries(DIVISIONS.map((d) => [d, n++])) as Record<Division, number>;
  return { numbers, level, home: n, size: n + 1 };
}

/** Fits the seasons given, oldest first, each with the games that are to count. */
export function fitCollege(seasons: readonly CollegeResults[], p: CollegeParams): CollegeFit {
  const { numbers, level, home, size } = unknowns(seasons);
  const divisions = seasons.map(({ schools }) => new Map(schools.map(([slug, , division]) => [slug, division])));
  /** What a game's margin is made of. */
  const sides = (s: number, game: ResultGame): Terms => {
    const [, h, a] = game;
    const [hd, ad] = [divisions[s]!.get(h)!, divisions[s]!.get(a)!];
    return [
      [numbers[s]!.get(h)!, 1],
      [numbers[s]!.get(a)!, -1],
      ...(hd === ad ? [] : ([[level[hd], 1], [level[ad], -1]] as const)),
      ...(hasHost(game, hd) ? ([[home, 1]] as const) : []),
    ];
  };
  const lines: Line[] = DIVISIONS.map((d) => ({ terms: [[level[d], 1]], value: 0, weight: LEVEL_WEIGHT }));
  // With no game that had a host, the edge has nothing else to hold it.
  lines.push({ terms: [[home, 1]], value: 0, weight: LEVEL_WEIGHT });
  seasons.forEach(({ schools, games }, s) => {
    for (const [slug, , division] of schools) {
      const own = numbers[s]!.get(slug)!;
      const before = numbers.slice(0, s).findLastIndex((season) => season.has(slug));
      const from = divisions[before]?.get(slug);
      if (!from || DIVISIONS.indexOf(division) > DIVISIONS.indexOf(from)) {
        lines.push({ terms: [[own, 1]], value: 0, weight: p.startWeight });
        continue;
      }
      // A school that moved up keeps its strength, so its distance is from the new division's level.
      const moved = from === division ? [] : ([[level[division], p.carryover], [level[from], -p.carryover]] as const);
      lines.push({ terms: [[own, 1], [numbers[before]!.get(slug)!, -p.carryover], ...moved], value: 0, weight: p.carryWeight });
    }
    for (const game of games) lines.push({ terms: sides(s, game), value: capped(marginOf(game), p.marginCap), weight: 1 });
  });

  const first = Array.from({ length: size }, (_, i) => i);
  for (const { terms } of lines) {
    const low = Math.min(...terms.map(([i]) => i));
    for (const [i] of terms) first[i] = Math.min(first[i]!, low);
  }
  const matrix = new Envelope(first);
  for (const { terms, weight } of lines) {
    terms.forEach(([i, a], m) => {
      for (const [j, b] of terms.slice(0, m + 1)) matrix.add(i, j, weight * a * b);
    });
  }
  matrix.factor();

  const right = (valueOf: (line: Line) => number): Float64Array => {
    const b = new Float64Array(size);
    for (const line of lines) {
      const value = line.weight * valueOf(line);
      if (value !== 0) for (const [i, a] of line.terms) b[i]! += a * value;
    }
    return b;
  };
  const last = seasons.length - 1;
  const read = (x: Float64Array): Solution => {
    const levels = Object.fromEntries(DIVISIONS.map((d) => [d, x[level[d]]!])) as Record<Division, number>;
    return {
      level: levels,
      homeEdge: x[home]!,
      teams: seasons[last]!.schools.map(([slug, , division]) => ({ slug, division, strength: levels[division] + x[numbers[last]!.get(slug)!]! })),
    };
  };
  const solution = matrix.back(matrix.forward(right((line) => line.value)));

  return {
    ...read(solution),
    spread(game) {
      const x = new Float64Array(size);
      for (const [i, share] of sides(last, game)) x[i] = share;
      return p.gameVariance * (1 + matrix.forward(x).reduce((sum, z) => sum + z * z, 0));
    },
    *draws(count, seed) {
      const normal = normalDraws(seededRandom(seed));
      const sd = Math.sqrt(p.gameVariance);
      for (let r = 0; r < count; r++) {
        // Noise of covariance A⁻¹ is the factor's transpose solved for plain noise.
        const noise = matrix.back(Float64Array.from({ length: size }, normal));
        yield read(noise.map((z, i) => solution[i]! + sd * z));
      }
    },
  };
}
