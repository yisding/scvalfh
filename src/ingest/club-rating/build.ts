/**
 * A season's national club rating, from its games and the national club registry (DESIGN §52, §56): every ranked club of each
 * age group with its rank range, the clubs seen and not ranked (§73), and the checks a rating must pass before anyone
 * reads it (§51.7, the forward-chain test of §53.1). Pure apart from what it is given.
 */

import { RatingFileSchema, type RatedClub, type RatingFile, type RatingIdentity, type UnrankedClub } from './rating-schema';
import { previousSeason } from '../../domain/club-rating/rated-events';
import { CANADA } from '../../domain/club-rating/us-states';
import {
  GAME_AGES,
  GAME_ROLES,
  RATING_AGES,
  type GameAge,
  type GameRole,
  type RatingAge,
} from '../../domain/club-rating/rated-event';
import type { RatedGame } from './games';
import { makeResolver, type Resolver } from './identity';
import { DEFAULT_PARAMS, type RatingParams } from './params';
import { clubsOutdoors, overallPlaces, overallRanksIn, type OverallView } from './overall';
import { drawRatings, likelyPlaces, ranksIn, type AgeRatings } from './rank-draws';
import { fitSeason, priorFrom, type ClubResult, type SeasonFit } from './fit';
import { FORECAST_TOL, forecastGames, forecastMargins, type MarginForecast, type Odds } from './forecast';
import { lift } from './depth';
import { type SeasonPriors } from './equations';

/** States whose clubs reach the rest of the country through few games (§51.6). */
export const WEST = new Set(['AK', 'AZ', 'CA', 'CO', 'HI', 'ID', 'MT', 'NM', 'NV', 'OR', 'UT', 'WA', 'WY']);

/** Whose clubs are ranked: a US state's, by its postal code, and Canada's (§79). */
const isRankedFrom = (state: string) => /^[A-Z]{2}$/.test(state) || state === CANADA;

export interface BuildOptions {
  season: string;
  /** How many places `pTop` and `unattachedAbove` call the top; every ranked club is listed. */
  topSize: number;
  /** How many draws of every strength the rank ranges are read from (§64.3). */
  draws: number;
  seed: number;
  params: RatingParams;
}

export const DEFAULT_BUILD: Omit<BuildOptions, 'season'> = { topSize: 10, draws: 1000, seed: 20261219, params: DEFAULT_PARAMS };

/** Never -0, which JSON writes as 0. */
const round = (x: number, places = 2) => Math.round(x * 10 ** places) / 10 ** places + 0;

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

/** Best first; a tie goes by slug, as in overall.ts's `placesOf`. */
const byRating = (fits: SeasonFit, age: RatingAge) => [...fits[age].clubs.values()].sort((a, b) => b.rating - a.rating || (a.club < b.club ? -1 : 1));

/** Why a club is not ranked, or null when it is: in the United States or Canada or of unknown state, with `minGames` games, 7v7 ones counted (§70.2). */
function whyUnranked(c: ClubResult, resolver: Resolver, p: RatingParams): UnrankedClub['why'] | null {
  const state = resolver.club(c.club).state;
  if (state !== null && !isRankedFrom(state)) return 'abroad';
  return c.games + c.smallGames < p.minGames ? 'few-games' : null;
}

/** Each age group's ranked clubs, best first; a team no club ties is never one. */
function rankedClubs(fits: SeasonFit, resolver: Resolver, p: RatingParams): Record<RatingAge, ClubResult[]> {
  const isRanked = (c: ClubResult) => c.attached && whyUnranked(c, resolver, p) === null;
  return Object.fromEntries(RATING_AGES.map((age) => [age, byRating(fits, age).filter(isRanked)])) as Record<RatingAge, ClubResult[]>;
}

const clubNames = (ranked: Record<RatingAge, ClubResult[]>) =>
  Object.fromEntries(RATING_AGES.map((age) => [age, new Set(ranked[age].map((c) => c.club))])) as Record<RatingAge, Set<string>>;

const ratingsOf = (ranked: Record<RatingAge, ClubResult[]>) =>
  Object.fromEntries(RATING_AGES.map((age) => [age, new Map(ranked[age].map((c) => [c.club, c.rating]))])) as Record<RatingAge, Map<string, number>>;

