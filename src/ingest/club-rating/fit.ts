/**
 * Fits a season: every age group's club ratings from its games, and the priors the next season starts from. Pure.
 *
 * A club's effect at an age group is program + age-group effect, its teams' average level: what predicts a showcase or indoor
 * game, where the club need not bring its best (§53.4). Its rating is its championship side's strength (USA Field Hockey counts
 * a club's best team) or, until that side has played, the strength its depth, its best named team and last season's
 * championships expect of it (§60, §76): what predicts a championship game and what ranks clubs.
 */

import type { DivisionKind, RatingAge } from '../../domain/club-rating/rated-event';
import { OPEN_AGES, RATING_AGES } from '../../domain/club-rating/rated-event';
import type { Showing } from './depth';
import { deepestFirst, depthOf, lift } from './depth';
import type { Design, Priors, SeasonPriors, System } from './equations';
import { EMPTY_PRIORS, design, marginsOf, offsets, system } from './equations';
import type { RatedGame } from './games';
import type { Resolver } from './identity';
import type { RatingParams } from './params';
import { DEFAULT_PARAMS } from './params';
import { clubAgeKey, levelsOf, playedKey } from './sides';
import { solveNormal } from './solve-normal';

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
  /** The championship side's strength, or the strength expected of it (ClubLevel, §60, §76); a team no club claims, its own. */
  rating: number;
  /** The club's depth in outdoor teams (depthOf): 1 when only its championship side played. */
  depth: number;
  /** The club's teams at each showcase, festival and indoor event, deepest first. */
  showings: Showing[];
  /** Each named team's own level (§61), by SideKey.team: what a later outing of the team starts from. */
  teams: Map<string, number>;
  /** How far its championship side stood above what the club's depth and best named team expect of it; absent until it has played. */
  surplus?: number;
  /** Its games in the age group, its 7v7 and co-ed teams' apart. `minGames` counts these and `smallGames`. */
  games: number;
  /** Its open teams' games (§68.2), eleven or seven a side, the same for its U-16 and U-19. */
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

export interface SeasonFit extends Record<RatingAge, Fit> {
  /** What each label means at its club, and each number or colour at every club (labels.ts), by SideKey.label and SideKey.mark. */
  labels?: Priors;
  marks?: Priors;
}

/** What a solution says of a registry club at an age group, before any of its sides is written out. */
export interface ClubLevel {
  club: string;
  age: RatingAge;
  effect: number;
  /** What its depth lifts its championship side by (§60). */
  lift: number;
  /** How far its best named team stands above it: the team's own level and its label's. Open, 7v7 and co-ed teams aside, as in its depth. */
  best: number;
  /** What last season's championships expect of its championship side (§76.4). */
  carried: number;
  rating: number;
  /** As ClubResult's. */
  surplus?: number;
}

/** Reads the levels off a season's solutions: what each club reads is found once, for the thousand draws of its rank range. */
export function levelReader(d: Design, priors: SeasonPriors, p: RatingParams): (x: Float64Array) => ClubLevel[] {
  const at = offsets(d);
  const indexOf = (names: readonly string[], from: number) => new Map(names.map((n, i) => [n, from + i]));
  const [programs, teams, labels, marks] = [indexOf(d.programs, 0), indexOf(d.teams, at.team), indexOf(d.labels, at.label), indexOf(d.marks, at.mark)];
  const named = new Map<string, number[][]>();
  const championship = new Map<string, number>();
  d.sides.forEach((s, k) => {
    const ca = clubAgeKey(s.club, s.age);
    if (s.attached && s.event === null) championship.set(ca, at.side + k);
    if (s.surface === null) return;
    const reads = [teams.get(s.team ?? ''), labels.get(s.label ?? ''), marks.get(s.mark ?? '')].filter((i): i is number => i !== undefined);
    named.set(ca, [...(named.get(ca) ?? []), reads]);
  });
  const clubs = d.clubAges.flatMap(({ club, age }, i) => {
    const program = programs.get(club);
    if (program === undefined || age === 'open') return [];
    const ca = clubAgeKey(club, age);
    return [{ club, age, program, clubAge: at.clubAge + i, side: championship.get(ca), named: named.get(ca) ?? [], lift: lift(d.showings.get(ca), p), carried: priors.surplus?.get(club) ?? 0 }];
  });
  return (x) =>
    clubs.map((c): ClubLevel => {
      const effect = x[c.program]! + x[c.clubAge]!;
      const best = c.named.length === 0 ? 0 : Math.max(...c.named.map((reads) => reads.reduce((sum, i) => sum + x[i]!, 0)));
      const expected = c.lift + p.bestTeam * best;
      const level = { club: c.club, age: c.age, effect, lift: c.lift, best, carried: c.carried };
      // Until its championship side has played, a club rates what is expected of that side.
      return c.side === undefined ? { ...level, rating: effect + expected + c.carried } : { ...level, rating: effect + x[c.side]!, surplus: x[c.side]! - expected };
    });
}

/**
 * A season's equations and their solution. Where a championship side is expected by its club's best named team too
 * (`bestTeam`), which team that is and how good comes from a first solution, and the season is solved again from there.
 */
export function solveSeason(d: Design, priors: SeasonPriors, p: RatingParams, tol?: number): { sys: System; x: Float64Array } {
  const sys = system(d, priors, p);
  const margins = marginsOf(d);
  const x = solveNormal(sys.apply, sys.diagonal, sys.rhs(margins, sys.mean), undefined, tol);
  if (!p.bestTeam) return { sys, x };
  const at = offsets(d);
  const best = new Map(levelReader(d, priors, p)(x).map((c) => [clubAgeKey(c.club, c.age), c.best]));
  d.sides.forEach((s, k) => {
    if (s.attached && s.event === null) sys.mean[at.side + k]! += p.bestTeam * (best.get(clubAgeKey(s.club, s.age)) ?? 0);
  });
  return { sys, x: solveNormal(sys.apply, sys.diagonal, sys.rhs(margins, sys.mean), x, tol) };
}

