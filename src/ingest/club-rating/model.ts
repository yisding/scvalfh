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
 * - **Depth** (§60, §64.2, §66): a club's championship side is the best of its teams, so its deviation is pulled not
 *   toward 0 but toward `depthSpread` × the expected largest of k standard normal draws (expectedBest), k the club's
 *   depth: the teams it fielded at its two deepest events of the age group that season, averaged, an indoor team counting
 *   `indoorTeam` of an outdoor one (an indoor squad is smaller). A second event not yet played counts as one team, so
 *   depth shown once is half believed; and a club seen with one team at a time has no lift, however many events it plays.
 * - **A club's effect** at an age group is program + age-group effect, its teams' average level: what predicts a
 *   showcase or indoor game, where the club need not bring its best (§53.4). **A club's rating** is its championship
 *   side's strength (USA Field Hockey counts a club's best team), or, until that side has played, the strength its depth
 *   expects of it (effect + lift): what predicts a championship game and what ranks clubs.
 * - **An open team** (§68.2) plays in one division for high school girls of every age (the Winter Escape's), and is no age
 *   group's: its strength is the club's program + half its U-16 and half its U-19 age-group effects + the named team's
 *   level + the side's deviation, so one game tells about both ages, half as much each. It shows no depth, and its games
 *   are not games of either age group (minGames).
 * - **7v7 and co-ed teams** (§70): a game seven or six a side (`small`) weighs what an 11v11 one does, and an indoor
 *   game of a division co-ed teams play in (`coed`) what a National Indoor Festival's does. Each tells about the club's
 *   level at the age group through a named team and a side of its own, never an eleven's of the same name; it shows no
 *   depth. 7v7 games count toward `minGames`, co-ed indoor ones do not (§70.2). A club that brings an eleven to the same event keeps its
 *   stronger players for it, so its 7v7 side there is expected `reserve` goals below the club's level.
 * - **How sure it is** (§64.3): the pulls are a prior, so the fit is the middle of a distribution over every strength at
 *   once, with covariance `strengthVar` × the inverse of the normal equations. Rank ranges are ranks in draws from it
 *   (drawRanks): a club with few games, or one starting from last season alone, is as unsure as it should be. They say
 *   where a club stands today, by the same rating it is ranked by, not where its championship side will finish (§65).
 * - **Odds** (§64.4): a game's margin is normal around the difference of the two strengths, with the variance of that
 *   difference plus the game's own (`gameVar`); within `drawMargin` goals of level is a draw (gameOdds).
 *
 * - **Pools drawn by strength** (§72.2): where an organizer puts like with like (Shooting Star, the National Hockey
 *   Festival), being put together says two teams are close, as one more look at them level would: the forecast margin and
 *   its variance are both multiplied by `seededMargin`. The favourite stays the favourite; ratings do not read it.
 *
 * The normal equations are solved by conjugate gradients (solveNormal): a season holds thousands of sides, too many for
 * a dense solve two hundred times over.
 */

import {
  OPEN_AGES,
  RATING_AGES,
  type DivisionKind,
  type GameAge,
  type GameRole,
  type RatingAge,
} from '../../domain/club-rating/rated-events';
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
  /** What one indoor team counts for in a club's depth, against an outdoor team's 1 (§64.2). */
  indoorTeam: number;
  /** How much of a club's depth its second-deepest event decides, the deepest deciding the rest (§66). */
  secondEvent: number;
  /** The pull toward 0 of a named team's own level, shared by its sides at every event of a surface (§61); 0 for no such term. */
  lambdaTeam: number;
  /** How far below its club's level a 7v7 side is expected to play where the club also has an eleven, in goals (§70.3). */
  reserve: number;
  /** What a forecast margin and its variance are multiplied by where pools were drawn by strength (§72.2); it moves odds, never a rating. */
  seededMargin: number;
  /** The variance of a strength per unit of the normal equations' inverse, in goals squared (§64.3). */
  strengthVar: number;
  /** A game's own variance, in goals squared, whatever the two strengths (§64.4); a co-ed indoor game's is a festival's (§70.2). */
  gameVar: { outdoor: number; indoor: number; festival: number; small: number };
  /** A margin this near level, in goals, is a draw (§64.4). */
  drawMargin: number;
}