/** A season's ranked clubs' ratings as the fit has them, unrounded, best first at each age group. */
export const seasonRatings = (games: readonly RatedGame[], resolver: Resolver, season: string, p: RatingParams = DEFAULT_PARAMS): AgeRatings =>
  ratingsOf(rankedClubs(seasonFits(games, resolver, season, p).fits, resolver, p));

/** The clubs that have played outdoors in `season` or the one before it, in games dated before `until` when given: only they have an overall place (§78). */
export function outdoorClubs(games: readonly RatedGame[], resolver: Resolver, season: string, until?: string): Set<string> {
  const seasons = [season, previousSeason(season)];
  return clubsOutdoors(
    games.filter((g) => seasons.includes(g.season) && (until === undefined || g.date < until)),
    resolver,
  );
}

/** A season's rating, and what its file does not keep: the ratings unrounded, and every draw of them behind the ranges. */
export interface RatedSeason {
  file: RatingFile;
  params: RatingParams;
  ratings: AgeRatings;
  drawn: AgeRatings[];
}

export const buildRating = (games: readonly RatedGame[], identity: RatingIdentity, options: BuildOptions): RatingFile =>
  rateSeason(games, identity, options).file;

export function rateSeason(games: readonly RatedGame[], identity: RatingIdentity, options: BuildOptions): RatedSeason {
  const { season, topSize, draws, seed, params: p } = options;
  const resolver = makeResolver(identity);
  const own = games.filter((g) => g.season === season);
  if (own.length === 0) throw new Error(`club rating: no games in ${season}`);
  const { fits, priors } = seasonFits(games, resolver, season, p);

  const rankedOf = rankedClubs(fits, resolver, p);
  const drawn = [...drawRatings(own, resolver, priors ?? NO_PRIORS, clubNames(rankedOf), draws, seed, p)];
  const ranks = ranksIn(drawn);

  const ages = Object.fromEntries(
    RATING_AGES.map((age) => {
      const ranked = rankedOf[age];
      const describe = (c: ClubResult, rank: number): RatedClub => {
        const club = resolver.club(c.club);
        const r = ranks[age].get(c.club)!;
        const flags: RatedClub['flags'] = [];
        if (club.state !== null && WEST.has(club.state)) flags.push('west');
        if (c.events.length < 2) flags.push('one-event');
        if (club.state === null) flags.push('state-unknown');
        if (c.games < p.minGames) flags.push('7v7');
        return {
          rank,
          club: c.club,
          name: club.name,
          state: club.state,
          rating: round(c.rating),
          effect: round(c.effect),
          depth: round(c.depth),
          deepest: c.showings.slice(0, 2).map(({ event, teams }) => ({ event, teams })),
          range: likelyPlaces(r, rank),
          pTop: round(r.filter((x) => x <= topSize).length / draws),
          games: c.games,
          openGames: c.openGames,
          smallGames: c.smallGames,
          coedGames: c.coedGames,
          events: [...c.events].sort(),
          flags,
          sides: c.sides.map((s) => ({
            event: s.event,
            ...(s.kind ? { kind: s.kind } : {}),
            teams: [...s.teams].sort(),
            rating: round(s.strength),
            games: s.games,
          })),
        };
      };
      const unranked = [...fits[age].clubs.values()].flatMap((c): UnrankedClub[] => {
        const why = c.attached ? whyUnranked(c, resolver, p) : null;
        if (why === null) return [];
        const { name, state } = resolver.club(c.club);
        const { games: played, openGames, smallGames, coedGames } = c;
        return [{ club: c.club, name, state, why, games: played, openGames, smallGames, coedGames }];
      });
      const floor = ranked[Math.min(topSize, ranked.length) - 1]?.rating ?? Infinity;
      return [
        age,
        {
          games: own.filter((g) => g.age === age && g.role !== 'small' && g.role !== 'coed').length,
          smallGames: own.filter((g) => g.age === age && g.role === 'small').length,
          coedGames: own.filter((g) => g.age === age && g.role === 'coed').length,
          clubs: ranked.map((c, k) => describe(c, k + 1)),
          unranked: unranked.sort((a, b) => a.name.localeCompare(b.name, 'en')),
          unattachedAbove: byRating(fits, age)
            .filter((c) => !c.attached && c.rating > floor)
            .map((c) => ({ event: c.sides[0]!.event!, team: c.sides[0]!.teams[0]!, rating: round(c.rating) })),
        },
      ];
    }),
  ) as RatingFile['ages'];

  const file = RatingFileSchema.parse({
    season,
    asOf: own.reduce((m, g) => (g.date > m ? g.date : m), own[0]!.date),
    topSize,
    championships: own.some((g) => g.role === 'championship'),
    events: [...new Set(own.map((g) => g.event))],
    priorSeason: priors ? previousSeason(season) : null,
    method: { ...p, draws, seed },
    ages,
  });
  return { file, params: p, ratings: ratingsOf(rankedOf), drawn };
}

