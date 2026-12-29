/**
 * The frozen forecasts of the national club rating (DESIGN §72.3): what it said of a game before the game was played, kept
 * as it was said. The forward-chain test (§53.1) replays the past with a model chosen on that past; these are the only
 * forecasts no later choice can have touched. Pure but for readForecastLogs.
 *
 * - A game is frozen once, only on a day before its own, and never changed: `freeze` appends, and throws nothing away.
 * - A game is its age group, its day and its two teams as the event prints them (a pair that meets twice in a day, in
 *   order). One moved to another day is a new game; the old forecast stays, unplayed.
 * - A team the event renamed after the freeze keeps its old name in the log. RENAMED_TEAMS says what it became, so that its
 *   games are scored. A freeze made after the rename has its games again under the new name: the first forecast counts.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import { RatingFileSchema } from './rating-schema';
import { scoreForecasts, type CheckResult } from './build';
import { seasonOf } from '../../domain/club-rating/rated-events';
import { GAME_AGES, GAME_ROLES } from '../../domain/club-rating/rated-event';
import type { RatedGame } from './games';
import type { Resolver } from './identity';
import { DEFAULT_PARAMS, type RatingParams } from './params';
import { forecastGames } from './forecast';
import { type SeasonPriors } from './equations';

export const FORECAST_DIR = 'data/field-hockey/club-rating/forecasts';

/**
 * Teams an event renamed between a freeze and its games, by event: the frozen name, then the one in the results.
 * `pnpm club-forecasts --score` prints the frozen names it cannot find. List one only when it is shown to be the same team.
 */
export const RENAMED_TEAMS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  // Each kept its TourneyMachine team id in data/field-hockey/nitq.json when the read of December 27, 11:24 UTC, renamed it.
  'nitq-downingtown-2027': { 'Delaware Sharks U!6': 'Delaware Sharks U16', 'PPA Fire': 'PPA 2', 'PPA Heat': 'PPA 1' },
};

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Chance = z.number().min(0).max(1);

const FrozenGameSchema = z.object({
  date: Day,
  age: z.enum(GAME_AGES),
  role: z.enum(GAME_ROLES),
  teams: z.tuple([z.string().min(1), z.string().min(1)]),
  /** The clubs the two teams were read as that day. */
  clubs: z.tuple([z.string().min(1), z.string().min(1)]),
  /** Goals, first team less second, uncapped. */
  margin: z.number(),
  /** The chances of the first team winning, a draw, and the second winning. */
  odds: z.tuple([Chance, Chance, Chance]),
});

const FreezeSchema = z
  .object({
    /** The day (UTC) the forecasts were made: before every game's. */
    frozenOn: Day,
    /** What they were made from: the season's games the rating held, and the day of the last. */
    from: z.object({ games: z.number().int().min(0), through: Day.nullable() }),
    /** The model's constants that day; one frozen before §76 or §81.8 has none of its. */
    method: RatingFileSchema.shape.method.omit({ draws: true, seed: true }).partial({ lambdaLabel: true, lambdaMark: true, bestTeam: true, surplusCarry: true, lowerFlight: true }),
    games: z.array(FrozenGameSchema).min(1),
  })
  .refine((f) => f.games.every((g) => g.date > f.frozenOn), 'a forecast frozen on or after its game’s day');

export const ForecastLogSchema = z
  .object({ event: z.string().min(1), freezes: z.array(FreezeSchema).min(1) })
  .refine((l) => l.freezes.every((f, i) => i === 0 || f.frozenOn >= l.freezes[i - 1]!.frozenOn), 'freezes out of order');

export type FrozenGame = z.infer<typeof FrozenGameSchema>;
export type ForecastLog = z.infer<typeof ForecastLogSchema>;

const plain = (team: string) => team.trim().toLowerCase();
const gameKey = (g: { age: string; date: string; teams: readonly [string, string] }) => [g.age, g.date, ...g.teams.map(plain).sort()].join('|');

/** Games by gameKey, each pair's meetings of a day in order. */
function byKey<T extends { age: string; date: string; teams: readonly [string, string] }>(games: readonly T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const g of games) out.set(gameKey(g), [...(out.get(gameKey(g)) ?? []), g]);
  return out;
}

const round = (x: number) => Math.round(x * 1000) / 1000 + 0;

export interface FreezeInput {
  event: string;
  /** The event's log so far, or null. */
  log: ForecastLog | null;
  /** Its games to play, both teams named (their scores are not read). */
  scheduled: readonly RatedGame[];
  /** Every rated game held; those of the season dated up to `today` are what the forecasts are made from. */
  held: readonly RatedGame[];
  priors: SeasonPriors | undefined;
  resolver: Resolver;
  /** YYYY-MM-DD, UTC. */
  today: string;
  /** Games from tomorrow up to this many days ahead are frozen; later ones wait for a later, better informed run. */
  days: number;
  params?: RatingParams;
}

