/**
 * Games not yet played: the margin a season's fit expects, how unsure it is, and the odds the two make (§64.4). A game's margin
 * is normal around the difference of the two strengths, with the variance of that difference plus the game's own (`gameVar`);
 * within `drawMargin` goals of level is a draw.
 *
 * Where an organizer puts like with like in a pool (§72.2), being put together says two teams are close, as one more look at
 * them level would: the margin and its variance are both multiplied by `seededMargin`. Ratings do not read it.
 */

import { OPEN_AGES, RATING_AGES } from '../../domain/club-rating/rated-event';
import type { RatingAge } from '../../domain/club-rating/rated-event';
import type { Design, SeasonPriors, System } from './equations';
import { EMPTY_PRIORS, design, offsets } from './equations';
import type { SeasonFit } from './fit';
import { collect, solveSeason } from './fit';
import type { RatedGame } from './games';
import type { Resolver } from './identity';
import type { RatingParams } from './params';
import { DEFAULT_PARAMS } from './params';
import type { SideKey } from './sides';
import { clubAgeKey, firstTeams, heldBack, levelsOf, sideOf } from './sides';
import { solveNormal } from './solve-normal';

/**
 * The strength the rating gives one team of a game before it is played (§53.4, §60): at a championship the club's
 * rating (its championship side's strength once it has played, till then what is expected of it, §60, §76), and at a
 * showcase or indoor event the club's effect, plus the named team's level when the team has played before (§61) and what
 * its label, number or colour means (calledLevel); else the club's level before it has played (levelBefore). An open team's
 * is the mean of its club's U-16 and U-19 (§68.2), or the one that is known. Undefined for a team no club claims, or a club
 * neither the fit nor the prior knows at the age.
 */
export function predictStrength(fit: SeasonFit, priors: SeasonPriors, game: RatedGame, team: string, resolver: Resolver): number | undefined {
  const side = sideOf(game, team, resolver);
  if (!side.attached) return undefined;
  if (game.age === 'open') {
    const known = OPEN_AGES.flatMap((age) => fit[age].clubs.get(side.club)?.effect ?? levelBefore(fit, priors, age, side.club) ?? []);
    if (known.length === 0) return undefined;
    const level = OPEN_AGES.map((age) => fit[age].clubs.get(side.club)?.teams.get(side.team!)).find((x) => x !== undefined);
    return known.reduce((a, b) => a + b, 0) / known.length + (level ?? 0) + calledLevel(fit, priors, side);
  }
  const club = fit[game.age].clubs.get(side.club);
  if (club) {
    return game.role === 'championship' ? club.rating : club.effect + (club.teams.get(side.team!) ?? 0) + calledLevel(fit, priors, side);
  }
  const before = levelBefore(fit, priors, game.age, side.club);
  if (before === undefined) return undefined;
  return before + (game.role === 'championship' ? (priors.surplus?.get(side.club) ?? 0) : calledLevel(fit, priors, side));
}

/** What a named team's label means at its club, and its number or colour at any: this season's where a team has shown it, else last season's. */
function calledLevel(fit: SeasonFit, priors: SeasonPriors, side: SideKey): number {
  const label = side.label === null ? undefined : (fit.labels?.get(side.label) ?? priors.labels?.get(side.label));
  const mark = side.mark === null ? undefined : (fit.marks?.get(side.mark) ?? priors.marks?.get(side.mark));
  return (label ?? 0) + (mark ?? 0);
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

/** solveNormal's tolerance where a season is fit to forecast from: within a ten-thousandth of a goal of the exact fit, in a third of the time. */
export const FORECAST_TOL = 1e-6;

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
 * The margins a fit and its priors predict for `upcoming`, nearer level where pools were drawn by strength (§72.2). A game of
 * a team no club claims, of two teams of one club, or of a club neither the season nor the priors know is left out. Which
 * clubs bring an eleven or a team in the top flight, and so hold back their others (§70.3, §81.8), is read from `upcoming` too: an event's entries are known
 * before it is played.
 */
export function forecastMargins(
  fit: SeasonFit,
  priors: SeasonPriors,
  upcoming: readonly RatedGame[],
  resolver: Resolver,
  p: RatingParams = DEFAULT_PARAMS,
): MarginForecast[] {
  const firsts = firstTeams(upcoming, resolver);
  return upcoming.flatMap((game) => {
    const [x, y] = game.teams;
    const [sx, sy] = [sideOf(game, x, resolver), sideOf(game, y, resolver)];
    if (sx.club === sy.club) return [];
    const a = predictStrength(fit, priors, game, x, resolver);
    const b = predictStrength(fit, priors, game, y, resolver);
    return a === undefined || b === undefined ? [] : [{ game, margin: (a - heldBack(sx, firsts, p) - (b - heldBack(sy, firsts, p))) * (game.seeded ? p.seededMargin : 1) }];
  });
}

/** A team as the parameters it reads, the inverse applied to them, and the variance of the ones the season has not met. */
interface Reading {
  /** Each parameter's index and share (1 but for an open team's two age-group effects). */
  params: Array<[number, number]>;
  inverse: Float64Array | null;
  unmet: number;
}

/** What a season's equations say of a team before a game, worked out once for each team. */
function strengthReader({ d, sys }: { d: Design; sys: System }, resolver: Resolver, p: RatingParams): (game: RatedGame, team: string) => Reading {
  const at = offsets(d);
  const programIdx = new Map(d.programs.map((c, i) => [c, i]));
  const clubAgeIdx = new Map(d.clubAges.map(({ club, age }, i) => [clubAgeKey(club, age), at.clubAge + i]));
  const sideIdx = new Map(d.sides.map((s, i) => [s.side, at.side + i]));
  const teamIdx = new Map(d.teams.map((t, i) => [t, at.team + i]));
  const labelIdx = new Map(d.labels.map((l, i) => [l, at.label + i]));
  const markIdx = new Map(d.marks.map((m, i) => [m, at.mark + i]));
  const readings = new Map<string, Reading>();
  // A variance's error is the square of the solution's, so a loose tolerance is within 0.2% of an exact one.
  return (game, team) => {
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
      if (p.lambdaLabel > 0 && s.label !== null) read(labelIdx.get(s.label), p.lambdaLabel);
      if (p.lambdaMark > 0 && s.mark !== null) read(markIdx.get(s.mark), p.lambdaMark);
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
}

/** The covariance of two strengths, per unit of `strengthVar`. */
const cross = (a: Reading, b: Reading) => (b.inverse === null ? 0 : a.params.reduce((sum, [i, share]) => sum + share * b.inverse![i]!, 0));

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
  const { sys, x } = solveSeason(d, priors, p, FORECAST_TOL);
  const fit = collect(d, x, p, priors);
  const reading = strengthReader({ d, sys }, resolver, p);
  return forecastMargins(fit, priors, upcoming, resolver, p).map(({ game, margin }) => {
    const [a, b] = [reading(game, game.teams[0]), reading(game, game.teams[1])];
    const variance = (game.seeded ? p.seededMargin : 1) * p.strengthVar * (cross(a, a) + cross(b, b) - 2 * cross(a, b) + a.unmet + b.unmet);
    return { game, margin, variance, odds: gameOdds(margin, variance, game.role, p) };
  });
}