/** How often the side given a chance in a band of winning (draws apart) won. */
export interface OddsBand {
  /** The band's floor, as a share: 0.5, 0.6, ... 0.9. */
  from: number;
  games: number;
  /** The mean chance the favourites were given, and the share of them that won. */
  said: number;
  won: number;
}

/** How the win odds did (§64.4). */
export interface OddsCheck {
  /** The mean log loss over win, draw and loss: −ln of the chance given to what happened, lower is better. */
  logLoss: number;
  /** The same for a coin flip that knows how often these games are drawn: what odds must beat. */
  coinLoss: number;
  /** The favourites of the decisive games by the chance they were given to win one, in tenths from a half. */
  bands: OddsBand[];
}

export interface CheckResult {
  season: string;
  role: GameRole;
  age: GameAge;
  /** Games predicted: two different clubs, each known beforehand (from the season's earlier games or the prior). */
  games: number;
  /** Of those, the decisive ones whose winner the rating picked, as a share. */
  hit: number;
  decisive: number;
  /** Root mean square error of the predicted capped margin, draws included. */
  rmse: number;
  /** Null when the check was run without odds. */
  odds: OddsCheck | null;
}

const BAND_FLOORS = [0.5, 0.6, 0.7, 0.8, 0.9];

interface CheckTally {
  role: GameRole;
  age: GameAge;
  n: number;
  decisive: number;
  hits: number;
  sse: number;
  loss: number;
  bands: { games: number; said: number; won: number }[];
}

/**
 * The forward-chain test (§53.1): every event of a season predicted from the season's games dated before its first day
 * (and the season's priors), never from its own or later games, by forecastGames. Each age group and kind of event
 * apart: a rating that predicts the championships well but the showcases badly, or the reverse, shows. The odds take
 * most of the time (each needs its margin's variance), so a check of the margins alone can leave them out.
 */
export function checkRating(
  games: readonly RatedGame[],
  identity: RatingIdentity,
  season: string,
  p: RatingParams = DEFAULT_PARAMS,
  withOdds = true,
): CheckResult[] {
  const resolver = makeResolver(identity);
  const priors = seasonPriors(games, resolver, season, p) ?? NO_PRIORS;
  const own = games.filter((g) => g.season === season);
  const starts = new Map<string, string>();
  for (const g of own) if (!starts.has(g.event) || g.date < starts.get(g.event)!) starts.set(g.event, g.date);
  const forecasts: (MarginForecast & { odds?: Odds })[] = [];
  for (const start of new Set(starts.values())) {
    const soFar = own.filter((g) => g.date < start);
    const upcoming = own.filter((g) => starts.get(g.event) === start);
    forecasts.push(
      ...(withOdds ? forecastGames(soFar, upcoming, resolver, priors, p) : forecastMargins(fitSeason(soFar, resolver, priors, p, FORECAST_TOL), priors, upcoming, resolver, p)),
    );
  }
  return scoreForecasts(forecasts, season, p, withOdds);
}

