/**
 * The college rating's test (`pnpm build-college-rating --check`; DESIGN §83.3):
 * a season is played again day by day, and each day's games are forecast from the games before that day alone.
 */

import type { CollegeStanding } from '../../domain/college-rating/rankings-schema';
import { DEFAULT_BUILD, likelyStandings, placesIn, type BuildOptions } from './build';
import { fitCollege, type CollegeFit } from './fit';
import type { CollegeParams } from './params';
import { hasHost, marginOf } from './results';
import type { CollegeResults } from './results-schema';

export interface Forecast {
  season: number;
  date: string;
  home: string;
  away: string;
  /** The two are of different divisions. */
  cross: boolean;
  /** The home side's goals more than the visitors', as the fit before that day expects, the home edge in it. */
  expected: number;
  /** As it was played, uncapped: 0 if it went to a shootout. */
  margin: number;
  /** The mean square miss the fit allows for (`CollegeFit.spread`). */
  spread: number;
}

/** The games of `season` forecast, each from the fit of everything before it; `days` is how often the fit is made anew. */
export function forecastSeason(seasons: readonly CollegeResults[], season: number, p: CollegeParams, days = 1): Forecast[] {
  const at = seasons.findIndex((s) => s.season === season);
  const now = seasons[at]!;
  const earlier = seasons.slice(0, at);
  const division = new Map(now.schools.map(([slug, , d]) => [slug, d]));
  const out: Forecast[] = [];
  let until = '';
  let fit: CollegeFit;
  let strength = new Map<string, number>();
  for (const game of now.games) {
    const [date, home, away] = game;
    if (date >= until) {
      fit = fitCollege([...earlier, { ...now, games: now.games.filter((g) => g[0] < date) }], p);
      strength = new Map(fit.teams.map((t) => [t.slug, t.strength]));
      until = new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
    }
    out.push({
      season,
      date,
      home,
      away,
      cross: division.get(home) !== division.get(away),
      expected: strength.get(home)! - strength.get(away)! + (hasHost(game, division.get(home)!) ? fit!.homeEdge : 0),
      margin: marginOf(game),
      spread: fit!.spread(game),
    });
  }
  return out;
}

/** The chance to win that the Elo scale gives a side expected to be `goals` better. */
export const chance = (goals: number, { eloPerGoal }: Pick<CollegeParams, 'eloPerGoal'>): number => 1 / (1 + 10 ** ((-goals * eloPerGoal) / 400));

export interface Score {
  /** Games with a winner in play. */
  games: number;
  /** The share of them whose winner was the side the fit expected. */
  winners: number;
  /** The mean log loss of the chances given: 0.693 is a coin's. */
  logLoss: number;
  /** The root mean square miss in goals, margins capped. */
  miss: number;
  /**
   * The misses squared, as a share of what the fit allows for. 1 is a fit that knows how sure it is. Likely places are made
   * of that sureness, and `checkRanges` alone would pass a fit that has it wrong: its hindsight is the same fit's.
   */
  strayed: number;
}

export function scoreForecasts(forecasts: readonly Forecast[], p: Pick<CollegeParams, 'eloPerGoal' | 'marginCap'>): Score {
  const decided = forecasts.filter((f) => f.margin !== 0);
  let [right, loss, square, strayed] = [0, 0, 0, 0];
  for (const { expected, margin } of decided) {
    const won = Math.sign(margin) * expected;
    if (won > 0) right += 1;
    loss -= Math.log(chance(won, p));
  }
  for (const { expected, margin, spread } of forecasts) {
    const missed = (Math.max(-p.marginCap, Math.min(p.marginCap, margin)) - expected) ** 2;
    square += missed;
    strayed += missed / spread;
  }
  return { games: decided.length, winners: right / decided.length, logLoss: loss / decided.length, miss: Math.sqrt(square / forecasts.length), strayed: strayed / forecasts.length };
}

/** Favorites by the chance they were given, in tenths from 50% up: how many there were, what was said, and how many won. */
export function calibration(forecasts: readonly Forecast[], p: Pick<CollegeParams, 'eloPerGoal'>): { from: number; games: number; said: number; won: number }[] {
  const bands = [0.5, 0.6, 0.7, 0.8, 0.9].map((from) => ({ from, games: 0, said: 0, won: 0 }));
  for (const { expected, margin } of forecasts) {
    if (margin === 0) continue;
    const said = chance(Math.abs(expected), p);
    const band = bands[Math.min(4, Math.floor((said - 0.5) * 10))]!;
    band.games += 1;
    band.said += said;
    if (margin * expected > 0) band.won += 1;
  }
  return bands.map((b) => ({ ...b, said: b.games ? b.said / b.games : 0, won: b.games ? b.won / b.games : 0 }));
}

/** How many teams' likely places held, and how wide they were on average. */
export interface RangeCheck {
  held: number;
  width: number;
}

/**
 * Whether likely places hold: those given from the games before `until`, against where the teams stood that day as
 * the whole season tells it. Hindsight is unsure too, so it is drawn the same way, and the share of it inside an honest 80%
 * range is about 80%, or a little more, as a range includes both its ends (DESIGN §65.2).
 */
export function checkRanges(seasons: readonly CollegeResults[], season: number, until: string, options: BuildOptions = DEFAULT_BUILD): { overall: RangeCheck; own: RangeCheck } {
  const at = seasons.findIndex((s) => s.season === season);
  const now = seasons[at]!;
  const then = { ...now, games: now.games.filter((g) => g[0] < until) };
  const given = likelyStandings([...seasons.slice(0, at), then], options);
  const ranked = new Set(given.keys());
  const hindsight = fitCollege(seasons.slice(0, at + 1), options.params);
  const held = { overall: 0, own: 0 };
  const draws = Math.min(options.draws, 200);
  for (const draw of hindsight.draws(draws, options.seed + 1)) {
    const places = placesIn(draw, ranked);
    for (const [slug, { overall, own, division }] of given) {
      const inside = (s: CollegeStanding, place: number) => Number(place >= s.range[0] && place <= s.range[1]);
      held.overall += inside(overall, places.overall.get(slug)!);
      held.own += inside(own, places[division].get(slug)!);
    }
  }
  const all = [...given.values()];
  const width = (of: (x: (typeof all)[number]) => CollegeStanding) => all.reduce((n, x) => n + of(x).range[1] - of(x).range[0] + 1, 0) / all.length;
  return {
    overall: { held: held.overall / (draws * all.length), width: width((x) => x.overall) },
    own: { held: held.own / (draws * all.length), width: width((x) => x.own) },
  };
}
