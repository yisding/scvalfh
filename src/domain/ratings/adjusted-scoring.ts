/**
 * Elo-adjusted scoring (DESIGN §27): goals and points weighed by how hard the defenses they came against are. Two
 * /leaders boards use it, a school's Elo-adjusted goals per game and a player's Elo-adjusted points.
 *
 * Every counted final gives two Poisson counts, one per side, with
 *
 *     log E[goals of t against o] = μ + h·host + a·s_t + u_t − (d·s_o + v_o)
 *
 * where s = (Elo − ELO_BASE) / ELO_PER_GOAL is a team's Elo strength in goals, `host` is +1 at home, −1 away and 0 at a
 * neutral site, and the rest is fitted. A team's defense, D = d·s + v, is what its Elo rating says plus a correction
 * for the goals it has actually allowed, and its attack likewise.
 *
 * A game against opponent o then counts as `exp(−(D_o − mean D) + h·host)` games against an average defense at a
 * neutral site, and a team's Elo-adjusted goals per game is its goals over those weighted games.
 *
 * docs/ratings.md, "Elo-adjusted goals and points", has the models it was compared with, their scores, and what the
 * number does not know.
 */

import { SPORT } from '../../catalog/sports/current';
import type { Game } from '../../model/game';
import type { Team } from '../../model/team';
import type { TeamId, TeamSlug } from '../../model/ids';
import { ELO_BASE, ELO_PER_GOAL, ratingGames } from './ratings';
import type { RatingTable } from './ratings';

/**
 * Whether the sport has these boards. Basketball has none: a Poisson goal model does not describe its scores. A caller
 * checks this before it builds one.
 */
export const HAS_ADJUSTED_SCORING = SPORT.ratings.adjustedScoring !== null;

/** The model's priors. Field hockey's stand in where the sport has none, only to keep the constants below defined. */
const PRIORS = SPORT.ratings.adjustedScoring ?? { ridgeSigma: 0.3, shrinkGames: 1, slopeSigma: 0.5 };

/**
 * The prior standard deviation of a team's attack and defense corrections (u and v), in log goals. They are pulled
 * toward 0, so Elo decides for a team with few games and its own goals count more as they come in.
 */
export const RIDGE_SIGMA = PRIORS.ridgeSigma;

/**
 * Games against an average defense, at the season's average rate against one, added to every team's adjusted rate and
 * schedule factor, so a short record cannot run to an extreme:
 *
 *     adjusted goals per game = (Σ goals + SHRINK_GAMES · season rate) / (Σ weight + SHRINK_GAMES)
 */
export const SHRINK_GAMES = PRIORS.shrinkGames;

/**
 * The prior standard deviation of the two Elo slopes a and d, centred on 0: so weak that a full
 * season's fit is unchanged (both come out near 0.4 in 2025-26 and 2026), but a season of a few
 * games, which a large slope can explain perfectly, stays near no adjustment instead of running off.
 */
export const SLOPE_SIGMA = PRIORS.slopeSigma;

/**
 * The fit has converged when a full Newton step moves no parameter by more than this, in log goals (a
 * millionth of a scoring rate). On the bundled season the steps fall from 1.6 to 2e-4 in five
 * iterations, then stall near 2e-8, the solve's floating-point floor.
 */
const CONVERGED = 1e-6;

/**
 * A step this small that no halving can improve on has reached the floating-point floor of the
 * penalized likelihood: converged too (fifty times the floor seen on the bundled season).
 */
const FLOOR = 1e-4;

/** The fitted goal model. */
export interface GoalModel {
  /** Log goals of an average side against an average defense at a neutral site. */
  mu: number;
  /** The home side's edge in log goals (the visitor's is −home). */
  home: number;
  /** Log goals per goal of the side's own Elo strength. */
  attackSlope: number;
  /** Log goals conceded fewer per goal of the opponent's Elo strength. */
  defenseSlope: number;
  /** Each counted team's defense D, centred on the mean of the counted teams (0: average). */
  defense: Map<TeamId, number>;
  /**
   * Whether the Newton solve converged. It has on every day of both seasons replayed and on 400 fuzzed
   * small seasons; if it ever did not, `computeAdjustedScoring` adjusts nothing (and says so through
   * `adjusted`) rather than print a number from a half-finished fit.
   */
  converged: boolean;
  /**
   * Each counted team's attack, a·s + u, less the mean defense, so a side's expected goals are
   * exp(mu + home·host + attack[team] − defense[opponent]).
   */
  attack: Map<TeamId, number>;
}