/** How forecasts of one season's games did against the scores the games hold, by kind of event and age group. */
export function scoreForecasts(
  forecasts: readonly (MarginForecast & { odds?: Odds })[],
  season: string,
  p: RatingParams = DEFAULT_PARAMS,
  withOdds = true,
): CheckResult[] {
  const tally = new Map<string, CheckTally>();
  for (const { game: g, margin: predicted, odds } of forecasts) {
    const key = `${g.role} ${g.age}`;
    if (!tally.has(key)) {
      const bands = BAND_FLOORS.map(() => ({ games: 0, said: 0, won: 0 }));
      tally.set(key, { role: g.role, age: g.age, n: 0, decisive: 0, hits: 0, sse: 0, loss: 0, bands });
    }
    const t = tally.get(key)!;
    const margin = Math.max(-p.cap, Math.min(p.cap, g.score[0] - g.score[1]));
    t.n += 1;
    // The margin is capped, so the prediction is too: a nine-goal forecast of a game that can count five is five.
    t.sse += (margin - Math.max(-p.cap, Math.min(p.cap, predicted))) ** 2;
    if (odds) t.loss -= Math.log(Math.max(1e-9, margin > 0 ? odds.win : margin < 0 ? odds.loss : odds.draw));
    // A decisive game the rating calls level is a miss, not a game left out.
    if (margin !== 0) {
      t.decisive += 1;
      const right = predicted !== 0 && predicted > 0 === margin > 0;
      if (right) t.hits += 1;
      // The bands ask how often a favourite wins, and a level forecast has none.
      if (!odds || predicted === 0) continue;
      const said = Math.max(odds.win, odds.loss) / (odds.win + odds.loss);
      const band = t.bands[Math.min(BAND_FLOORS.length - 1, Math.floor((said - 0.5) * 10 + 1e-9))]!;
      band.games += 1;
      band.said += said;
      if (right) band.won += 1;
    }
  }
  return [...tally.values()]
    .sort((x, y) => GAME_ROLES.indexOf(x.role) - GAME_ROLES.indexOf(y.role) || GAME_AGES.indexOf(x.age) - GAME_AGES.indexOf(y.age))
    .map((t) => ({
      season,
      role: t.role,
      age: t.age,
      games: t.n,
      decisive: t.decisive,
      hit: t.decisive === 0 ? 0 : t.hits / t.decisive,
      rmse: Math.sqrt(t.sse / t.n),
      odds: withOdds
        ? {
            logLoss: t.loss / t.n,
            coinLoss: coinLoss(t.decisive, t.n),
            bands: t.bands.map((b, i) => ({
              from: BAND_FLOORS[i]!,
              games: b.games,
              said: b.games === 0 ? 0 : b.said / b.games,
              won: b.games === 0 ? 0 : b.won / b.games,
            })),
          }
        : null,
    }));
}

/** How honest a list's rank ranges were. */
export interface RangeTally {
  clubs: number;
  /** The mean chance, with the whole season known, that a club's rank that day was inside its range: about 80% is honest. */
  held: number;
  /** The mean number of places a range spans. */
  width: number;
}

/** The age groups' ranges together, and those of the places over several age groups (§78). */
export interface RangeCheck extends RangeTally, Record<OverallView, RangeTally> {
  season: string;
  /** The ranges are as of the games before this day. */
  until: string;
  /** `width` over the ten best of each age group. */
  topWidth: number;
}

/**
 * The rank ranges' own test (§65): the ranges a season's games before `until` give, against where the same clubs stood
 * that day as the whole season tells it: each club's level with every game counted, and the depth it had shown by then.
 * Hindsight is unsure too, so it is drawn as the ranges are. A season's `until` is by default its first championship
 * day; null when it has had none.
 */
