/**
 * The national club rating's model (DESIGN §52, revised in §53): ridge least squares on capped goal margins, one fit
 * per season across its three age groups. Pure: games and a resolver in, ratings out.
 *
 * - **A game** says side A beat side B by `min(cap, |margin|)` goals (a level game is 0: a shoot-out is a draw). An
 *   indoor game weighs `indoorWeight` (§53.2), a National Indoor Festival game `festivalWeight` (§55.3).
 * - **A side** is what took the field: at a championship (RCC, NCC) a club's one entry per age group, shared across
 *   the season's championships; at a showcase, an indoor event or a festival each team of each event on its own (§51.4: "WC Eagles
 *   U19 1" at Shooting Star is not the side that won the NCC). A team no club claims is a club of its own, rated and
 *   never ranked.
 * - **A named team** (§61): a club's teams keep their names from event to event ("WC Eagles Red"), and a team that did
 *   well at one event tends to at the next. So a side at a showcase or indoor event is one outing of a named team (the
 *   club, the age group, the surface and the name), whose own level its outings share, pulled toward 0 with
 *   `lambdaTeam`. Indoor and outdoor teams of one name are two teams.
 * - **Strength** of a side = the club's program + the club's age-group effect + its named team's level + the side's own
 *   deviation (§53.3, §61). The
 *   program, shared by a club's three age groups, is pulled toward 0 with weight `lambdaProgram`; the age-group effect
 *   toward its prior (last season's, aged up: priorFrom) with `lambdaClub`, or toward 0, an average club, for a club last
 *   season did not see; the side's deviation toward 0 with `lambdaSide`. A team no club claims has no program.
 * - **Depth** (§60): a club's championship side is the best of its teams, so its deviation is pulled not toward 0 but
 *   toward `depthSpread` × the expected largest of k standard normal draws (expectedBest), k the most teams the club
 *   fielded at one event of the age group that season. A club seen with one team at a time has no lift.
 * - **A club's effect** at an age group is program + age-group effect, its teams' average level: what predicts a
 *   showcase or indoor game, where the club need not bring its best (§53.4). **A club's rating** is its championship
 *   side's strength (USA Field Hockey counts a club's best team), or, until that side has played, the strength its depth
 *   expects of it (effect + lift): what predicts a championship game and what ranks clubs.
 * - **Ranges** come from resampling each event's games with replacement and refitting (resampleRanks).
 *
 * The normal equations are solved by conjugate gradients (solveNormal): a season holds thousands of sides, too many for
 * a dense solve two hundred times over.
 */

import { RATING_AGES, type RatingAge } from './events';
import type { RatedGame } from './games';
import type { Resolver } from './identity';

export interface RatingParams {
  /** Margins above this many goals count as this many. */
  cap: number;
  lambdaProgram: number;
  lambdaClub: number;
  lambdaSide: number;
  /** An indoor game's weight against an outdoor one's 1. */
  indoorWeight: number;
  /** A National Indoor Festival game's weight against an outdoor one's 1 (§55.3). */
  festivalWeight: number;
  /** How far last season's club effect carries into this season's prior, per age group (§51.5, §53.5). */
  priorShrink: Record<RatingAge, number>;
  /** Games a club needs this season, in the age group, to be ranked. */
  minGames: number;
  /** The spread of a club's teams around its effect, in goals: what a club's depth lifts its championship side by (§60). */
  depthSpread: number;
  /** The pull toward 0 of a named team's own level, shared by its sides at every event of a surface (§61); 0 for no such term. */
  lambdaTeam: number;
}

/** EXPECTED_BEST[k]: the expected largest of k standard normal draws. */
const EXPECTED_BEST = [0, 0, 0.564, 0.846, 1.029, 1.163, 1.267, 1.352, 1.424, 1.485, 1.539, 1.586, 1.629];

/** How far above a club's average team its best of `depth` teams is expected to be, in spreads (§60): 0 for one team. */
export function expectedBest(depth: number): number {
  return EXPECTED_BEST[Math.min(EXPECTED_BEST.length - 1, Math.max(1, Math.floor(depth)))]!;
}

/** Chosen on 2024-25 to 2026-27 by the forward-chain test (§53, §60): each event predicted from the games before it. */
export const DEFAULT_PARAMS: RatingParams = {
  cap: 5,
  lambdaProgram: 3,
  lambdaClub: 3,
  lambdaSide: 1,
  indoorWeight: 1,
  festivalWeight: 0.25,
  priorShrink: { u14: 1, u16: 1, u19: 1 },
  minGames: 4,
  depthSpread: 2,
  lambdaTeam: 1,
};

