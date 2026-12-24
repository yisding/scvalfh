/**
 * A season's volleyball club rating and its test (docs/design/volleyball-rating.md). Pure apart from what it is given.
 *
 * - **A club is its best team of the age group**, as its rating's owner asked of field hockey's: a club with one strong
 *   16s team and four others is as good at 16s as that team.
 * - **The seasons are fitted in order**, each expecting what the one before it left (./fit.ts `carried`).
 * - **The rank range** is where a club's best team stands in 200 draws of every strength: its 10th to 90th percentile.
 */

import { quantile } from '../club-rating/rank-draws';
import { seasonBefore } from './club-season';
import { meanMargin, normals, SeasonFit, type Carried } from './fit';
import { CLUB_SLUGS } from './home-clubs';
import type { RatedMatch, RatedResults, RatedTeam } from './matches';
import { DEFAULT_PARAMS, type VolleyballParams } from './params';
import { RATING_AGES, VolleyballRatingSchema, type RatedVolleyballClub, type VolleyballRating } from './rating-schema';

export interface BuildOptions {
  season: string;
  /** How many places `pTop` calls the top. */
  topSize: number;
  draws: number;
  seed: number;
  params: VolleyballParams;
}

export const DEFAULT_BUILD: Omit<BuildOptions, 'season'> = { topSize: 10, draws: 200, seed: 20261224, params: DEFAULT_PARAMS };

/** Never -0, which JSON writes as 0. */
const round = (x: number, places = 2) => Math.round(x * 10 ** places) / 10 ** places + 0;

/** Each season's matches, in order of day. */
function bySeason(matches: readonly RatedMatch[]): Map<string, RatedMatch[]> {
  const out = new Map<string, RatedMatch[]>();
  for (const m of matches) {
    const own = out.get(m.season);
    if (own) own.push(m);
    else out.set(m.season, [m]);
  }
  return out;
}

/** What a season starts from: the season before it fitted whole, itself from the one before that, as far back as matches go. */
export function carriedInto(season: string, seasons: ReadonlyMap<string, readonly RatedMatch[]>, p: VolleyballParams = DEFAULT_PARAMS): Carried | null {
  const before = seasonBefore(season);
  const own = seasons.get(before);
  return own ? fitOf(own, carriedInto(before, seasons, p), p).carried() : null;
}

export function fitOf(matches: readonly RatedMatch[], before: Carried | null, p: VolleyballParams = DEFAULT_PARAMS): SeasonFit {
  const fit = new SeasonFit(p, before);
  for (const m of matches) fit.add(m);
  return fit.solve();
}

/** The chance the first team wins, from the expected margin and how unsure the two strengths are. */
export function winChance(margin: number, doubt: number, p: VolleyballParams = DEFAULT_PARAMS): number {
  return 1 / (1 + Math.exp((-p.steepness * margin) / Math.sqrt(1 + p.doubt * doubt)));
}

function record(team: RatedTeam, matches: readonly RatedMatch[]): { won: number; lost: number } {
  let [won, lost] = [0, 0];
  for (const m of matches) {
    const side = m.teams.indexOf(team);
    if (side === -1) continue;
    const margin = setMargin(m) * (side === 0 ? 1 : -1);
    if (margin > 0) won += 1;
    else if (margin < 0) lost += 1;
  }
  return { won, lost };
}

/** Sets won less sets lost, the first team's side: 0 for a match level in sets, which nobody won. */
export const setMargin = (m: RatedMatch): number => m.sets.reduce((sum, [a, b]) => sum + Math.sign(a - b), 0);

/** The region's clubs with a team of the age group that has played, each with those teams, best first. */
function clubsOf(fit: SeasonFit, age: number): Map<string, RatedTeam[]> {
  const clubs = new Map<string, RatedTeam[]>();
  for (const t of fit.teams.values()) {
    if (!t.home || t.club === null || t.age !== age || !fit.played.has(t.key)) continue;
    const own = clubs.get(t.club);
    if (own) own.push(t);
    else clubs.set(t.club, [t]);
  }
  for (const teams of clubs.values()) teams.sort((x, y) => fit.strength(y) - fit.strength(x) || (x.key < y.key ? -1 : 1));
  return clubs;
}

interface RankedClub {
  club: string;
  teams: RatedTeam[];
  /** The teams seen enough to judge the club by, best first: one seen for a match or two waits. */
  standing: RatedTeam[];
}