export function checkRanges(
  games: readonly RatedGame[],
  identity: RatingIdentity,
  season: string,
  until?: string,
  draws = 200,
  p: RatingParams = DEFAULT_PARAMS,
): RangeCheck | null {
  const resolver = makeResolver(identity);
  const own = games.filter((g) => g.season === season);
  const day = until ?? own.filter((g) => g.role === 'championship').reduce<string | undefined>((m, g) => (m === undefined || g.date < m ? g.date : m), undefined);
  if (day === undefined) return null;
  const { fits, priors: known } = seasonFits(games, resolver, season, p, day);
  const priors = known ?? NO_PRIORS;
  const rankedThen = rankedClubs(fits, resolver, p);
  const names = clubNames(rankedThen);
  const soFar = own.filter((g) => g.date < day);
  const then = [...drawRatings(soFar, resolver, priors, names, draws, DEFAULT_BUILD.seed, p)];
  // A club is read as it was that day: by its championship side if that had played, else by its level and that day's depth.
  const hindsight = [
    ...drawRatings(own, resolver, priors, names, draws, DEFAULT_BUILD.seed + 1, p, (c) => {
      const before = fits[c.age].clubs.get(c.club)!;
      if (before.sides.some((s) => s.event === null)) return c.rating;
      // Its best named team as the whole season tells it, and the depth it had shown by then.
      return c.effect + lift(before.showings, p) + p.bestTeam * c.best + c.carried;
    }),
  ];
  const [thenRanks, hindsightRanks] = [ranksIn(then), ranksIn(hindsight)];
  const rows = RATING_AGES.flatMap((age) =>
    rankedThen[age].map((c, i) => ({ top: i < DEFAULT_BUILD.topSize, ...rangeRow(i + 1, thenRanks[age].get(c.club)!, hindsightRanks[age].get(c.club)!) })),
  );
  const outdoors = outdoorClubs(games, resolver, season, day);
  const over = (view: OverallView): RangeTally => {
    const [said, after] = [then, hindsight].map((drawn) => overallRanksIn(drawn, view, outdoors)) as [Map<string, number[]>, Map<string, number[]>];
    return tallyRanges([...overallPlaces(ratingsOf(rankedThen), view, outdoors)].map(([club, rank]) => rangeRow(rank, said.get(club)!, after.get(club)!)));
  };
  return {
    season,
    until: day,
    ...tallyRanges(rows),
    topWidth: weighted(rows, (r) => r.width, (r) => (r.top ? 1 : 0)),
    overall: over('overall'),
    hs: over('hs'),
  };
}

interface RangeRow {
  width: number;
  held: number;
}

/** The range a club at `rank` was given, and the share of `after`, its rank in each draw with hindsight, inside it. */
function rangeRow(rank: number, said: readonly number[], after: readonly number[]): RangeRow {
  const [low, high] = likelyPlaces(said, rank);
  return { width: high - low + 1, held: after.filter((x) => x >= low && x <= high).length / after.length };
}

function tallyRanges(rows: readonly RangeRow[]): RangeTally {
  const even = () => 1;
  return { clubs: rows.length, held: weighted(rows, (r) => r.held, even), width: weighted(rows, (r) => r.width, even) };
}

/** The log loss of giving each side half of the decisive share, and the draw the rest. */
function coinLoss(decisive: number, games: number): number {
  if (games === 0) return 0;
  const share = decisive / games;
  const part = (x: number, chance: number) => (x === 0 ? 0 : -x * Math.log(chance));
  return part(share, share / 2) + part(1 - share, 1 - share);
}

export type PooledCheck = Omit<CheckResult, 'season' | 'role' | 'age'>;

/** The mean of `of` over results, each weighing `weight`; 0 when nothing weighs. */
function weighted<T>(results: readonly T[], of: (r: T) => number, weight: (r: T) => number): number {
  const total = results.reduce((s, r) => s + weight(r), 0);
  return total === 0 ? 0 : results.reduce((s, r) => s + of(r) * weight(r), 0) / total;
}

/** Results pooled over age groups (and roles, when `role` is omitted): what a test or a summary line reads. */
export function poolChecks(results: readonly CheckResult[], role?: GameRole): PooledCheck {
  const rs = results.filter((r) => role === undefined || r.role === role);
  const games = rs.reduce((s, r) => s + r.games, 0);
  const decisive = rs.reduce((s, r) => s + r.decisive, 0);
  const withOdds = rs.flatMap((r) => (r.odds ? [{ ...r.odds, games: r.games }] : []));
  return {
    games,
    decisive,
    hit: weighted(rs, (r) => r.hit, (r) => r.decisive),
    rmse: Math.sqrt(weighted(rs, (r) => r.rmse ** 2, (r) => r.games)),
    odds:
      withOdds.length === rs.length
        ? {
            logLoss: weighted(withOdds, (r) => r.logLoss, (r) => r.games),
            coinLoss: coinLoss(decisive, games),
            bands: BAND_FLOORS.map((from, i) => {
              const bands = withOdds.map((r) => r.bands[i]!);
              return {
                from,
                games: bands.reduce((s, b) => s + b.games, 0),
                said: weighted(bands, (b) => b.said, (b) => b.games),
                won: weighted(bands, (b) => b.won, (b) => b.games),
              };
            }),
          }
        : null,
  };
}