export interface SideKey {
  /** The club the side counts for: a club slug, or `team:<event>:<age>:<name>` for a team no club claims. */
  club: string;
  age: RatingAge;
  /** Unique within the fit. */
  side: string;
  /** The side's event, or null for a championship side. */
  event: string | null;
  attached: boolean;
  /** The named team the side is one outing of (§61): club, age group, surface and name; null for a championship side or a team no club claims. */
  team: string | null;
}

/** A game's weight in the fit: an outdoor game's 1, or the indoor or festival weight (§53.2, §55.3). */
export function gameWeight(game: RatedGame, p: RatingParams): number {
  if (game.role === 'indoor') return p.indoorWeight;
  if (game.role === 'festival') return p.festivalWeight;
  return 1;
}

/**
 * The side a team in a game is. A team's name keys it with its letter case folded: an event that prints one team two
 * ways ("Elite U16 Black" in the pools, "ELITE U16 Black" in the tiers) fields one side, under both printed names.
 */
export function sideOf(game: RatedGame, team: string, resolver: Resolver): SideKey {
  const club = resolver.resolve(team).club;
  const { age } = game;
  const name = team.trim().toLowerCase();
  if (club === null) {
    const key = `team:${game.event}:${age}:${name}`;
    return { club: key, age, side: key, event: game.event, attached: false, team: null };
  }
  if (game.role === 'championship') return { club, age, side: `${club}|${age}|championship`, event: null, attached: true, team: null };
  const surface = game.role === 'showcase' ? 'outdoor' : 'indoor';
  return { club, age, side: `${club}|${age}|${game.event}|${name}`, event: game.event, attached: true, team: `${club}|${age}|${surface}|${name}` };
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
  /** The program shared by the club's age groups (0 for a team no club claims). */
  program: number;
  /** Program + age-group effect: the prior's subject next season, and the showcase predictor. */
  effect: number;
  /** The championship side's strength, or the strength the club's depth expects of it (§60); a team no club claims, its own. */
  rating: number;
  /** The most teams the club fielded at one event of the age group (1 when only its championship side played). */
  depth: number;
  /** Each named team's own level (§61), by SideKey.team: what a later outing of the team starts from. */
  teams: Map<string, number>;
  games: number;
  events: string[];
  sides: SideResult[];
}

/** One age group of a season's fit. */
export interface Fit {
  clubs: Map<string, ClubResult>;
}

export type SeasonFit = Record<RatingAge, Fit>;

/** Club priors for one age group: club slug → prior club effect. */
export type Priors = ReadonlyMap<string, number>;
export type SeasonPriors = Readonly<Record<RatingAge, Priors>>;

interface Row {
  /** Parameter indexes with their coefficients (+1 side A, −1 side B), merged and nonzero. */
  idx: Int32Array;
  coef: Float64Array;
  y: number;
  /** The game's own weight (indoor or not). */
  w: number;
}

interface Design {
  programs: string[];
  /** `${club}|${age}` → the most teams the club fielded at one event (championship sides apart). */
  depth: Map<string, number>;
  /** SideKey.team values, when lambdaTeam is set. */
  teams: string[];
  /** `${club}|${age}`. */
  clubAges: Array<{ club: string; age: RatingAge }>;
  sides: SideKey[];
  rows: Row[];
  teamsOf: Map<string, Set<string>>;
  gamesOf: Map<string, number>;
  /** `${club}|${age}` → the indexes of its games, each once (two of its teams meeting is one game of the club's). */
  clubGames: Map<string, number[]>;
  /** `${club}|${age}` → events. */
  eventsOf: Map<string, Set<string>>;
}

const clubAgeKey = (club: string, age: RatingAge) => `${club}|${age}`;

