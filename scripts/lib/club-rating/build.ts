/**
 * A season's national club rating, from its games and the club identity file (DESIGN §52): the published top of each
 * age group with rank ranges, the clubs whose range reaches into it, and the checks a rating must pass before anyone
 * reads it (§51.7). Pure apart from what it is given.
 */

import { RatingFileSchema, type RatedClub, type RatingFile, type RatingIdentity } from '../../../lib/club-rating/schema';
import { previousSeason, RATING_AGES, type RatingAge } from './events';
import type { RatedGame } from './games';
import { makeResolver, type Resolver } from './identity';
import { DEFAULT_PARAMS, fitRatings, priorFrom, quantile, resampleRanks, type ClubResult, type Fit, type RatingParams } from './model';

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

/** Each age group's fit for a season, with the priors its previous season gives (recursively, as far as games go). */
export function seasonFits(
  games: readonly RatedGame[],
  resolver: Resolver,
  season: string,
  p: RatingParams = DEFAULT_PARAMS,
  until?: string,
): { fits: Record<RatingAge, Fit>; priors: Record<RatingAge, Map<string, number>> | null } {
  const priors = seasonPriors(games, resolver, season, p);
  const fits = Object.fromEntries(
    RATING_AGES.map((age) => {
      const own = games.filter((g) => g.season === season && g.age === age && (until === undefined || g.date < until));
      return [age, fitRatings(own, resolver, priors?.[age] ?? new Map(), p)];
    }),
  ) as Record<RatingAge, Fit>;
  return { fits, priors };
}

/** The priors a season starts from: priorFrom of the previous season's fits, or null when no game of it is held. */
export function seasonPriors(
  games: readonly RatedGame[],
  resolver: Resolver,
  season: string,
  p: RatingParams = DEFAULT_PARAMS,
): Record<RatingAge, Map<string, number>> | null {
  const prev = previousSeason(season);
  if (!games.some((g) => g.season === prev)) return null;
  return priorFrom(seasonFits(games, resolver, prev, p).fits, p);
}

export function buildRating(games: readonly RatedGame[], identity: RatingIdentity, options: BuildOptions): RatingFile {
  const { season, topSize, resamples, seed, params: p } = options;
  const resolver = makeResolver(identity);
  const own = games.filter((g) => g.season === season);
  if (own.length === 0) throw new Error(`club rating: no games in ${season}`);
  const { fits, priors } = seasonFits(games, resolver, season, p);

  const ages = Object.fromEntries(
    RATING_AGES.map((age, i) => {
      const ageGames = own.filter((g) => g.age === age);
      const fit = fits[age];
      const all = [...fit.clubs.values()].sort((a, b) => b.rating - a.rating);
      const isRankable = (c: ClubResult) => {
        if (!c.attached || c.games < p.minGames) return false;
        const state = resolver.club(c.club).state;
        return state === null || US_STATE.test(state);
      };
      const ranked = all.filter(isRankable);
      const draws = resampleRanks(ageGames, resolver, priors?.[age] ?? new Map(), new Set(ranked.map((c) => c.club)), resamples, seed + i, p);
      const describe = (c: ClubResult, rank: number): RatedClub => {
        const club = resolver.club(c.club);
        const r = draws.ranks.get(c.club) ?? [rank];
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
          range: [quantile(r, 0.1), quantile(r, 0.9)],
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
          games: ageGames.length,
          ranked: ranked.length,
          top,
          contenders: described.slice(topSize).filter((c) => c.range[0] <= topSize),
          unattachedAbove: all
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
  name: string;
  age: RatingAge;
  /** Decisive games predicted (both clubs rated beforehand, different clubs). */
  games: number;
  /** Share whose winner the rating picked. */
  hit: number;
}

/**
 * The checks of §51.7, each the share of decisive games whose winner a rating made beforehand picks:
 * - `before-february`: a season fit on its games before February 1 (Thanksgiving's showcases and January's), against
 *   the season's championships;
 * - `prior-only`: a season's priors alone (last season, aged up), against the season's games.
 */
export function checkRating(games: readonly RatedGame[], identity: RatingIdentity, season: string, p: RatingParams = DEFAULT_PARAMS): CheckResult[] {
  const resolver = makeResolver(identity);
  const out: CheckResult[] = [];
  const score = (name: string, age: RatingAge, strength: (club: string) => number | undefined, test: readonly RatedGame[]) => {
    let n = 0;
    let hits = 0;
    for (const g of test) {
      if (g.score[0] === g.score[1]) continue;
      const [a, b] = g.teams.map((t) => resolver.resolve(t).club);
      if (!a || !b || a === b) continue;
      const [ra, rb] = [strength(a), strength(b)];
      if (ra === undefined || rb === undefined || ra === rb) continue;
      n += 1;
      if (ra > rb === g.score[0] > g.score[1]) hits += 1;
    }
    out.push({ name, age, games: n, hit: n === 0 ? 0 : hits / n });
  };
  const february = `${Number(season.slice(0, 4)) + 1}-02-01`;
  const early = seasonFits(games, resolver, season, p, february);
  const priors = early.priors;
  for (const age of RATING_AGES) {
    const fit = early.fits[age];
    const late = games.filter((g) => g.season === season && g.age === age && g.date >= february && g.role === 'championship');
    score('before-february', age, (c) => fit.clubs.get(c)?.rating, late);
    if (priors) {
      const prior = priors[age];
      score(
        'prior-only',
        age,
        (c) => prior.get(c),
        games.filter((g) => g.season === season && g.age === age),
      );
    }
  }
  return out;
}