/** The log with today's forecasts of the games not yet in it, and how many; the same log when there are none. */
export function freeze({ event, log, scheduled, held, priors, resolver, today, days, params: p = DEFAULT_PARAMS }: FreezeInput): { log: ForecastLog | null; added: number } {
  const last = new Date(Date.parse(`${today}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const frozen = byKey(log?.freezes.flatMap((f) => f.games) ?? []);
  const fresh = [...byKey(scheduled.filter((g) => g.date > today && g.date <= last))].flatMap(([key, games]) => games.slice(frozen.get(key)?.length ?? 0));
  if (fresh.length === 0) return { log, added: 0 };
  const season = seasonOf(fresh[0]!.date);
  const soFar = held.filter((g) => g.season === season && g.date <= today);
  const games = forecastGames(soFar, fresh, resolver, priors, p).map(
    ({ game, margin, odds }): FrozenGame => ({
      date: game.date,
      age: game.age,
      role: game.role,
      teams: game.teams,
      clubs: [resolver.resolve(game.teams[0], game.event).club!, resolver.resolve(game.teams[1], game.event).club!],
      margin: round(margin),
      odds: [round(odds.win), round(odds.draw), round(odds.loss)],
    }),
  );
  if (games.length === 0) return { log, added: 0 };
  const through = soFar.reduce<string | null>((m, g) => (m === null || g.date > m ? g.date : m), null);
  const made = { frozenOn: today, from: { games: soFar.length, through }, method: p, games };
  return { log: ForecastLogSchema.parse({ event, freezes: [...(log?.freezes ?? []), made] }), added: games.length };
}

export interface LogScore {
  /** Games forecast, and those the rated events hold a score of. */
  frozen: number;
  played: number;
  results: CheckResult[];
  /** Frozen teams, as the log names them, not in the event's results up to the day of its last: renamed since, or never came. */
  missing: string[];
}

/**
 * A log's games under their teams' names now, by gameKey, each pair's meetings of a day in order. Each freeze numbers a
 * pair's meetings by the names it was made with, so a game frozen again under a new name is the same meeting, not the next.
 */
function meetingsNow(log: ForecastLog, nameNow: (team: string) => string): Map<string, FrozenGame[]> {
  const met = new Map<string, number>();
  const now = new Map<string, FrozenGame[]>();
  for (const g of log.freezes.flatMap((f) => f.games)) {
    const nth = met.get(gameKey(g)) ?? 0;
    met.set(gameKey(g), nth + 1);
    const named: FrozenGame = { ...g, teams: [nameNow(g.teams[0]), nameNow(g.teams[1])] };
    const games = now.get(gameKey(named)) ?? now.set(gameKey(named), []).get(gameKey(named))!;
    if (nth === games.length) games.push(named);
  }
  return now;
}

/** One log against the results of the rated games. Every season's constants aside, margins are capped as today's are. */
export function scoreLog(log: ForecastLog, results: readonly RatedGame[], p: RatingParams = DEFAULT_PARAMS, renamed = RENAMED_TEAMS): LogScore {
  const own = results.filter((g) => g.event === log.event);
  const played = byKey(own);
  const nameNow = (team: string) => renamed[log.event]?.[team] ?? team;
  const said = meetingsNow(log, nameNow);
  const forecasts = [...said].flatMap(([key, frozen]) =>
    frozen.flatMap((f, i) => {
      const game = played.get(key)?.[i];
      if (!game) return [];
      // The results may print the two teams the other way round.
      const same = plain(game.teams[0]) === plain(f.teams[0]);
      const [win, draw, loss] = same ? f.odds : [f.odds[2], f.odds[1], f.odds[0]];
      return [{ game, margin: same ? f.margin : -f.margin, odds: { win, draw, loss } }];
    }),
  );
  const seen = new Set(own.flatMap((g) => g.teams.map((t) => `${g.age}|${plain(t)}`)));
  const last = own.reduce((day, g) => (g.date > day ? g.date : day), '');
  const missing = [...new Set(log.freezes.flatMap((f) => f.games).filter((g) => g.date <= last).flatMap((g) => g.teams.filter((t) => !seen.has(`${g.age}|${plain(nameNow(t))}`))))].sort();
  return { frozen: [...said.values()].flat().length, played: forecasts.length, missing, results: forecasts.length === 0 ? [] : scoreForecasts(forecasts, forecasts[0]!.game.season, p) };
}

/** Every log the repository holds, by event id. */
export function readForecastLogs(root: string): ForecastLog[] {
  const dir = path.join(root, FORECAST_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const log = ForecastLogSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
      if (`${log.event}.json` !== f) throw new Error(`club forecasts: ${f} holds ${log.event}`);
      return log;
    });
}