function design(games: readonly RatedGame[], resolver: Resolver, p: RatingParams): Design {
  const programIndex = new Map<string, number>();
  const clubAgeIndex = new Map<string, number>();
  const sideIndex = new Map<string, number>();
  const clubAges: Design['clubAges'] = [];
  const sides: SideKey[] = [];
  const teamsOf = new Map<string, Set<string>>();
  const gamesOf = new Map<string, number>();
  const eventsOf = new Map<string, Set<string>>();
  const clubGames = new Map<string, number[]>();
  const keyed: Array<{ ab: [SideKey, SideKey]; y: number; w: number }> = [];
  const teamIndex = new Map<string, number>();
  games.forEach((g, gi) => {
    const ab: [SideKey, SideKey] = [sideOf(g, g.teams[0], resolver), sideOf(g, g.teams[1], resolver)];
    ab.forEach((s, k) => {
      if (s.attached && !programIndex.has(s.club)) programIndex.set(s.club, programIndex.size);
      const ca = clubAgeKey(s.club, s.age);
      if (!clubAgeIndex.has(ca)) {
        clubAgeIndex.set(ca, clubAgeIndex.size);
        clubAges.push({ club: s.club, age: s.age });
      }
      if (!sideIndex.has(s.side)) {
        sideIndex.set(s.side, sideIndex.size);
        sides.push(s);
        teamsOf.set(s.side, new Set());
      }
      if (p.lambdaTeam > 0 && s.team !== null && !teamIndex.has(s.team)) teamIndex.set(s.team, teamIndex.size);
      teamsOf.get(s.side)!.add(g.teams[k]!.trim());
      gamesOf.set(s.side, (gamesOf.get(s.side) ?? 0) + 1);
      if (!eventsOf.has(ca)) eventsOf.set(ca, new Set());
      eventsOf.get(ca)!.add(g.event);
      if (!clubGames.has(ca)) clubGames.set(ca, []);
      const list = clubGames.get(ca)!;
      if (list.at(-1) !== gi) list.push(gi);
    });
    const margin = g.score[0] - g.score[1];
    keyed.push({ ab, y: Math.max(-p.cap, Math.min(p.cap, margin)), w: gameWeight(g, p) });
  });
  const nP = programIndex.size;
  const nC = clubAgeIndex.size;
  const nS = sideIndex.size;
  const rows = keyed.map(({ ab, y, w }): Row => {
    const v = new Map<number, number>();
    ab.forEach((s, k) => {
      const sign = k === 0 ? 1 : -1;
      const add = (i: number) => v.set(i, (v.get(i) ?? 0) + sign);
      if (s.attached) add(programIndex.get(s.club)!);
      add(nP + clubAgeIndex.get(clubAgeKey(s.club, s.age))!);
      add(nP + nC + sideIndex.get(s.side)!);
      if (p.lambdaTeam > 0 && s.team !== null) add(nP + nC + nS + teamIndex.get(s.team)!);
    });
    const kept = [...v].filter(([, c]) => c !== 0);
    return { idx: Int32Array.from(kept.map(([i]) => i)), coef: Float64Array.from(kept.map(([, c]) => c)), y, w };
  });
  const fielded = new Map<string, number>();
  const depth = new Map<string, number>();
  for (const s of sides) {
    if (!s.attached || s.event === null) continue;
    const ca = clubAgeKey(s.club, s.age);
    const k = (fielded.get(`${ca}|${s.event}`) ?? 0) + 1;
    fielded.set(`${ca}|${s.event}`, k);
    depth.set(ca, Math.max(depth.get(ca) ?? 1, k));
  }
  return { programs: [...programIndex.keys()], depth, teams: [...teamIndex.keys()], clubAges, sides, rows, teamsOf, gamesOf, clubGames, eventsOf };
}

/**
 * Solves A x = b for a symmetric positive-definite A given as a product (`apply(x, out)` writes A x into out) by
 * conjugate gradients with the diagonal as preconditioner, from `start` (or 0). Stops when the residual is below
 * `tol` times |b|; throws if it has not after `maxIterations`.
 */
export function solveNormal(
  apply: (x: Float64Array, out: Float64Array) => void,
  diagonal: Float64Array,
  b: Float64Array,
  start?: Float64Array,
  tol = 1e-12,
  maxIterations = 10 * b.length + 100,
): Float64Array {
  const n = b.length;
  const x = start ? new Float64Array(start) : new Float64Array(n);
  const bNorm = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  if (bNorm === 0) return new Float64Array(n);
  const r = new Float64Array(n);
  const ap = new Float64Array(n);
  apply(x, ap);
  for (let i = 0; i < n; i++) r[i] = b[i]! - ap[i]!;
  const z = new Float64Array(n);
  for (let i = 0; i < n; i++) z[i] = r[i]! / diagonal[i]!;
  const d = new Float64Array(z);
  let rz = 0;
  for (let i = 0; i < n; i++) rz += r[i]! * z[i]!;
  for (let it = 0; it <= maxIterations; it++) {
    let rr = 0;
    for (let i = 0; i < n; i++) rr += r[i]! * r[i]!;
    if (Math.sqrt(rr) <= tol * bNorm) return x;
    apply(d, ap);
    let dAd = 0;
    for (let i = 0; i < n; i++) dAd += d[i]! * ap[i]!;
    const alpha = rz / dAd;
    for (let i = 0; i < n; i++) {
      x[i] += alpha * d[i]!;
      r[i] -= alpha * ap[i]!;
      z[i] = r[i]! / diagonal[i]!;
    }
    let rzNext = 0;
    for (let i = 0; i < n; i++) rzNext += r[i]! * z[i]!;
    const beta = rzNext / rz;
    rz = rzNext;
    for (let i = 0; i < n; i++) d[i] = z[i]! + beta * d[i]!;
  }
  throw new Error('club rating: the normal equations did not converge');
}