export interface AdjustedScoring {
  teamId: TeamId;
  slug: TeamSlug;
  /** The finals counted: the Elo fit's, so the same count as the team's rating `games`. */
  games: number;
  /** Goals for in them. */
  goals: number;
  /** The same games as games against an average defense at a neutral site: Σ weight. */
  averageGames: number;
  /** The Elo-adjusted goals per game (with SHRINK_GAMES at the season's average). */
  perGame: number;
  /** false when the goal model did not converge: every game then counts as one, and nothing is adjusted. */
  adjusted: boolean;
  /**
   * What the schedule multiplies a raw number by (above 1: a hard schedule): games over weighted
   * games, with the same SHRINK_GAMES of an average game added to both. A player's points are multiplied by it, because
   * player stats are season totals with no game-by-game split: every player of a team is taken to have faced its
   * whole schedule.
   */
  factor: number;
}

/** One side of one game, as the fit sees it. */
interface Side {
  team: number;
  opponent: number;
  goals: number;
  /** +1 at home, −1 away, 0 at a neutral site. */
  host: number;
}

/**
 * Solves A x = b by Gaussian elimination with partial pivoting (A is the penalized Hessian, symmetric
 * positive definite, so this never meets a zero pivot).
 */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let p = 0; p < n; p++) {
    let best = p;
    for (let r = p + 1; r < n; r++) if (Math.abs(m[r][p]) > Math.abs(m[best][p])) best = r;
    [m[p], m[best]] = [m[best], m[p]];
    for (let r = p + 1; r < n; r++) {
      const f = m[r][p] / m[p][p];
      if (f === 0) continue;
      for (let c = p; c <= n; c++) m[r][c] -= f * m[p][c];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let p = n - 1; p >= 0; p--) {
    let s = m[p][n];
    for (let c = p + 1; c < n; c++) s -= m[p][c] * x[c];
    x[p] = s / m[p][p];
  }
  return x;
}

