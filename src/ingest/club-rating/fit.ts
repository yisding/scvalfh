/**
 * Fits a season: every age group's club ratings from its games, and the priors the next season starts from. Pure.
 *
 * A club's effect at an age group is program + age-group effect, its teams' average level: what predicts a showcase or indoor
 * game, where the club need not bring its best (§53.4). Its rating is its championship side's strength (USA Field Hockey counts
 * a club's best team) or, until that side has played, the strength its depth expects of it: what predicts a championship game
 * and what ranks clubs.
 */

import type { DivisionKind, RatingAge } from '../../domain/club-rating/rated-events';
import { OPEN_AGES, RATING_AGES } from '../../domain/club-rating/rated-events';
import type { Showing } from './depth';
import { deepestFirst, depthOf, lift } from './depth';
import type { Design, SeasonPriors } from './equations';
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

function solve(d: Design, priors: SeasonPriors, p: RatingParams): Float64Array {
  const sys = system(d, priors, p);
  return solveNormal(sys.apply, sys.diagonal, sys.rhs(marginsOf(d), sys.mean));
}

export function collect(d: Design, x: Float64Array, p: RatingParams): SeasonFit {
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