/** EXPECTED_BEST[k]: the expected largest of k standard normal draws. */
const EXPECTED_BEST = [0, 0, 0.564, 0.846, 1.029, 1.163, 1.267, 1.352, 1.424, 1.485, 1.539, 1.586, 1.629];

/**
 * How far above a club's average team its best of `depth` teams is expected to be, in spreads (§60): 0 for one team. A
 * depth between two whole numbers (indoor teams count for less than one, §64.2) is read between their values.
 */
export function expectedBest(depth: number): number {
  const k = Math.min(EXPECTED_BEST.length - 1, Math.max(1, depth));
  const below = Math.floor(k);
  const at = EXPECTED_BEST[below]!;
  return k === below ? at : at + (k - below) * (EXPECTED_BEST[below + 1]! - at);
}

/** How many teams a club fielded at one event of the age group (championship sides apart). */
export interface Showing {
  event: string;
  surface: 'outdoor' | 'indoor';
  teams: number;
}

const showingDepth = (s: Showing | undefined, p: RatingParams) => (s === undefined ? 1 : Math.max(1, s.teams * (s.surface === 'indoor' ? p.indoorTeam : 1)));

/** A club's showings, deepest first, counted in outdoor teams; events of one depth by name, so a rebuild is identical. */
export function deepestFirst(showings: readonly Showing[], p: RatingParams): Showing[] {
  return [...showings].sort((a, b) => showingDepth(b, p) - showingDepth(a, p) || b.teams - a.teams || (a.event < b.event ? -1 : 1));
}

/**
 * A club's depth in outdoor teams (§64.2, §66): its deepest event and its second, weighed by `secondEvent`. A second it
 * has not played is one team, as one it played with one team is: depth has to be shown twice, and going to more events
 * never adds to it by itself.
 */
export function depthOf(showings: readonly Showing[] | undefined, p: RatingParams): number {
  const [first, second] = deepestFirst(showings ?? [], p);
  return (1 - p.secondEvent) * showingDepth(first, p) + p.secondEvent * showingDepth(second, p);
}

/** Chosen on 2024-25 to 2026-27 by the forward-chain test (§53, §60, §64, §66, §70): each event predicted from the games before it. */
export const DEFAULT_PARAMS: RatingParams = {
  cap: 5,
  lambdaProgram: 3,
  lambdaClub: 3,
  lambdaSide: 1,
  indoorWeight: 1,
  festivalWeight: 0.25,
  priorShrink: { u14: 1, u16: 1, u19: 1 },
  minGames: 4,
  depthSpread: 3,
  indoorTeam: 0.8,
  secondEvent: 0.5,
  lambdaTeam: 1,
  reserve: 1,
  seededMargin: 0.6,
  strengthVar: 1,
  gameVar: { outdoor: 3.1, indoor: 4.7, festival: 27, small: 10 },
  drawMargin: 0.4,
};

export interface SideKey {
  /** The club the side counts for: a club slug, or `team:<event>:<age>:<name>` for a team no club claims. */
  club: string;
  age: GameAge;
  /** Unique within the fit. */
  side: string;
  /** The side's event, or null for a championship side. */
  event: string | null;
  attached: boolean;
  /** The named team the side is one outing of (§61): club, age group, surface (or division kind) and name; null for a championship side or a team no club claims. */
  team: string | null;
  /** Where the club's team played, for its depth; null for a championship side, an open, 7v7 or co-ed team or a team no club claims. */
  surface: 'outdoor' | 'indoor' | null;
  /** Its division's kind, for a 7v7 or co-ed team (§70). */
  kind: DivisionKind | null;
}

/** A game's weight in the fit: an outdoor game's 1 (a 7v7 one's too, §70.2), or the indoor or festival weight (§53.2, §55.3). */
export function gameWeight(game: RatedGame, p: RatingParams): number {
  if (game.role === 'indoor') return p.indoorWeight;
  if (game.role === 'festival' || game.role === 'coed') return p.festivalWeight;
  return 1;
}

const kindOf = (role: GameRole): DivisionKind | null => (role === 'small' || role === 'coed' ? role : null);

