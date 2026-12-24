/**
 * A club team's season in the NCVA league: its matches from its own side, by day, with its record.
 */

import type { LeagueIndex } from './league-index';
import { byStart, resultsShown } from './league-index';
import type {
  NcvaAgeGroup,
  NcvaGroup,
  NcvaMatch,
  NcvaPool,
  NcvaRound,
  NcvaSeat,
  NcvaStanding,
  NcvaTeam,
  NcvaTeamRow,
} from './ncva-event-schema';
import { pacificDay } from './ncva-event-schema';

export type MatchResult = 'won' | 'lost' | 'split';

/** A match from one team row's side: its sets won and lost, each set's points in its order, and the result. */
export interface SideView {
  mine: NcvaSeat;
  theirs: NcvaSeat;
  /** null before a result. */
  result: MatchResult | null;
  /** Each set's points, this side's first: [[25, 22], [21, 25], [15, 12]]. */
  points: [number, number][];
}

export function fromSide(match: NcvaMatch, row: number): SideView {
  const mineIsOne = match.one.team === row;
  const mine = mineIsOne ? match.one : match.two;
  const theirs = mineIsOne ? match.two : match.one;
  const scored = mine.sets !== null && theirs.sets !== null;
  return {
    mine,
    theirs,
    result: !scored ? null : match.split ? 'split' : match.winner === row ? 'won' : match.winner === null ? null : 'lost',
    points: match.points.map(([a, b]) => (mineIsOne ? [a, b] : [b, a])),
  };
}

/** One match of a team's season, with where it sits in the league. */
export interface SeasonMatch {
  match: NcvaMatch;
  /** The team's row in it (a 17s team plays under its Championship row and its 18/17 League row). */
  row: number;
  ageGroup: NcvaAgeGroup;
  round: NcvaRound;
  group: NcvaGroup;
  pool: NcvaPool;
  side: SideView;
  /** The opponent's row, or null while the seat is not filled. */
  opponent: number | null;
}

export interface SeasonDay {
  /** The Pacific day, 'YYYY-MM-DD'. */
  day: string;
  matches: SeasonMatch[];
}

export interface TeamSeason {
  days: SeasonDay[];
  /** The rounds the team was seated in whose results are not public: their matches are left out. */
  hiddenRounds: NcvaRound[];
  /** Each of the team's rows with its standings line, if the age group has standings. */
  rows: { row: NcvaTeamRow; ageGroup: NcvaAgeGroup; standing: NcvaStanding | null }[];
}

/**
 * A team's season across all its rows: every match one of its rows is seated in, in a round whose results are public,
 * by Pacific day, then start, then label. A day is the Pacific day of the start (a match at 11:30 PM on a Saturday is
 * Saturday's, whatever UTC says), and the order is by the instant, so a day across a DST change orders as played.
 */
export function teamSeason(league: LeagueIndex, team: NcvaTeam): TeamSeason {
  const rowIds = new Set(team.rows.map((r) => r.id));
  const seen = new Set<number>();
  const all: SeasonMatch[] = [];
  const hidden = new Map<number, NcvaRound>();
  for (const r of team.rows) {
    for (const match of league.matchesOfRow.get(r.id) ?? []) {
      if (seen.has(match.id)) continue;
      seen.add(match.id);
      const pool = league.pool.get(match.poolId)!;
      const group = league.group.get(pool.groupId)!;
      const round = league.round.get(group.roundId)!;
      if (!resultsShown(league.file, round)) {
        hidden.set(round.id, round);
        continue;
      }
      const row = rowIds.has(match.one.team ?? -1) ? match.one.team! : match.two.team!;
      const side = fromSide(match, row);
      all.push({ match, row, ageGroup: league.ageGroup.get(round.ageGroupId)!, round, group, pool, side, opponent: side.theirs.team });
    }
  }
  all.sort((a, b) => byStart(a.match, b.match));
  const days: SeasonDay[] = [];
  for (const m of all) {
    const day = pacificDay(m.match.start);
    const last = days.at(-1);
    if (last && last.day === day) last.matches.push(m);
    else days.push({ day, matches: [m] });
  }
  // The index's lines, not the file's: a place is the one the age group's page prints (`orderStandings`).
  const standingOf = new Map(league.ageGroups.flatMap((a) => a.standings.map((s) => [s.team, s] as const)));
  return {
    days,
    hiddenRounds: [...hidden.values()].sort((a, b) => a.id - b.id),
    rows: team.rows.map((row) => ({ row, ageGroup: league.ageGroup.get(row.ageGroupId)!, standing: standingOf.get(row.id) ?? null })),
  };
}
