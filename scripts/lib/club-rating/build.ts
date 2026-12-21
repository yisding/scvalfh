/**
 * A season's national club rating, from its games and the national club registry (DESIGN §52, §56): the published top of each
 * age group with rank ranges, the clubs whose range reaches into it, and the checks a rating must pass before anyone
 * reads it (§51.7, the forward-chain test of §53.1). Pure apart from what it is given.
 */

import { RatingFileSchema, type RatedClub, type RatingFile, type RatingIdentity } from '../../../lib/club-rating/schema';
import { previousSeason, RATING_AGES, type RatedEventRole, type RatingAge } from './events';
import type { RatedGame } from './games';
import { makeResolver, type Resolver } from './identity';
import {
  DEFAULT_PARAMS,
  fitSeason,
  predictStrength,
  priorFrom,
  quantile,
  resampleRanks,
  type ClubResult,
  type RatingParams,
  type SeasonFit,
  type SeasonPriors,
} from './model';

/** States whose clubs reach the rest of the country through few games (§51.6). */
export const WEST = new Set(['AK', 'AZ', 'CA', 'CO', 'HI', 'ID', 'MT', 'NM', 'NV', 'OR', 'UT', 'WA', 'WY']);

const US_STATE = /^[A-Z]{2}$/;

export interface BuildOptions {
  season: string;
  topSize: number;
  resamples: number;
  seed: number;
  params: RatingParams;
}

export const DEFAULT_BUILD: Omit<BuildOptions, 'season'> = { topSize: 10, resamples: 200, seed: 20261219, params: DEFAULT_PARAMS };

const round = (x: number, places = 2) => Math.round(x * 10 ** places) / 10 ** places;

const NO_PRIORS: SeasonPriors = { u14: new Map(), u16: new Map(), u19: new Map() };

/** A season's fit, on its games dated before `until` when given, with the priors its previous season gives. */
export function seasonFits(
  games: readonly RatedGame[],
  resolver: Resolver,
  season: string,
  p: RatingParams = DEFAULT_PARAMS,
  until?: string,
): { fits: SeasonFit; priors: SeasonPriors | null } {
  const priors = seasonPriors(games, resolver, season, p);
  const own = games.filter((g) => g.season === season && (until === undefined || g.date < until));
  return { fits: fitSeason(own, resolver, priors ?? NO_PRIORS, p), priors };
}

const priorCache = new WeakMap<readonly RatedGame[], Map<string, SeasonPriors | null>>();

/**
 * The priors a season starts from: priorFrom of the previous season's whole fit (itself with its own priors, as far back
 * as games go), or null when no game of the previous season is held. Kept per game list, resolver and params.
 */
export function seasonPriors(games: readonly RatedGame[], resolver: Resolver, season: string, p: RatingParams = DEFAULT_PARAMS): SeasonPriors | null {
  if (!priorCache.has(games)) priorCache.set(games, new Map());
  const cache = priorCache.get(games)!;
  const key = `${season} ${JSON.stringify(p)} ${resolverId(resolver)}`;
  if (!cache.has(key)) {
    const prev = previousSeason(season);
    cache.set(key, games.some((g) => g.season === prev) ? priorFrom(seasonFits(games, resolver, prev, p).fits, p) : null);
  }
  return cache.get(key)!;
}

const resolverIds = new WeakMap<Resolver, number>();
let resolverCount = 0;
function resolverId(r: Resolver): number {
  if (!resolverIds.has(r)) resolverIds.set(r, ++resolverCount);
  return resolverIds.get(r)!;
}

export function buildRating(games: readonly RatedGame[], identity: RatingIdentity, options: BuildOptions): RatingFile {
  const { season, topSize, resamples, seed, params: p } = options;
  const resolver = makeResolver(identity);
  const own = games.filter((g) => g.season === season);
  if (own.length === 0) throw new Error(`club rating: no games in ${season}`);
  const { fits, priors } = seasonFits(games, resolver, season, p);

  const isRankable = (c: ClubResult) => {
    if (!c.attached || c.games < p.minGames) return false;
    const state = resolver.club(c.club).state;
    return state === null || US_STATE.test(state);
  };
  const order = (age: RatingAge) => [...fits[age].clubs.values()].sort((a, b) => b.rating - a.rating);
  const rankedOf = Object.fromEntries(RATING_AGES.map((age) => [age, order(age).filter(isRankable)])) as Record<RatingAge, ClubResult[]>;
  const draws = resampleRanks(
    own,
    resolver,
    priors ?? NO_PRIORS,
    Object.fromEntries(RATING_AGES.map((age) => [age, new Set(rankedOf[age].map((c) => c.club))])) as Record<RatingAge, Set<string>>,
    resamples,
    seed,
    p,
  );

  const ages = Object.fromEntries(
    RATING_AGES.map((age) => {
      const ranked = rankedOf[age];
      const describe = (c: ClubResult, rank: number): RatedClub => {
        const club = resolver.club(c.club);
        // A club no resampling ranked (it played no game drawn) takes its own rank as its range, and no top finish.
        const r = draws[age].get(c.club) ?? [];
        const flags: RatedClub['flags'] = [];
        if (club.state !== null && WEST.has(club.state)) flags.push('west');
        if (c.events.length < 2) flags.push('one-event');
        if (club.state === null) flags.push('state-unknown');
        return {
          rank,
          club: c.club,
          name: club.name,
          state: club.state,
          rating: round(c.rating),
          effect: round(c.effect),
          depth: c.depth,
          range: r.length > 0 ? [quantile(r, 0.1), quantile(r, 0.9)] : [rank, rank],
          pTop: round(r.filter((x) => x <= topSize).length / resamples),
          games: c.games,
          events: [...c.events].sort(),
          flags,
          sides: c.sides.map((s) => ({ event: s.event, teams: [...s.teams].sort(), rating: round(s.strength), games: s.games })),
        };
      };
      const described = ranked.map((c, k) => describe(c, k + 1));
      const top = described.slice(0, topSize);
      const floor = top.length > 0 ? ranked[top.length - 1]!.rating : Infinity;
      return [
        age,
        {
          games: own.filter((g) => g.age === age).length,
          ranked: ranked.length,
          top,
          contenders: described.slice(topSize).filter((c) => c.range[0] <= topSize),
          unattachedAbove: order(age)
            .filter((c) => !c.attached && c.rating > floor)
            .map((c) => ({ event: c.sides[0]!.event!, team: c.sides[0]!.teams[0]!, rating: round(c.rating) })),
        },
      ];
    }),
  ) as RatingFile['ages'];

  return RatingFileSchema.parse({
    season,
    asOf: own.reduce((m, g) => (g.date > m ? g.date : m), own[0]!.date),
    topSize,
    championships: own.some((g) => g.role === 'championship'),
    events: [...new Set(own.map((g) => g.event))],
    priorSeason: priors ? previousSeason(season) : null,
    method: { ...p, resamples, seed },
    ages,
  });
}