/** The clubs with a team seen enough, best first by their best one. */
function rankedClubs(fit: SeasonFit, clubs: ReadonlyMap<string, RatedTeam[]>, p: VolleyballParams): RankedClub[] {
  return [...clubs]
    .map(([club, teams]) => ({ club, teams, standing: teams.filter((t) => fit.played.get(t.key)! >= p.minMatches) }))
    .filter((c) => c.standing.length > 0)
    .sort((x, y) => fit.strength(y.standing[0]!) - fit.strength(x.standing[0]!) || (x.club < y.club ? -1 : 1));
}

/** Each ranked club's place in every draw of the fit, its best team of that draw standing for it. */
function drawnRanks(fit: SeasonFit, ranked: readonly RankedClub[]): number[][] {
  const best = ranked.map((c) => {
    const drawn = c.standing.map((t) => fit.drawnStrengths(t));
    return drawn[0]!.map((_, i) => Math.max(...drawn.map((d) => d[i]!)));
  });
  const ranks = ranked.map((): number[] => []);
  for (let i = 0; i < (best[0]?.length ?? 0); i++) {
    const order = best.map((d, k) => [d[i]!, k] as const).sort((x, y) => y[0] - x[0]);
    order.forEach(([, k], place) => ranks[k]!.push(place + 1));
  }
  return ranks;
}

/** The places that hold 80 of 100 draws. */
const rangeOf = (ranks: readonly number[]): [number, number] => [quantile(ranks, 0.1), quantile(ranks, 0.9)];

export function buildVolleyballRating(results: RatedResults, options: BuildOptions): VolleyballRating {
  const { season, topSize, draws, seed, params: p } = options;
  const seasons = bySeason(results.matches);
  const own = seasons.get(season);
  if (!own) throw new Error(`volleyball rating: no matches in ${season}`);
  const before = carriedInto(season, seasons, p);
  const fit = fitOf(own, before, p).sample(draws, normals(seed));

  const ages = Object.fromEntries(
    RATING_AGES.map((age) => {
      const clubs = clubsOf(fit, age);
      const ranked = rankedClubs(fit, clubs, p);
      const ranks = drawnRanks(fit, ranked);
      const average = ranked.reduce((sum, c) => sum + fit.strength(c.standing[0]!), 0) / Math.max(1, ranked.length);
      const describeTeam = (t: RatedTeam) => ({
        ...(t.code === null ? {} : { code: t.code }),
        name: t.name ?? t.code!,
        rating: round(fit.strength(t) - average),
        ...record(t, own),
        matches: fit.played.get(t.key)!,
      });
      const facts = (club: string) => ({ club, name: results.clubNames.get(club) ?? club, slug: CLUB_SLUGS[club] ?? null });
      return [
        `u${age}`,
        {
          matches: own.filter((m) => m.teams.some((t) => t.home && t.age === age)).length,
          clubs: ranked.map(({ club, teams, standing }, k): RatedVolleyballClub => ({
            rank: k + 1,
            ...facts(club),
            rating: round(fit.strength(standing[0]!) - average),
            range: rangeOf(ranks[k]!),
            pTop: round(ranks[k]!.filter((r) => r <= topSize).length / draws),
            events: new Set(own.filter((m) => m.teams.some((t) => teams.includes(t))).map((m) => m.event)).size,
            teams: teams.map(describeTeam),
          })),
          unranked: [...clubs]
            .filter(([club]) => !ranked.some((c) => c.club === club))
            .map(([club, teams]) => ({ ...facts(club), matches: teams.reduce((sum, t) => sum + fit.played.get(t.key)!, 0) }))
            .sort((x, y) => x.name.localeCompare(y.name, 'en')),
        },
      ];
    }),
  );
  return VolleyballRatingSchema.parse({
    season,
    asOf: own.at(-1)!.date,
    topSize,
    priorSeason: before ? seasonBefore(season) : null,
    events: results.events.filter((e) => own.some((m) => m.event === e.id)).map((e) => e.id),
    method: { ...p, draws, seed },
    ages,
  });
}

/** How forecasts of matches did, against what the same matches say of a coin. */
export interface VolleyballCheck {
  matches: number;
  /** Of the matches somebody won, the share whose winner was the favourite. */
  hit: number;
  /** The mean log loss of the chances given, lower is better; a coin's is 0.693. */
  logLoss: number;
  /** Root mean square error of the expected mean margin a set, in points. */
  rmse: number;
  /** Favourites by the chance they were given, in tenths from a half: how many, the mean chance said, and the share that won. */
  bands: { from: number; matches: number; said: number; won: number }[];
}

export interface Forecast {
  match: RatedMatch;
  /** The expected mean margin a set, the first team's side. */
  margin: number;
  /** The chance the first team wins. */
  chance: number;
  /** Whether both teams had played this season before that day. */
  known: boolean;
}

