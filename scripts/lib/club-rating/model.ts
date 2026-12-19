/**
 * The national club rating's model (DESIGN §52, designed in §51): ridge least squares on capped goal margins, with a
 * club's sides pooled toward the club. Pure: games and a resolver in, ratings out.
 *
 * - **A game** says side A beat side B by `min(cap, |margin|)` goals (a level game is 0: a shoot-out is a draw).
 * - **A side** is what took the field: at a championship (RCC, NCC) a club's one entry, shared across the season's
 *   championships; at a showcase each team of each event on its own (§51.4: "WC Eagles U19 1" at Shooting Star is not
 *   the side that won the NCC). A team no club claims is a club of its own, rated and never ranked.
 * - **Strength** of a side = its club's effect + the side's own deviation. The deviation is pulled toward 0 with weight
 *   `lambdaSide` (a game's worth), the club effect with `lambdaClub` (three games' worth) toward its prior: last
 *   season's, aged up (§51.5, priorFrom), or 0, an average club, for a club last season did not see. Both weights were
 *   chosen on 2025-26: fit on the games before February, the spring championships' winners and margins were predicted
 *   best near these (DESIGN §52).
 * - **A club's rating** is its best side's strength (USA Field Hockey counts a club's best team).
 * - **Ranges** come from resampling each event's games with replacement and refitting (resampleRanks).
 */

import type { RatingAge } from './events';
import type { RatedGame } from './games';
import type { Resolver } from './identity';

export interface RatingParams {
  /** Margins above this many goals count as this many. */
  cap: number;
  lambdaClub: number;
  lambdaSide: number;
  /**
   * How far last season's club effect carries into this season's prior, per age group (§51.5): Thanksgiving 2026's games
   * fit 2025-26's aged-up effects best at 0.3 to 0.6 of their size.
   */
  priorShrink: Record<RatingAge, number>;
  /** Games a club needs this season to be ranked. */
  minGames: number;
}

export const DEFAULT_PARAMS: RatingParams = {
  cap: 5,
  lambdaClub: 3,
  lambdaSide: 1,
  priorShrink: { u14: 0.5, u16: 0.5, u19: 0.5 },
  minGames: 4,
};

export interface SideKey {
  /** The club the side counts for: a club slug, or `team:<event>:<name>` for a team no club claims. */
  club: string;
  /** Unique within the fit. */
  side: string;
  /** The side's event, or null for a championship side. */
  event: string | null;
  attached: boolean;
}

/** The side a team in a game is. */
export function sideOf(game: RatedGame, team: string, resolver: Resolver): SideKey {
  const club = resolver.resolve(team).club;
  if (club === null) {
    const key = `team:${game.event}:${team.trim()}`;
    return { club: key, side: key, event: game.event, attached: false };
  }
  if (game.role === 'championship') return { club, side: `${club}|championship`, event: null, attached: true };
  return { club, side: `${club}|${game.event}|${team.trim()}`, event: game.event, attached: true };
}

export interface SideResult {
  side: string;
  club: string;
  event: string | null;
  teams: string[];
  strength: number;
  games: number;
}

export interface ClubResult {
  club: string;
  attached: boolean;
  /** The club's effect (the prior's subject next season). */
  effect: number;
  /** Best side's strength. */
  rating: number;
  games: number;
  events: string[];
  sides: SideResult[];
}

export interface Fit {
  clubs: Map<string, ClubResult>;
}

interface Design {
  clubs: string[];
  sides: SideKey[];
  /** Per game: [club a, side a, club b, side b] as parameter indexes, and the capped margin. */
  rows: Array<{ idx: [number, number, number, number]; y: number }>;
  teamsOf: Map<string, Set<string>>;
  gamesOf: Map<string, number>;
  eventsOf: Map<string, Set<string>>;
}