export function collect(d: Design, x: Float64Array, p: RatingParams, priors: SeasonPriors): SeasonFit {
  const at = offsets(d);
  const programIdx = new Map(d.programs.map((c, i) => [c, i]));
  const clubAgeIdx = new Map(d.clubAges.map(({ club, age }, i) => [clubAgeKey(club, age), i]));
  const teamIdx = new Map(d.teams.map((t, i) => [t, i]));
  const labels = new Map(d.labels.map((l, i) => [l, x[at.label + i]!]));
  const marks = new Map(d.marks.map((m, i) => [m, x[at.mark + i]!]));
  const levelAt = new Map(levelReader(d, priors, p)(x).map((c) => [clubAgeKey(c.club, c.age), c]));
  const out: SeasonFit = Object.fromEntries(RATING_AGES.map((age) => [age, { clubs: new Map<string, ClubResult>() }])) as Record<RatingAge, Fit>;
  d.sides.forEach((s, k) => {
    const program = s.attached ? x[programIdx.get(s.club)!]! : 0;
    const levels = levelsOf(s).map(({ age, share }) => ({ age, share, effect: program + x[at.clubAge + clubAgeIdx.get(clubAgeKey(s.club, age))!]! }));
    const ti = s.team === null ? undefined : teamIdx.get(s.team);
    const team = ti === undefined ? 0 : x[at.team + ti]!;
    const called = (labels.get(s.label ?? '') ?? 0) + (marks.get(s.mark ?? '') ?? 0);
    const strength = levels.reduce((sum, l) => sum + l.share * l.effect, 0) + team + called + x[at.side + k]!;
    for (const { age, effect } of levels) {
      // An open team no club claims is in no age group's fit: it counted only for its opponents.
      if (age === 'open') continue;
      const ca = clubAgeKey(s.club, age);
      const { clubs } = out[age];
      let club = clubs.get(s.club);
      if (!club) {
        const level = levelAt.get(ca);
        const showings = d.showings.get(ca) ?? [];
        const openAge = (OPEN_AGES as readonly RatingAge[]).includes(age);
        club = {
          club: s.club,
          attached: s.attached,
          program,
          effect,
          rating: level?.rating ?? -Infinity,
          depth: depthOf(showings, p),
          showings: deepestFirst(showings, p),
          teams: new Map(),
          ...(level?.surplus === undefined ? {} : { surplus: level.surplus }),
          games: d.clubGames.get(playedKey(s.club, age, null))?.length ?? 0,
          openGames: openAge ? [null, 'small' as const].reduce((n, kind) => n + (d.clubGames.get(playedKey(s.club, 'open', kind))?.length ?? 0), 0) : 0,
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
      // A team no club claims is rated by its own strength.
      if (!s.attached) club.rating = Math.max(club.rating, strength);
    }
  });
  if (p.lambdaLabel) out.labels = labels;
  if (p.lambdaMark) out.marks = marks;
  for (const age of RATING_AGES) for (const c of out[age].clubs.values()) c.sides.sort((a, b) => b.strength - a.strength);
  return out;
}

/** Fits one season's games, all age groups at once. Games of other seasons must already be filtered out. `tol` is solveNormal's. */
export function fitSeason(
  games: readonly RatedGame[],
  resolver: Resolver,
  priors: SeasonPriors = EMPTY_PRIORS,
  p: RatingParams = DEFAULT_PARAMS,
  tol?: number,
): SeasonFit {
  const d = design(games, resolver, p);
  return collect(d, solveSeason(d, priors, p, tol).x, p, priors);
}

/**
 * The priors a new season starts from (§51.5): each age group is two birth cohorts and half of it has moved up every
 * August 1 since 2024 (on January 1 before that, which §76.9 measures), so a club's new U-16 is half its old U-16 and half its old U-14, its U-19 half its old U-19 and half its old
 * U-16, and its U-14 its old U-14 (U-12 is not rated), each times `priorShrink`. A club seen in only one of the two
 * takes that one. What a label, a number or a colour meant carries over whole, and `surplusCarry` of how far a club's
 * championship sides, over its age groups, stood above what was expected of them.
 */
export function priorFrom(previous: SeasonFit, p: RatingParams = DEFAULT_PARAMS): Record<RatingAge, Map<string, number>> & SeasonPriors {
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
  const levels = { u14: blend('u14', [e14]), u16: blend('u16', [e16, e14]), u19: blend('u19', [e19, e16]) };
  const { labels, marks } = previous;
  return { ...levels, ...(labels ? { labels } : {}), ...(marks ? { marks } : {}), ...(p.surplusCarry ? { surplus: surplusOf(previous, p.surplusCarry) } : {}) };
}

/** Club → `carry` of the mean, over its age groups, of how far its championship sides stood above what was expected of them. */
function surplusOf(previous: SeasonFit, carry: number): Map<string, number> {
  const shown = new Map<string, number[]>();
  for (const age of RATING_AGES)
    for (const c of previous[age].clubs.values()) if (c.surplus !== undefined) shown.set(c.club, [...(shown.get(c.club) ?? []), c.surplus]);
  return new Map([...shown].map(([club, v]) => [club, (carry * v.reduce((a, b) => a + b, 0)) / v.length]));
}