/**
 * The forward-chain test: every match of a season forecast from the days before its own, and from last season. A day is
 * forecast whole before any of it is learnt. `draws` sets how finely the strengths' doubt is measured.
 */
export function forecastSeason(results: RatedResults, season: string, p: VolleyballParams = DEFAULT_PARAMS, draws = 16): Forecast[] {
  const seasons = bySeason(results.matches);
  const own = seasons.get(season) ?? [];
  const fit = new SeasonFit(p, carriedInto(season, seasons, p));
  const normal = normals(1);
  const out: Forecast[] = [];
  for (let i = 0; i < own.length; ) {
    let end = i;
    while (end < own.length && own[end]!.date === own[i]!.date) end++;
    const day = own.slice(i, end);
    for (const m of day) for (const t of m.teams) fit.seat(t);
    fit.solve(25, 1e-7).sample(draws, normal, 20, 1e-5);
    for (const match of day) {
      const [a, b] = match.teams;
      const margin = fit.strength(a) - fit.strength(b);
      out.push({ match, margin, chance: winChance(margin, fit.doubt(a, b), p), known: fit.played.has(a.key) && fit.played.has(b.key) });
    }
    for (const m of day) fit.add(m);
    i = end;
  }
  return out;
}

export interface VolleyballRangeCheck {
  season: string;
  /** The ranges are as of the matches before this day. */
  until: string;
  clubs: number;
  /** The mean chance, with the whole season known, that a club's place was inside its range: about 0.8 is honest. */
  held: number;
  /** The mean number of places a range spans, over every ranked club and over the ten best of each age group. */
  width: number;
  topWidth: number;
}

/**
 * The rank ranges' own test: the ranges a season's matches before a day give, against where the whole season says the
 * same teams stand. Hindsight is unsure too, so it is drawn as the ranges are.
 */
export function checkRanges(results: RatedResults, season: string, until: string, draws = 200, p: VolleyballParams = DEFAULT_PARAMS): VolleyballRangeCheck {
  const seasons = bySeason(results.matches);
  const own = seasons.get(season) ?? [];
  const before = carriedInto(season, seasons, p);
  const then = fitOf(own.filter((m) => m.date < until), before, p).sample(draws, normals(1));
  const after = fitOf(own, before, p).sample(draws, normals(2));
  const rows = RATING_AGES.flatMap((age) => {
    const ranked = rankedClubs(then, clubsOf(then, age), p);
    const later = drawnRanks(after, ranked);
    return drawnRanks(then, ranked).map((ranks, k) => {
      const [low, high] = rangeOf(ranks);
      return { top: k < DEFAULT_BUILD.topSize, width: high - low + 1, held: later[k]!.filter((r) => r >= low && r <= high).length / draws };
    });
  });
  const mean = (list: readonly number[]) => list.reduce((sum, x) => sum + x, 0) / Math.max(1, list.length);
  return {
    season,
    until,
    clubs: rows.length,
    held: mean(rows.map((r) => r.held)),
    width: mean(rows.map((r) => r.width)),
    topWidth: mean(rows.filter((r) => r.top).map((r) => r.width)),
  };
}

const BANDS = [0.5, 0.6, 0.7, 0.8, 0.9];

/** Scores forecasts of the matches somebody won; the chance is held between 1 and 199 in 200, as no match is certain. */
export function scoreForecasts(forecasts: readonly Forecast[]): VolleyballCheck {
  const bands = BANDS.map((from) => ({ from, matches: 0, said: 0, won: 0 }));
  let [n, hits, loss, squares] = [0, 0, 0, 0];
  for (const { match, margin, chance } of forecasts) {
    const sets = setMargin(match);
    if (sets === 0) continue;
    const said = Math.min(0.995, Math.max(0.005, sets > 0 ? chance : 1 - chance));
    n += 1;
    loss -= Math.log(said);
    squares += (margin - meanMargin(match.sets)) ** 2;
    const favourite = Math.max(said, 1 - said);
    const right = said > 0.5 ? 1 : said === 0.5 ? 0.5 : 0;
    hits += right;
    const band = bands[Math.min(BANDS.length - 1, Math.floor((favourite - 0.5) * 10 + 1e-9))]!;
    band.matches += 1;
    band.said += favourite;
    band.won += right;
  }
  return {
    matches: n,
    hit: hits / n,
    logLoss: loss / n,
    rmse: Math.sqrt(squares / n),
    bands: bands.map((b) => ({ ...b, said: b.matches ? b.said / b.matches : 0, won: b.matches ? b.won / b.matches : 0 })),
  };
}
