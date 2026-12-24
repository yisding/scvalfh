/**
 * The steps every level's lists are made of (level-list-view.ts), over any games: a side's short name, whether a game
 * has a side in a league, a team's next game and record, a list's days, the hub's two windows and a list's counts.
 */

import { getTeamBySlug } from '../../../catalog/teams/teams';
import { shiftDateKey, shortDate } from '../../../core/dates';
import { byDateThenId } from '../../../domain/games/game-order';
import { recordString } from '../../../domain/games/record-words';
import { finalsRecord } from '../../../domain/results/finals-record';
import type { Game, GameSide } from '../../../model/game';
import type { LeagueId } from '../../../model/ids';

/** A side's short name: the registry's for one of our schools, else the name the source gave. */
export function sideShortName(side: GameSide): string {
  const team = side.slug ? getTeamBySlug(side.slug) : undefined;
  return team ? team.shortName : side.name;
}

/** Whether either side is a school of `league`. */
export function hasSideInLeague(game: Game, league: LeagueId): boolean {
  const of = (side: GameSide) => (side.slug ? getTeamBySlug(side.slug)?.league : undefined);
  return of(game.home) === league || of(game.away) === league;
}

/** A game still to come as of `today`: not final, not postponed, dated today or later. */
const isUpcoming = (game: Game, today: string): boolean =>
  game.status !== 'final' && game.status !== 'postponed' && game.dateKey >= today;

/** 'Mon Nov 23 at Leland' / 'Wed Jan 6 vs Gunn': the team's next listed game from `today` on, or null. */
export function nextGameLabel(games: readonly Game[], teamId: string, today: string): string | null {
  const next = games.filter((g) => isUpcoming(g, today)).sort(byDateThenId)[0];
  if (!next) return null;
  const home = next.home.teamId === teamId;
  const other = home ? next.away : next.home;
  return `${shortDate(next.dateLocal)} ${next.site === 'neutral' || home ? 'vs' : 'at'} ${sideShortName(other)}`;
}

/** A day's games under its date. */
export interface DayGroup<Row> {
  dateKey: string;
  /** 'Mon Nov 23'. */
  label: string;
  rows: Row[];
}

/** The games by day, in the order their days first appear, each day's games by time; `rowsOf` makes a day's rows. */
export function groupByDay<Row>(games: readonly Game[], rowsOf: (games: readonly Game[]) => Row[]): Array<DayGroup<Row>> {
  const days = new Map<string, Game[]>();
  for (const g of games) days.set(g.dateKey, [...(days.get(g.dateKey) ?? []), g]);
  return [...days.entries()].map(([dateKey, list]) => ({
    dateKey,
    label: shortDate(`${dateKey}T12:00:00`),
    rows: rowsOf([...list].sort(byDateThenId)),
  }));
}

/** Whole days, in the order given, until adding the next day would pass `maxRows`; always at least one day. */
export function cappedDays<Day extends { rows: readonly unknown[] }>(days: readonly Day[], maxRows: number): Day[] {
  const out: Day[] = [];
  let rows = 0;
  for (const day of days) {
    if (out.length > 0 && rows + day.rows.length > maxRows) break;
    out.push(day);
    rows += day.rows.length;
  }
  return out;
}

/**
 * A hub's two lists, from a league's games in date order: the finals of the last `windowDays` days (when there are
 * none, those of the latest day with a final), and the games of the coming `windowDays` days (when there are none,
 * those of the next day with a game).
 */
export function hubWindow(
  all: readonly Game[],
  today: string,
  windowDays: number,
): { finals: Game[]; latest: Game[]; next: Game[] } {
  const finals = all.filter((g) => g.status === 'final');
  const upcoming = all.filter((g) => isUpcoming(g, today));
  const since = shiftDateKey(today, -windowDays);
  const until = shiftDateKey(today, windowDays);
  const recentFinals = finals.filter((g) => g.dateKey > since);
  const latestDay = finals.at(-1)?.dateKey;
  const soon = upcoming.filter((g) => g.dateKey < until);
  const nextDay = upcoming[0]?.dateKey;
  return {
    finals,
    latest: recentFinals.length > 0 ? recentFinals : finals.filter((g) => g.dateKey === latestDay),
    next: soon.length > 0 ? soon : upcoming.filter((g) => g.dateKey === nextDay),
  };
}

/**
 * A list's counts as of `today`: finals; not final and dated today or later; not final and dated before today (the
 * day has passed with no score reported). The three account for every game.
 */
export function listCounts(games: readonly Game[], today: string): { played: number; toCome: number; noScore: number } {
  return {
    played: games.filter((g) => g.status === 'final').length,
    toCome: games.filter((g) => g.status !== 'final' && g.dateKey >= today).length,
    noScore: games.filter((g) => g.status !== 'final' && g.dateKey < today).length,
  };
}

/** A team's record over its listed finals ('3-1', '2-0-1'); null before the first. */
export function recordOf(games: readonly Game[], teamId: string): string | null {
  const tally = finalsRecord(games, teamId);
  return tally.w + tally.l + tally.t === 0 ? null : recordString(tally);
}