/**
 * The side a team in a game is. A team's name keys it with its letter case folded: an event that prints one team two
 * ways ("Elite U16 Black" in the pools, "ELITE U16 Black" in the tiers) fields one side, under both printed names. One
 * name in an event's 11v11 and 7v7 divisions ("Warhawks U14" at the 2026 Sunshine Showcase) is two sides.
 */
export function sideOf(game: RatedGame, team: string, resolver: Resolver): SideKey {
  const club = resolver.resolve(team).club;
  const { age } = game;
  const kind = kindOf(game.role);
  const name = `${kind === null ? '' : `${kind}:`}${team.trim().toLowerCase()}`;
  if (club === null) {
    const key = `team:${game.event}:${age}:${name}`;
    return { club: key, age, side: key, event: game.event, attached: false, team: null, surface: null, kind };
  }
  if (game.role === 'championship') return { club, age, side: `${club}|${age}|championship`, event: null, attached: true, team: null, surface: null, kind };
  const surface = game.role === 'showcase' ? 'outdoor' : 'indoor';
  return {
    club,
    age,
    side: `${club}|${age}|${game.event}|${name}`,
    event: game.event,
    attached: true,
    team: `${club}|${age}|${kind ?? surface}|${name}`,
    surface: age === 'open' || kind !== null ? null : surface,
    kind,
  };
}

const elevenKey = (event: string, age: GameAge, club: string) => `${event}|${age}|${club}`;

/** The clubs that bring an eleven to each showcase, by event and age group: where a 7v7 side of theirs is the reserve (§70.3). */
function elevens(games: readonly RatedGame[], resolver: Resolver): Set<string> {
  const out = new Set<string>();
  for (const g of games) {
    if (g.role !== 'showcase') continue;
    for (const team of g.teams) {
      const { club } = resolver.resolve(team);
      if (club !== null) out.add(elevenKey(g.event, g.age, club));
    }
  }
  return out;
}

/** How far below its club's level a side is expected to play, in goals (§70.3): `reserve` for a 7v7 side beside its club's eleven. */
function heldBack(s: SideKey, eleven: ReadonlySet<string>, p: RatingParams): number {
  return s.kind === 'small' && s.attached && eleven.has(elevenKey(s.event!, s.age, s.club)) ? p.reserve : 0;
}

/**
 * The age-group effects a side's strength reads, and how much of each: its own age group's alone, an open team's club's
 * U-16 and U-19 in equal parts (§68.2). A team no club claims has one of its own, whatever its division.
 */
function levelsOf(s: SideKey): ReadonlyArray<{ age: GameAge; share: number }> {
  if (s.age !== 'open' || !s.attached) return [{ age: s.age, share: 1 }];
  return OPEN_AGES.map((age) => ({ age, share: 1 / OPEN_AGES.length }));
}

export interface SideResult {
  side: string;
  club: string;
  event: string | null;
  /** A 7v7 or co-ed side's division kind (§70). */
  kind: DivisionKind | null;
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
  /** The club's depth in outdoor teams (depthOf): 1 when only its championship side played. */
  depth: number;
  /** The club's teams at each showcase, festival and indoor event, deepest first. */
  showings: Showing[];
  /** Each named team's own level (§61), by SideKey.team: what a later outing of the team starts from. */
  teams: Map<string, number>;
  /** Its games in the age group, its 7v7 and co-ed teams' apart. `minGames` counts these and `smallGames`. */
  games: number;
  /** Its open teams' games (§68.2), the same for its U-16 and U-19. */
  openGames: number;
  /** Its 7v7 teams' games in the age group, and its co-ed indoor teams' (§70). */
  smallGames: number;
  coedGames: number;
  events: string[];
  /** Its sides in the age group, 7v7 and co-ed ones too, and its open teams at U-16 and U-19 alike. */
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
  /** Parameter indexes with their coefficients (+1 side A, −1 side B; an open team's shares, §68.2), merged and nonzero. */
  idx: Int32Array;
  coef: Float64Array;
  y: number;
  /** The game's own weight (indoor or not). */
  w: number;
}