/** The sides of the counted finals, and the counted teams in slug order. */
function sidesOf(teams: readonly Team[], games: readonly Game[]): { ids: TeamId[]; sides: Side[] } {
  const counted = ratingGames(teams, games);
  const playing = new Set(counted.flatMap((g) => [g.home.teamId!, g.away.teamId!]));
  const ids = [...teams]
    .sort((p, q) => p.slug.localeCompare(q.slug))
    .filter((t) => playing.has(t.id))
    .map((t) => t.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const sides: Side[] = counted.flatMap((g) => {
    const h = index.get(g.home.teamId!)!;
    const a = index.get(g.away.teamId!)!;
    const hosted = g.site === 'home' ? 1 : 0;
    return [
      { team: h, opponent: a, goals: g.home.score!, host: hosted },
      { team: a, opponent: h, goals: g.away.score!, host: -hosted },
    ];
  });
  return { ids, sides };
}

/**
 * The goal model over `games`' counted finals, with each team's Elo strength from `table`. Penalized
 * Newton–Raphson from a neutral start, each step halved until the penalized likelihood rises.
 */
export function fitGoalModel(
  teams: readonly Team[],
  games: readonly Game[],
  table: RatingTable,
  maxIterations = 100,
): GoalModel {
  const { ids, sides } = sidesOf(teams, games);
  const n = ids.length;
  if (n === 0) {
    return { mu: 0, home: 0, attackSlope: 0, defenseSlope: 0, defense: new Map(), attack: new Map(), converged: true };
  }
  const elo = new Map(table.ratings.map((r) => [r.teamId, r.elo]));
  const s = ids.map((id) => ((elo.get(id) ?? ELO_BASE) - ELO_BASE) / ELO_PER_GOAL);
  // Parameters: u[0..n), v[n..2n), μ, h, a, d.
  const MU = 2 * n;
  const H = MU + 1;
  const A = MU + 2;
  const D = MU + 3;
  const size = MU + 4;
  const ridge = 1 / (RIDGE_SIGMA * RIDGE_SIGMA);
  const meanGoals = sides.reduce((t, x) => t + x.goals, 0) / sides.length;
  const slopePrior = 1 / (SLOPE_SIGMA * SLOPE_SIGMA);
  // μ starts at the season's average scoring and has a unit prior there, so a season of 0-0s stays finite.
  const mu0 = Math.log(Math.max(meanGoals, 0.1));
  let x = new Array<number>(size).fill(0);
  x[MU] = mu0;

  const termsOf = (side: Side): Array<[number, number]> => {
    const terms: Array<[number, number]> = [
      [side.team, 1],
      [n + side.opponent, -1],
      [MU, 1],
      [A, s[side.team]],
      [D, -s[side.opponent]],
    ];
    if (side.host !== 0) terms.push([H, side.host]);
    return terms;
  };
  // The priors: RIDGE_SIGMA on every correction, SLOPE_SIGMA on the two slopes, a unit prior on the home
  // edge (as the Elo fit's edge is pulled toward 0) and on μ about its start.
  const prior: Array<[number, number, number]> = [
    [H, 1, 0],
    [MU, 1, mu0],
    [A, slopePrior, 0],
    [D, slopePrior, 0],
  ];
  for (let i = 0; i < 2 * n; i++) prior.push([i, ridge, 0]);
  const penalized = (p: readonly number[]) => {
    let value = 0;
    for (const side of sides) {
      const eta = termsOf(side).reduce((t, [i, c]) => t + c * p[i], 0);
      value += side.goals * eta - Math.exp(eta);
    }
    for (const [i, weight, centre] of prior) value -= (weight * (p[i] - centre) ** 2) / 2;
    return value;
  };

  let current = penalized(x);
  let converged = false;
  for (let iteration = 0; iteration < maxIterations && !converged; iteration++) {
    const hess = Array.from({ length: size }, () => new Array<number>(size).fill(0));
    const grad = new Array<number>(size).fill(0);
    for (const side of sides) {
      const terms = termsOf(side);
      const rate = Math.exp(terms.reduce((t, [i, c]) => t + c * x[i], 0));
      for (const [i, ci] of terms) {
        grad[i] += ci * (side.goals - rate);
        for (const [j, cj] of terms) hess[i][j] += rate * ci * cj;
      }
    }
    for (const [i, weight, centre] of prior) {
      grad[i] -= weight * (x[i] - centre);
      hess[i][i] += weight;
    }
    const step = solve(hess, grad);
    if (!step.every(Number.isFinite)) break;
    if (Math.max(...step.map(Math.abs)) < CONVERGED) {
      converged = true;
      break;
    }
    // Halve the step until the penalized likelihood rises; a step that never does (or is not finite)
    // is not taken.
    let taken = false;
    for (let scale = 1; scale >= 1 / 1024; scale /= 2) {
      const next = x.map((v, i) => v + scale * step[i]);
      const value = penalized(next);
      if (Number.isFinite(value) && value >= current) {
        x = next;
        current = value;
        taken = true;
        break;
      }
    }
    if (!taken) {
      converged = Math.max(...step.map(Math.abs)) < FLOOR;
      break;
    }
  }

  const raw = ids.map((_, i) => x[D] * s[i] + x[n + i]);
  const mean = raw.reduce((t, v) => t + v, 0) / n;
  return {
    mu: x[MU],
    home: x[H],
    attackSlope: x[A],
    defenseSlope: x[D],
    defense: new Map(ids.map((id, i) => [id, raw[i] - mean])),
    attack: new Map(ids.map((id, i) => [id, x[A] * s[i] + x[i] - mean])),
    converged,
  };
}

/**
 * Every team with a counted final, by id: its goals, its games weighed by the defenses it met (and
 * where), its Elo-adjusted goals per game and its schedule factor. Pure and deterministic.
 *
 * Without SHRINK_GAMES the rate is the Poisson maximum-likelihood attack given the defenses: goals over the goals an
 * average team would expect against the same opponents, a ratio of sums, not a mean of per-game ratios. The weights are
 * not capped. Ratings run from about 200 to 2600, so a game against the strongest defense is worth under a tenth of an
 * average one and a game against the weakest over fifteen, and the form over-predicts lopsided games: where it expected
 * 12 goals or more, about three quarters of that were scored.
 */
export function computeAdjustedScoring(
  teams: readonly Team[],
  games: readonly Game[],
  table: RatingTable,
  maxIterations?: number,
): Map<TeamId, AdjustedScoring> {
  const { ids, sides } = sidesOf(teams, games);
  if (sides.length === 0) return new Map();
  const model = fitGoalModel(teams, games, table, maxIterations);
  const slugOf = new Map(teams.map((t) => [t.id, t.slug]));
  const tally = ids.map(() => ({ games: 0, goals: 0, averageGames: 0 }));
  // A fit that did not converge weighs every game as one: no adjustment, never a half-finished one.
  const weight = (side: Side) =>
    model.converged ? Math.exp(-model.defense.get(ids[side.opponent])! + model.home * side.host) : 1;
  for (const side of sides) {
    const t = tally[side.team];
    t.games += 1;
    t.goals += side.goals;
    t.averageGames += weight(side);
  }
  // The shrinkage target is on the board's own scale: the season's goals over its weighted games, the
  // rate against an average defense (about 1.5 on 2026-10-15, where the raw rate per side is 2.2).
  const average =
    tally.reduce((n, t) => n + t.goals, 0) / tally.reduce((n, t) => n + t.averageGames, 0);
  return new Map(
    ids.map((teamId, i) => {
      const t = tally[i];
      return [
        teamId,
        {
          teamId,
          slug: slugOf.get(teamId)!,
          ...t,
          adjusted: model.converged,
          perGame: (t.goals + SHRINK_GAMES * average) / (t.averageGames + SHRINK_GAMES),
          factor: (t.games + SHRINK_GAMES) / (t.averageGames + SHRINK_GAMES),
        },
      ];
    }),
  );
}