/** What a club's depth lifts its championship side by, in goals. */
const lift = (depth: number | undefined, p: RatingParams) => p.depthSpread * expectedBest(depth ?? 1);

const EMPTY_PRIORS: SeasonPriors = { u14: new Map(), u16: new Map(), u19: new Map() };

function solve(d: Design, priors: SeasonPriors, p: RatingParams, weights?: ArrayLike<number>, start?: Float64Array): Float64Array {
  const nP = d.programs.length;
  const nC = d.clubAges.length;
  const nS = d.sides.length;
  const n = nP + nC + nS + d.teams.length;
  const penalty = new Float64Array(n);
  const b = new Float64Array(n);
  penalty.fill(p.lambdaProgram, 0, nP);
  d.clubAges.forEach(({ club, age }, i) => {
    penalty[nP + i] = p.lambdaClub;
    b[nP + i] = p.lambdaClub * (priors[age].get(club) ?? 0);
  });
  penalty.fill(p.lambdaSide, nP + nC, nP + nC + nS);
  penalty.fill(p.lambdaTeam, nP + nC + nS);
  d.sides.forEach((s, k) => {
    if (s.attached && s.event === null) b[nP + nC + k] = p.lambdaSide * lift(d.depth.get(clubAgeKey(s.club, s.age)), p);
  });
  const diagonal = new Float64Array(penalty);
  const rw = d.rows.map((row, r) => row.w * (weights ? weights[r]! : 1));
  d.rows.forEach((row, r) => {
    const w = rw[r]!;
    if (w === 0) return;
    for (let k = 0; k < row.idx.length; k++) {
      b[row.idx[k]!] += w * row.coef[k]! * row.y;
      diagonal[row.idx[k]!] += w * row.coef[k]! * row.coef[k]!;
    }
  });
  const apply = (x: Float64Array, out: Float64Array) => {
    for (let i = 0; i < n; i++) out[i] = penalty[i]! * x[i]!;
    d.rows.forEach((row, r) => {
      const w = rw[r]!;
      if (w === 0) return;
      let s = 0;
      for (let k = 0; k < row.idx.length; k++) s += row.coef[k]! * x[row.idx[k]!]!;
      s *= w;
      for (let k = 0; k < row.idx.length; k++) out[row.idx[k]!] += s * row.coef[k]!;
    });
  };
  return solveNormal(apply, diagonal, b, start);
}

function collect(d: Design, x: Float64Array, p: RatingParams, weights?: ArrayLike<number>): SeasonFit {
  const nP = d.programs.length;
  const nC = d.clubAges.length;
  const programIdx = new Map(d.programs.map((c, i) => [c, i]));
  const clubAgeIdx = new Map(d.clubAges.map(({ club, age }, i) => [clubAgeKey(club, age), i]));
  const teamIdx = new Map(d.teams.map((t, i) => [t, i]));
  const teamBase = nP + nC + d.sides.length;
  const played = new Map<string, number>();
  if (weights) {
    d.rows.forEach((row, r) => {
      if (!weights[r]) return;
      for (const i of row.idx) {
        if (i < nP + nC || i >= nP + nC + d.sides.length) continue;
        const side = d.sides[i - nP - nC]!.side;
        played.set(side, (played.get(side) ?? 0) + weights[r]!);
      }
    });
  }
  const out = Object.fromEntries(RATING_AGES.map((age) => [age, { clubs: new Map<string, ClubResult>() }])) as SeasonFit;
  d.sides.forEach((s, k) => {
    const games = weights ? (played.get(s.side) ?? 0) : d.gamesOf.get(s.side)!;
    if (games === 0) return;
    const ca = clubAgeKey(s.club, s.age);
    const program = s.attached ? x[programIdx.get(s.club)!]! : 0;
    const effect = program + x[nP + clubAgeIdx.get(ca)!]!;
    const ti = s.team === null ? undefined : teamIdx.get(s.team);
    const team = ti === undefined ? 0 : x[teamBase + ti]!;
    const strength = effect + team + x[nP + nC + k]!;
    const clubs = out[s.age].clubs;
    let club = clubs.get(s.club);
    if (!club) {
      // Until its championship side is met below, an attached club rates what its depth expects of that side.
      const depth = d.depth.get(ca) ?? 1;
      club = { club: s.club, attached: s.attached, program, effect, rating: s.attached ? effect + lift(depth, p) : -Infinity, depth, teams: new Map(), games: 0, events: [...d.eventsOf.get(ca)!], sides: [] };
      clubs.set(s.club, club);
    }
    if (ti !== undefined) club.teams.set(s.team!, team);
    club.sides.push({ side: s.side, club: s.club, event: s.event, teams: [...d.teamsOf.get(s.side)!], strength, games });
    if (!s.attached) club.rating = Math.max(club.rating, strength);
    else if (s.event === null) club.rating = strength;
  });
  for (const age of RATING_AGES) {
    for (const c of out[age].clubs.values()) {
      const idx = d.clubGames.get(clubAgeKey(c.club, age))!;
      c.games = weights ? idx.reduce((n, i) => n + weights[i]!, 0) : idx.length;
    }
  }
  for (const age of RATING_AGES) for (const c of out[age].clubs.values()) c.sides.sort((a, b) => b.strength - a.strength);
  return out;
}