interface Design {
  programs: string[];
  /** `${club}|${age}` → how many teams the club fielded at each event (championship sides apart). */
  showings: Map<string, Showing[]>;
  /** SideKey.team values, when lambdaTeam is set. */
  teams: string[];
  /** `${club}|${age}`; the age `open` is only a team's that no club claims. */
  clubAges: Array<{ club: string; age: GameAge }>;
  sides: SideKey[];
  rows: Row[];
  teamsOf: Map<string, Set<string>>;
  gamesOf: Map<string, number>;
  /** playedKey → the indexes of the club's games of that age (`open` too) and kind, each once (two of its teams meeting is one game of the club's). */
  clubGames: Map<string, number[]>;
  /** What each side's deviation is pulled toward because it is held back (heldBack), or 0. */
  held: number[];
  /** `${club}|${age}` → events. */
  eventsOf: Map<string, Set<string>>;
}

const clubAgeKey = (club: string, age: GameAge) => `${club}|${age}`;
const playedKey = (club: string, age: GameAge, kind: DivisionKind | null) => `${club}|${age}|${kind ?? ''}`;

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
      for (const { age } of levelsOf(s)) {
        const ca = clubAgeKey(s.club, age);
        if (!clubAgeIndex.has(ca)) {
          clubAgeIndex.set(ca, clubAgeIndex.size);
          clubAges.push({ club: s.club, age });
        }
        if (!eventsOf.has(ca)) eventsOf.set(ca, new Set());
        eventsOf.get(ca)!.add(g.event);
      }
      if (!sideIndex.has(s.side)) {
        sideIndex.set(s.side, sideIndex.size);
        sides.push(s);
        teamsOf.set(s.side, new Set());
      }
      if (p.lambdaTeam > 0 && s.team !== null && !teamIndex.has(s.team)) teamIndex.set(s.team, teamIndex.size);
      teamsOf.get(s.side)!.add(g.teams[k]!.trim());
      gamesOf.set(s.side, (gamesOf.get(s.side) ?? 0) + 1);
      const played = playedKey(s.club, s.age, s.kind);
      if (!clubGames.has(played)) clubGames.set(played, []);
      const list = clubGames.get(played)!;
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
      const add = (i: number, share = 1) => v.set(i, (v.get(i) ?? 0) + sign * share);
      if (s.attached) add(programIndex.get(s.club)!);
      for (const { age, share } of levelsOf(s)) add(nP + clubAgeIndex.get(clubAgeKey(s.club, age))!, share);
      add(nP + nC + sideIndex.get(s.side)!);
      if (p.lambdaTeam > 0 && s.team !== null) add(nP + nC + nS + teamIndex.get(s.team)!);
    });
    const kept = [...v].filter(([, c]) => c !== 0);
    return { idx: Int32Array.from(kept.map(([i]) => i)), coef: Float64Array.from(kept.map(([, c]) => c)), y, w };
  });
  const showings = new Map<string, Showing[]>();
  for (const s of sides) {
    if (s.surface === null) continue;
    const ca = clubAgeKey(s.club, s.age);
    if (!showings.has(ca)) showings.set(ca, []);
    const shown = showings.get(ca)!.find((x) => x.event === s.event);
    if (shown) shown.teams += 1;
    else showings.get(ca)!.push({ event: s.event!, surface: s.surface, teams: 1 });
  }
  const eleven = elevens(games, resolver);
  const held = sides.map((s) => heldBack(s, eleven, p));
  return { programs: [...programIndex.keys()], showings, teams: [...teamIndex.keys()], clubAges, sides, rows, teamsOf, gamesOf, clubGames, held, eventsOf };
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
export const lift = (showings: readonly Showing[] | undefined, p: RatingParams) => p.depthSpread * expectedBest(depthOf(showings, p));

const EMPTY_PRIORS: SeasonPriors = { u14: new Map(), u16: new Map(), u19: new Map() };

/** Where each kind of parameter starts in the solution: programs, club age groups, sides, named teams. */
const offsets = (d: Design) => {
  const clubAge = d.programs.length;
  const side = clubAge + d.clubAges.length;
  const team = side + d.sides.length;
  return { clubAge, side, team, n: team + d.teams.length };
};