function design(games: readonly RatedGame[], resolver: Resolver, cap: number): Design {
  const clubIndex = new Map<string, number>();
  const sideIndex = new Map<string, number>();
  const sides: SideKey[] = [];
  const teamsOf = new Map<string, Set<string>>();
  const gamesOf = new Map<string, number>();
  const eventsOf = new Map<string, Set<string>>();
  const keyed: Array<{ a: SideKey; b: SideKey; y: number }> = [];
  for (const g of games) {
    const [a, b] = [sideOf(g, g.teams[0], resolver), sideOf(g, g.teams[1], resolver)];
    for (const [s, name] of [
      [a, g.teams[0]],
      [b, g.teams[1]],
    ] as const) {
      if (!clubIndex.has(s.club)) clubIndex.set(s.club, clubIndex.size);
      if (!sideIndex.has(s.side)) {
        sideIndex.set(s.side, sideIndex.size);
        sides.push(s);
        teamsOf.set(s.side, new Set());
      }
      teamsOf.get(s.side)!.add(name.trim());
      gamesOf.set(s.side, (gamesOf.get(s.side) ?? 0) + 1);
      if (!eventsOf.has(s.club)) eventsOf.set(s.club, new Set());
      eventsOf.get(s.club)!.add(g.event);
    }
    const margin = g.score[0] - g.score[1];
    keyed.push({ a, b, y: Math.max(-cap, Math.min(cap, margin)) });
  }
  const nC = clubIndex.size;
  const rows = keyed.map(({ a, b, y }) => ({
    idx: [clubIndex.get(a.club)!, nC + sideIndex.get(a.side)!, clubIndex.get(b.club)!, nC + sideIndex.get(b.side)!] as [
      number,
      number,
      number,
      number,
    ],
    y,
  }));
  return { clubs: [...clubIndex.keys()], sides, rows, teamsOf, gamesOf, eventsOf };
}

/** Solves M x = b for a symmetric positive-definite M (row-major, n×n), in place by Cholesky. */
export function solveSpd(m: Float64Array, b: Float64Array, n: number): Float64Array {
  for (let j = 0; j < n; j++) {
    const rj = j * n;
    let d = m[rj + j]!;
    for (let k = 0; k < j; k++) d -= m[rj + k]! * m[rj + k]!;
    if (!(d > 0)) throw new Error('club rating: the normal equations are not positive definite');
    const ljj = Math.sqrt(d);
    m[rj + j] = ljj;
    for (let i = j + 1; i < n; i++) {
      const ri = i * n;
      let s = m[ri + j]!;
      for (let k = 0; k < j; k++) s -= m[ri + k]! * m[rj + k]!;
      m[ri + j] = s / ljj;
    }
  }
  const x = new Float64Array(b);
  for (let i = 0; i < n; i++) {
    let s = x[i]!;
    for (let k = 0; k < i; k++) s -= m[i * n + k]! * x[k]!;
    x[i] = s / m[i * n + i]!;
  }
  for (let i = n - 1; i >= 0; i--) {
    let s = x[i]!;
    for (let k = i + 1; k < n; k++) s -= m[k * n + i]! * x[k]!;
    x[i] = s / m[i * n + i]!;
  }
  return x;
}

/** Club priors for one age group: club slug → prior club effect. */
export type Priors = ReadonlyMap<string, number>;

function solve(d: Design, priors: Priors, p: RatingParams, weights?: ArrayLike<number>): Float64Array {
  const nC = d.clubs.length;
  const n = nC + d.sides.length;
  const m = new Float64Array(n * n);
  const b = new Float64Array(n);
  d.rows.forEach((row, r) => {
    const w = weights ? weights[r]! : 1;
    if (w === 0) return;
    const [ca, sa, cb, sb] = row.idx;
    const v = new Map<number, number>();
    for (const [i, s] of [
      [ca, 1],
      [sa, 1],
      [cb, -1],
      [sb, -1],
    ] as const)
      v.set(i, (v.get(i) ?? 0) + s);
    for (const [i, vi] of v) {
      if (vi === 0) continue;
      b[i] += w * vi * row.y;
      for (const [j, vj] of v) if (vj !== 0) m[i * n + j] += w * vi * vj;
    }
  });
  d.clubs.forEach((c, i) => {
    m[i * n + i] += p.lambdaClub;
    b[i] += p.lambdaClub * (priors.get(c) ?? 0);
  });
  for (let k = 0; k < d.sides.length; k++) m[(nC + k) * n + nC + k] += p.lambdaSide;
  return solveSpd(m, b, n);
}