/** Fits one season's games, all age groups at once. Games of other seasons must already be filtered out. */
export function fitSeason(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors = EMPTY_PRIORS,
  p: RatingParams = DEFAULT_PARAMS,
): SeasonFit {
  const d = design(games, resolver, p);
  return collect(d, solve(d, priors, p), p);
}

/**
 * The strength the rating gives one team of a game before it is played (§53.4, §60): at a championship the club's
 * rating (its championship side's strength once it has played, till then what its depth expects of it), and at a
 * showcase or indoor event the club's effect, plus the named team's level when the team has played before (§61); else
 * the club's prior. Undefined for a team no club claims, or a club
 * neither the fit nor the prior knows.
 */
export function predictStrength(fit: SeasonFit, priors: SeasonPriors, game: RatedGame, team: string, resolver: Resolver): number | undefined {
  const side = sideOf(game, team, resolver);
  if (!side.attached) return undefined;
  const club = fit[game.age].clubs.get(side.club);
  if (club) {
    return game.role === 'championship' ? club.rating : club.effect + (club.teams.get(side.team!) ?? 0);
  }
  return priors[game.age].get(side.club);
}

/**
 * The priors a new season starts from (§51.5): each age group is two birth cohorts and half of it moves up every
 * August 1, so a club's new U-16 is half its old U-16 and half its old U-14, its U-19 half its old U-19 and half its old
 * U-16, and its U-14 its old U-14 (U-12 is not rated), each times `priorShrink`. A club seen in only one of the two
 * takes that one.
 */
export function priorFrom(previous: SeasonFit, p: RatingParams = DEFAULT_PARAMS): Record<RatingAge, Map<string, number>> {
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

/** Per age group: club → its rank in each resampling it played in. */
export type RankDraws = Record<RatingAge, Map<string, number[]>>;

/**
 * Resamples each event's games of each age group with replacement (`resamples` times), refits the season with the
 * same priors and ranks each age group's `rankable` clubs by rating. A resampled game drawn k times weighs k.
 */
export function resampleRanks(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors,
  rankable: Readonly<Record<RatingAge, ReadonlySet<string>>>,
  resamples: number,
  seed: number,
  p: RatingParams = DEFAULT_PARAMS,
): RankDraws {
  const d = design(games, resolver, p);
  const full = solve(d, priors, p);
  const groups = new Map<string, number[]>();
  games.forEach((g, i) => {
    const key = `${g.event}|${g.age}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(i);
  });
  const random = seededRandom(seed);
  const ranks = Object.fromEntries(RATING_AGES.map((age) => [age, new Map<string, number[]>()])) as RankDraws;
  for (let r = 0; r < resamples; r++) {
    const w = new Float64Array(games.length);
    for (const idx of groups.values()) for (let k = 0; k < idx.length; k++) w[idx[Math.floor(random() * idx.length)]!] += 1;
    const fit = collect(d, solve(d, priors, p, w, full), p, w);
    for (const age of RATING_AGES) {
      const order = [...fit[age].clubs.values()].filter((c) => rankable[age].has(c.club)).sort((a, b) => b.rating - a.rating);
      order.forEach((c, i) => {
        if (!ranks[age].has(c.club)) ranks[age].set(c.club, []);
        ranks[age].get(c.club)!.push(i + 1);
      });
    }
  }
  return ranks;
}

/** The q-quantile (0..1) of a list, by the nearest-rank method. */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]!;
}