/** A season's normal equations: the matrix as a product, its diagonal, each parameter's pull and what it is pulled toward. */
interface System {
  n: number;
  apply: (x: Float64Array, out: Float64Array) => void;
  diagonal: Float64Array;
  penalty: Float64Array;
  mean: Float64Array;
  /** The right-hand side for these margins (one per row) and prior means. */
  rhs: (margins: ArrayLike<number>, means: Float64Array) => Float64Array;
}

function system(d: Design, priors: SeasonPriors, p: RatingParams): System {
  const at = offsets(d);
  const { n } = at;
  const penalty = new Float64Array(n);
  const mean = new Float64Array(n);
  penalty.fill(p.lambdaProgram, 0, at.clubAge);
  penalty.fill(p.lambdaClub, at.clubAge, at.side);
  penalty.fill(p.lambdaSide, at.side, at.team);
  penalty.fill(p.lambdaTeam, at.team);
  d.clubAges.forEach(({ club, age }, i) => {
    mean[at.clubAge + i] = age === 'open' ? 0 : (priors[age].get(club) ?? 0);
  });
  d.sides.forEach((s, k) => {
    if (s.attached && s.event === null) mean[at.side + k] = lift(d.showings.get(clubAgeKey(s.club, s.age)), p);
    else mean[at.side + k] = -d.held[k]!;
  });
  // The rows end to end, so a product reads three flat arrays.
  const from = new Int32Array(d.rows.length + 1);
  d.rows.forEach((row, r) => (from[r + 1] = from[r]! + row.idx.length));
  const idx = new Int32Array(from[d.rows.length]!);
  const coef = new Float64Array(idx.length);
  const w = Float64Array.from(d.rows, (row) => row.w);
  const diagonal = new Float64Array(penalty);
  d.rows.forEach((row, r) => {
    idx.set(row.idx, from[r]!);
    coef.set(row.coef, from[r]!);
    for (let k = 0; k < row.idx.length; k++) diagonal[row.idx[k]!] += row.w * row.coef[k]! * row.coef[k]!;
  });
  const rows = d.rows.length;
  return {
    n,
    diagonal,
    penalty,
    mean,
    apply(x, out) {
      for (let i = 0; i < n; i++) out[i] = penalty[i]! * x[i]!;
      for (let r = 0; r < rows; r++) {
        const end = from[r + 1]!;
        let s = 0;
        for (let k = from[r]!; k < end; k++) s += coef[k]! * x[idx[k]!]!;
        s *= w[r]!;
        for (let k = from[r]!; k < end; k++) out[idx[k]!] += s * coef[k]!;
      }
    },
    rhs(margins, means) {
      const b = new Float64Array(n);
      for (let i = 0; i < n; i++) b[i] = penalty[i]! * means[i]!;
      for (let r = 0; r < rows; r++) for (let k = from[r]!; k < from[r + 1]!; k++) b[idx[k]!] += w[r]! * coef[k]! * margins[r]!;
      return b;
    },
  };
}

const marginsOf = (d: Design) => Float64Array.from(d.rows, (row) => row.y);

function solve(d: Design, priors: SeasonPriors, p: RatingParams): Float64Array {
  const sys = system(d, priors, p);
  return solveNormal(sys.apply, sys.diagonal, sys.rhs(marginsOf(d), sys.mean));
}