function collect(d: Design, x: Float64Array, weights?: ArrayLike<number>): Fit {
  const nC = d.clubs.length;
  const clubIdx = new Map(d.clubs.map((c, i) => [c, i]));
  const played = new Map<string, number>();
  if (weights) {
    d.rows.forEach((row, r) => {
      if (!weights[r]) return;
      for (const k of [1, 3]) {
        const side = d.sides[row.idx[k]! - nC]!.side;
        played.set(side, (played.get(side) ?? 0) + weights[r]!);
      }
    });
  }
  const clubs = new Map<string, ClubResult>();
  d.sides.forEach((s, k) => {
    const games = weights ? (played.get(s.side) ?? 0) : d.gamesOf.get(s.side)!;
    if (games === 0) return;
    const effect = x[clubIdx.get(s.club)!]!;
    const strength = effect + x[nC + k]!;
    let club = clubs.get(s.club);
    if (!club) {
      club = { club: s.club, attached: s.attached, effect, rating: -Infinity, games: 0, events: [...d.eventsOf.get(s.club)!], sides: [] };
      clubs.set(s.club, club);
    }
    club.sides.push({ side: s.side, club: s.club, event: s.event, teams: [...d.teamsOf.get(s.side)!], strength, games });
    club.games += games;
    club.rating = Math.max(club.rating, strength);
  });
  for (const c of clubs.values()) c.sides.sort((a, b) => b.strength - a.strength);
  return { clubs };
}

/** Fits one season's games of one age group. Games of other seasons or ages must already be filtered out. */
export function fitRatings(games: readonly RatedGame[], resolver: Resolver, priors: Priors = new Map(), p: RatingParams = DEFAULT_PARAMS): Fit {
  const d = design(games, resolver, p.cap);
  return collect(d, solve(d, priors, p));
}

/**
 * The priors a new season's age group starts from (§51.5): each age group is two birth cohorts and half of it moves up
 * every August 1, so a club's new U-16 is half its old U-16 and half its old U-14, its U-19 half its old U-19 and half
 * its old U-16, and its U-14 its old U-14 (U-12 is not rated), each times `priorShrink`. A club seen in only one of the
 * two takes that one.
 */
export function priorFrom(previous: Record<RatingAge, Fit>, p: RatingParams = DEFAULT_PARAMS): Record<RatingAge, Map<string, number>> {
  const effect = (age: RatingAge) => new Map([...previous[age].clubs.values()].filter((c) => c.attached).map((c) => [c.club, c.effect]));
  const blend = (age: RatingAge, sources: Array<Map<string, number>>) => {
    const out = new Map<string, number>();
    const clubs = new Set(sources.flatMap((s) => [...s.keys()]));
    for (const c of clubs) {
      const vals = sources.map((s) => s.get(c)).filter((v): v is number => v !== undefined);
      out.set(c, (p.priorShrink[age] * vals.reduce((a, b) => a + b, 0)) / vals.length);
    }
    return out;
  };
  const [e14, e16, e19] = [effect('u14'), effect('u16'), effect('u19')];
  return { u14: blend('u14', [e14]), u16: blend('u16', [e16, e14]), u19: blend('u19', [e19, e16]) };
}

/** A small seeded generator (mulberry32), so a rating file is the same every time it is built. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RankDraws {
  /** Club → its rank in each resampling it played in. */
  ranks: Map<string, number[]>;
  resamples: number;
}

/**
 * Resamples each event's games with replacement (`resamples` times), refits with the same priors and ranks the
 * `rankable` clubs by rating. A resampled game drawn k times weighs k.
 */
export function resampleRanks(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: Priors,
  rankable: ReadonlySet<string>,
  resamples: number,
  seed: number,
  p: RatingParams = DEFAULT_PARAMS,
): RankDraws {
  const d = design(games, resolver, p.cap);
  const byEvent = new Map<string, number[]>();
  games.forEach((g, i) => {
    if (!byEvent.has(g.event)) byEvent.set(g.event, []);
    byEvent.get(g.event)!.push(i);
  });
  const random = seededRandom(seed);
  const ranks = new Map<string, number[]>();
  for (let r = 0; r < resamples; r++) {
    const w = new Float64Array(games.length);
    for (const idx of byEvent.values()) for (let k = 0; k < idx.length; k++) w[idx[Math.floor(random() * idx.length)]!] += 1;
    const fit = collect(d, solve(d, priors, p, w), w);
    const order = [...fit.clubs.values()].filter((c) => rankable.has(c.club)).sort((a, b) => b.rating - a.rating);
    order.forEach((c, i) => {
      if (!ranks.has(c.club)) ranks.set(c.club, []);
      ranks.get(c.club)!.push(i + 1);
    });
  }
  return { ranks, resamples };
}

/** The q-quantile (0..1) of a list, by the nearest-rank method. */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]!;
}