export interface CheckResult {
  season: string;
  role: RatedEventRole;
  age: RatingAge;
  /** Games predicted: two different clubs, each known beforehand (from the season's earlier games or the prior). */
  games: number;
  /** Of those, the decisive ones whose winner the rating picked, as a share. */
  hit: number;
  decisive: number;
  /** Root mean square error of the predicted capped margin, draws included. */
  rmse: number;
}

/**
 * The forward-chain test (§53.1): every event of a season predicted from the season's games dated before its first day
 * (and the season's priors), never from its own or later games, by predictStrength. Each age group and kind of event
 * apart: a rating that predicts the championships well but the showcases badly, or the reverse, shows.
 */
export function checkRating(games: readonly RatedGame[], identity: RatingIdentity, season: string, p: RatingParams = DEFAULT_PARAMS): CheckResult[] {
  const resolver = makeResolver(identity);
  const own = games.filter((g) => g.season === season);
  const starts = new Map<string, string>();
  for (const g of own) if (!starts.has(g.event) || g.date < starts.get(g.event)!) starts.set(g.event, g.date);
  const fits = new Map<string, { fits: SeasonFit; priors: SeasonPriors }>();
  const tally = new Map<string, { role: RatedEventRole; age: RatingAge; n: number; decisive: number; hits: number; sse: number }>();
  for (const g of own) {
    const start = starts.get(g.event)!;
    if (!fits.has(start)) {
      const f = seasonFits(games, resolver, season, p, start);
      fits.set(start, { fits: f.fits, priors: f.priors ?? NO_PRIORS });
    }
    const { fits: fit, priors } = fits.get(start)!;
    const [a, b] = g.teams.map((t) => resolver.resolve(t).club);
    if (!a || !b || a === b) continue;
    const ra = predictStrength(fit, priors, g, g.teams[0], resolver);
    const rb = predictStrength(fit, priors, g, g.teams[1], resolver);
    if (ra === undefined || rb === undefined) continue;
    const key = `${g.role} ${g.age}`;
    if (!tally.has(key)) tally.set(key, { role: g.role, age: g.age, n: 0, decisive: 0, hits: 0, sse: 0 });
    const t = tally.get(key)!;
    const margin = Math.max(-p.cap, Math.min(p.cap, g.score[0] - g.score[1]));
    t.n += 1;
    // The margin is capped, so the prediction is too: a nine-goal forecast of a game that can count five is five.
    t.sse += (margin - Math.max(-p.cap, Math.min(p.cap, ra - rb))) ** 2;
    // A decisive game the rating calls level is a miss, not a game left out.
    if (margin !== 0) {
      t.decisive += 1;
      if (ra !== rb && ra > rb === margin > 0) t.hits += 1;
    }
  }
  const roles: RatedEventRole[] = ['championship', 'showcase', 'indoor', 'festival'];
  return [...tally.values()]
    .sort((x, y) => roles.indexOf(x.role) - roles.indexOf(y.role) || RATING_AGES.indexOf(x.age) - RATING_AGES.indexOf(y.age))
    .map((t) => ({
      season,
      role: t.role,
      age: t.age,
      games: t.n,
      decisive: t.decisive,
      hit: t.decisive === 0 ? 0 : t.hits / t.decisive,
      rmse: Math.sqrt(t.sse / t.n),
    }));
}

/** Results pooled over age groups (and roles, when `role` is omitted): what a test or a summary line reads. */
export function poolChecks(results: readonly CheckResult[], role?: RatedEventRole): { games: number; decisive: number; hit: number; rmse: number } {
  const rs = results.filter((r) => role === undefined || r.role === role);
  const games = rs.reduce((s, r) => s + r.games, 0);
  const decisive = rs.reduce((s, r) => s + r.decisive, 0);
  const hits = rs.reduce((s, r) => s + r.hit * r.decisive, 0);
  const sse = rs.reduce((s, r) => s + r.rmse ** 2 * r.games, 0);
  return { games, decisive, hit: decisive === 0 ? 0 : hits / decisive, rmse: games === 0 ? 0 : Math.sqrt(sse / games) };
}