function collect(d: Design, x: Float64Array, p: RatingParams): SeasonFit {
  const at = offsets(d);
  const programIdx = new Map(d.programs.map((c, i) => [c, i]));
  const clubAgeIdx = new Map(d.clubAges.map(({ club, age }, i) => [clubAgeKey(club, age), i]));
  const teamIdx = new Map(d.teams.map((t, i) => [t, i]));
  const out = Object.fromEntries(RATING_AGES.map((age) => [age, { clubs: new Map<string, ClubResult>() }])) as SeasonFit;
  d.sides.forEach((s, k) => {
    const program = s.attached ? x[programIdx.get(s.club)!]! : 0;
    const levels = levelsOf(s).map(({ age, share }) => ({ age, share, effect: program + x[at.clubAge + clubAgeIdx.get(clubAgeKey(s.club, age))!]! }));
    const ti = s.team === null ? undefined : teamIdx.get(s.team);
    const team = ti === undefined ? 0 : x[at.team + ti]!;
    const strength = levels.reduce((sum, l) => sum + l.share * l.effect, 0) + team + x[at.side + k]!;
    for (const { age, effect } of levels) {
      // An open team no club claims is in no age group's fit: it counted only for its opponents.
      if (age === 'open') continue;
      const ca = clubAgeKey(s.club, age);
      const { clubs } = out[age];
      let club = clubs.get(s.club);
      if (!club) {
        // Until its championship side is met below, an attached club rates what its depth expects of that side.
        const showings = d.showings.get(ca) ?? [];
        const openAge = (OPEN_AGES as readonly RatingAge[]).includes(age);
        club = {
          club: s.club,
          attached: s.attached,
          program,
          effect,
          rating: s.attached ? effect + lift(showings, p) : -Infinity,
          depth: depthOf(showings, p),
          showings: deepestFirst(showings, p),
          teams: new Map(),
          games: d.clubGames.get(playedKey(s.club, age, null))?.length ?? 0,
          openGames: openAge ? (d.clubGames.get(playedKey(s.club, 'open', null))?.length ?? 0) : 0,
          smallGames: d.clubGames.get(playedKey(s.club, age, 'small'))?.length ?? 0,
          coedGames: d.clubGames.get(playedKey(s.club, age, 'coed'))?.length ?? 0,
          events: [...d.eventsOf.get(ca)!],
          sides: [],
        };
        clubs.set(s.club, club);
      }
      if (ti !== undefined) club.teams.set(s.team!, team);
      club.sides.push({
        side: s.side,
        club: s.club,
        event: s.event,
        kind: s.kind,
        teams: [...d.teamsOf.get(s.side)!],
        strength,
        games: d.gamesOf.get(s.side)!,
      });
      if (!s.attached) club.rating = Math.max(club.rating, strength);
      else if (s.event === null) club.rating = strength;
    }
  });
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
 * its level before it has played (levelBefore). An open team's is the mean of its club's U-16 and U-19 (§68.2), or the
 * one that is known. Undefined for a team no club claims, or a club neither the fit nor the prior knows at the age.
 */
export function predictStrength(fit: SeasonFit, priors: SeasonPriors, game: RatedGame, team: string, resolver: Resolver): number | undefined {
  const side = sideOf(game, team, resolver);
  if (!side.attached) return undefined;
  if (game.age === 'open') {
    const known = OPEN_AGES.flatMap((age) => fit[age].clubs.get(side.club)?.effect ?? levelBefore(fit, priors, age, side.club) ?? []);
    if (known.length === 0) return undefined;
    const level = OPEN_AGES.map((age) => fit[age].clubs.get(side.club)?.teams.get(side.team!)).find((x) => x !== undefined);
    return known.reduce((a, b) => a + b, 0) / known.length + (level ?? 0);
  }
  const club = fit[game.age].clubs.get(side.club);
  if (club) {
    return game.role === 'championship' ? club.rating : club.effect + (club.teams.get(side.team!) ?? 0);
  }
  return levelBefore(fit, priors, game.age, side.club);
}

/**
 * The level of a club that has not played at an age group this season (§70.1): last season's at the age, plus what the
 * club's other age groups have said of its program this season. That is the fit's own answer: a club's level is program +
 * age-group effect, and an effect with no game of its own is its prior. Undefined for a club last season did not see there.
 */
function levelBefore(fit: SeasonFit, priors: SeasonPriors, age: RatingAge, club: string): number | undefined {
  const prior = priors[age].get(club);
  if (prior === undefined) return undefined;
  const program = RATING_AGES.map((x) => fit[x].clubs.get(club)?.program).find((x) => x !== undefined);
  return prior + (program ?? 0);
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

/** Two independent standard normal draws a call (Box-Muller), one at a time. */
function normalDraws(random: () => number): () => number {
  let spare: number | undefined;
  return () => {
    if (spare !== undefined) {
      const z = spare;
      spare = undefined;
      return z;
    }
    const radius = Math.sqrt(-2 * Math.log(1 - random()));
    const angle = 2 * Math.PI * random();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

/** Per age group: club → its rank in each draw. */
export type RankDraws = Record<RatingAge, Map<string, number[]>>;

/**
 * Ranks each age group's `rankable` clubs in `draws` draws of every strength at once, given the season's games and its
 * priors (§64.3). A draw is exact for the model: each margin is shaken by its own noise and each parameter's prior mean
 * by its prior's, and the season is solved again. Each draw ranks clubs by the rating they are listed by, so a range is
 * about today: how far a championship side that has not played will stand from what its club's depth expects is not in
 * it (§65), though it is in a game's odds (forecastGames). `ratingOf` ranks by another reading of the fit.
 */
export function drawRanks(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors,
  rankable: Readonly<Record<RatingAge, ReadonlySet<string>>>,
  draws: number,
  seed: number,
  p: RatingParams = DEFAULT_PARAMS,
  ratingOf: (club: ClubResult, age: RatingAge) => number = (c) => c.rating,
): RankDraws {
  const d = design(games, resolver, p);
  const sys = system(d, priors, p);
  const margins = marginsOf(d);
  const full = solveNormal(sys.apply, sys.diagonal, sys.rhs(margins, sys.mean));
  const normal = normalDraws(seededRandom(seed));
  const sd = Math.sqrt(p.strengthVar);
  const ranks = Object.fromEntries(RATING_AGES.map((age) => [age, new Map<string, number[]>()])) as RankDraws;
  for (let r = 0; r < draws; r++) {
    // A game that weighs nothing says nothing, so it has no noise to draw (its variance would be infinite).
    const y = margins.map((m, i) => (d.rows[i]!.w === 0 ? m : m + (sd / Math.sqrt(d.rows[i]!.w)) * normal()));
    const means = sys.mean.map((m, i) => m + (sd / Math.sqrt(sys.penalty[i]!)) * normal());
    const fit = collect(d, solveNormal(sys.apply, sys.diagonal, sys.rhs(y, means), full, 1e-6), p);
    for (const age of RATING_AGES) {
      [...fit[age].clubs.values()]
        .filter((c) => rankable[age].has(c.club))
        .map((c) => ({ club: c.club, rating: ratingOf(c, age) }))
        .sort((a, b) => b.rating - a.rating)
        .forEach((c, i) => {
          if (!ranks[age].has(c.club)) ranks[age].set(c.club, []);
          ranks[age].get(c.club)!.push(i + 1);
        });
    }
  }
  return ranks;
}

/** The standard normal distribution function (Abramowitz and Stegun 7.1.26, good to 1e-7). */
function normalCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const tail = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x < 0 ? tail / 2 : 1 - tail / 2;
}

/** The chances of a game's three results, for its first team. */
export interface Odds {
  win: number;
  draw: number;
  loss: number;
}

/** The odds of a game whose predicted margin (first team less second, uncapped) is `margin`, itself uncertain by `variance` (§64.4). */
export function gameOdds(margin: number, variance: number, role: RatedGame['role'], p: RatingParams = DEFAULT_PARAMS): Odds {
  const own = p.gameVar[role === 'championship' || role === 'showcase' ? 'outdoor' : role === 'coed' ? 'festival' : role];
  const sd = Math.sqrt(own + variance);
  const win = 1 - normalCdf((p.drawMargin - margin) / sd);
  const loss = normalCdf((-p.drawMargin - margin) / sd);
  return { win, draw: 1 - win - loss, loss };
}

export interface MarginForecast {
  game: RatedGame;
  /** The predicted margin, first team less second (predictStrength's two strengths). */
  margin: number;
}

export interface GameForecast extends MarginForecast {
  /** How unsure that margin is, from the two strengths alone, in goals squared. */
  variance: number;
  odds: Odds;
}

/**
 * The margins a fit and its priors predict for `upcoming`, nearer level where pools were drawn by strength (§72.2). A game of a team no club claims, of two teams of one club, or
 * of a club neither the season nor the priors know is left out. Which clubs bring an eleven, and so hold back their 7v7
 * sides (§70.3), is read from `upcoming` too: an event's entries are known before it is played.
 */
export function forecastMargins(
  fit: SeasonFit,
  priors: SeasonPriors,
  upcoming: readonly RatedGame[],
  resolver: Resolver,
  p: RatingParams = DEFAULT_PARAMS,
): MarginForecast[] {
  const eleven = elevens(upcoming, resolver);
  return upcoming.flatMap((game) => {
    const [x, y] = game.teams;
    const [sx, sy] = [sideOf(game, x, resolver), sideOf(game, y, resolver)];
    if (sx.club === sy.club) return [];
    const a = predictStrength(fit, priors, game, x, resolver);
    const b = predictStrength(fit, priors, game, y, resolver);
    return a === undefined || b === undefined ? [] : [{ game, margin: (a - heldBack(sx, eleven, p) - (b - heldBack(sy, eleven, p))) * (game.seeded ? p.seededMargin : 1) }];
  });
}

/**
 * forecastMargins of `upcoming` from a season's games so far (all of one season, none of them in `upcoming`), with each
 * margin's uncertainty and the odds the two make (§64.4).
 */
export function forecastGames(
  soFar: readonly RatedGame[],
  upcoming: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors = EMPTY_PRIORS,
  p: RatingParams = DEFAULT_PARAMS,
): GameForecast[] {
  const d = design(soFar, resolver, p);
  const sys = system(d, priors, p);
  const fit = collect(d, solveNormal(sys.apply, sys.diagonal, sys.rhs(marginsOf(d), sys.mean)), p);
  const at = offsets(d);
  const programIdx = new Map(d.programs.map((c, i) => [c, i]));
  const clubAgeIdx = new Map(d.clubAges.map(({ club, age }, i) => [clubAgeKey(club, age), at.clubAge + i]));
  const sideIdx = new Map(d.sides.map((s, i) => [s.side, at.side + i]));
  const teamIdx = new Map(d.teams.map((t, i) => [t, at.team + i]));
  /** A team as the parameters it reads, the inverse applied to them, and the variance of the ones the season has not met. */
  interface Reading {
    /** Each parameter's index and share (1 but for an open team's two age-group effects). */
    params: Array<[number, number]>;
    inverse: Float64Array | null;
    unmet: number;
  }
  const readings = new Map<string, Reading>();
  // A variance's error is the square of the solution's, so a loose tolerance is within 0.2% of an exact one.
  const reading = (game: RatedGame, team: string): Reading => {
    const s = sideOf(game, team, resolver);
    const cached = readings.get(s.team ?? s.side);
    if (cached) return cached;
    const params: Reading['params'] = [];
    let unmet = 0;
    const read = (i: number | undefined, lambda: number, share = 1) => (i === undefined ? (unmet += share ** 2 / lambda) : params.push([i, share]));
    read(programIdx.get(s.club), p.lambdaProgram);
    for (const { age, share } of levelsOf(s)) read(clubAgeIdx.get(clubAgeKey(s.club, age)), p.lambdaClub, share);
    if (s.event === null) read(sideIdx.get(s.side), p.lambdaSide);
    else {
      // A showcase or indoor side is new at every event; its named team may not be.
      unmet += 1 / p.lambdaSide;
      if (p.lambdaTeam > 0) read(teamIdx.get(s.team!), p.lambdaTeam);
    }
    let inverse: Float64Array | null = null;
    if (params.length > 0) {
      const c = new Float64Array(at.n);
      for (const [i, share] of params) c[i] = share;
      inverse = solveNormal(sys.apply, sys.diagonal, c, undefined, 1e-2);
    }
    const made = { params, inverse, unmet };
    readings.set(s.team ?? s.side, made);
    return made;
  };
  const cross = (a: Reading, b: Reading) => (b.inverse === null ? 0 : a.params.reduce((sum, [i, share]) => sum + share * b.inverse![i]!, 0));
  return forecastMargins(fit, priors, upcoming, resolver, p).map(({ game, margin }) => {
    const [a, b] = [reading(game, game.teams[0]), reading(game, game.teams[1])];
    const variance = (game.seeded ? p.seededMargin : 1) * p.strengthVar * (cross(a, a) + cross(b, b) - 2 * cross(a, b) + a.unmet + b.unmet);
    return { game, margin, variance, odds: gameOdds(margin, variance, game.role, p) };
  });
}

/** The q-quantile (0..1) of a list, by the nearest-rank method. */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]!;
}
