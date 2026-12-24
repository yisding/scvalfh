/**
 * A round's page (`/club-season/<season>/<key>/<age group>/<round>`) as words and links: its groups, each pool's table
 * and matches, each bracket's columns. A round whose results are not public has no page. Held by
 * tests/site/features/club-season/club-league.test.ts.
 */
import { plural } from '../../../../core/words';
import type { LeagueIndex, LeaguePool, LeagueRound } from '../../../../domain/club-season/league-index';
import { ageGroupPath, ageGroupTitle, dayPath } from '../../../../domain/club-season/addresses';
import { bracketColumns } from '../../../../domain/club-season/bracket';
import { leagueOf } from '../../../../domain/club-season/league-index';
import { poolTable } from '../../../../domain/club-season/pool-table';
import { ordinal } from '../../../../core/words';
import type { NcvaMatch } from '../../../../domain/club-season/ncva-event-schema';
import { pacificDay } from '../../../../domain/club-season/ncva-event-schema';
import { entryOf, findAgeGroup } from './entries';
import { dayHeading, eventWords, stampLine } from './league-words';
import type { TeamRef } from './links';
import { poolAnchor, roundPath, teamRef } from './links';
import type { MatchView } from './match-rows';
import { matchView } from './match-rows';

export interface PoolRowView {
  key: string;
  seed: number | null;
  finish: number | null;
  team: TeamRef;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
}

export interface PoolView {
  kind: 'pool';
  key: string;
  anchor: string;
  name: string;
  /** 'Final order as the NCVA states it' or why there is none. */
  note: string;
  rows: PoolRowView[];
  hasFinish: boolean;
  matches: MatchView[];
}

export interface BracketView {
  kind: 'bracket';
  key: string;
  anchor: string;
  name: string;
  /** 'The winner finishes 1st' when the source says what the bracket decides; null otherwise. */
  note: string | null;
  columns: MatchView[][];
}

export interface GroupView {
  key: string;
  anchor: string;
  name: string;
  meta: string;
  pools: (PoolView | BracketView)[];
}

export interface RoundView {
  ageGroup: string;
  ageGroupHref: string;
  round: string;
  event: string;
  stamp: string;
  /** The round's days, each with its day page: 'Saturday, January 31, 2026', or two of them. */
  days: { heading: string; href: string }[];
  groups: GroupView[];
  matchCount: number;
  /** The round before and after it in the age group, with a page. */
  prev: { name: string; href: string } | null;
  next: { name: string; href: string } | null;
}

function poolView(league: LeagueIndex, season: string, p: LeaguePool, withDay: boolean): PoolView | BracketView {
  const { pool } = p;
  if (pool.kind === 'bracket') {
    return {
      kind: 'bracket',
      key: String(pool.id),
      anchor: poolAnchor(pool),
      name: pool.name,
      note: pool.winnerFinishes === null ? null : `The winner finishes ${ordinal(pool.winnerFinishes)}`,
      columns: bracketColumns(p.matches).map((col) => col.map((m) => matchView(league, season, m, pool, withDay))),
    };
  }
  const stated = league.places.get(pool.id);
  const table = poolTable(p.matches, stated, pool.complete, pool.teams);
  const hasFinish = table.some((r) => r.finish !== null);
  return {
    kind: 'pool',
    key: String(pool.id),
    anchor: poolAnchor(pool),
    name: pool.name,
    note: hasFinish
      ? 'Finish as the NCVA’s later seats state it.'
      : pool.complete
        ? stated !== undefined && stated.size > 0
          ? 'Seed order; the NCVA’s later seats state no whole order of finish for this pool.'
          : 'Seed order; the NCVA states no order of finish for this pool.'
        : 'Seed order; the pool is not complete.',
    hasFinish,
    rows: table.map((r) => ({
      key: String(r.row),
      seed: r.seed,
      finish: r.finish,
      team: teamRef(league, season, r.row),
      won: r.won,
      lost: r.lost,
      setsWon: r.setsWon,
      setsLost: r.setsLost,
    })),
    matches: p.matches.map((m) => matchView(league, season, m, pool, withDay)),
  };
}

function daysOf(season: string, matches: readonly NcvaMatch[]): { heading: string; href: string }[] {
  return [...new Set(matches.map((m) => pacificDay(m.start)))].sort().map((d) => ({ heading: dayHeading(d), href: dayPath(season, d) }));
}

/** A round's page, or null for an address the build does not have (a hidden round has none). */
export function buildRoundView(season: string, key: string, ageGroupSlugParam: string, roundSlug: string): RoundView | null {
  const entry = entryOf(season, key);
  if (!entry) return null;
  const league = leagueOf(entry.file);
  const ag = findAgeGroup(entry, ageGroupSlugParam);
  if (!ag) return null;
  const i = ag.rounds.findIndex((r) => r.slug === roundSlug);
  const round = ag.rounds[i];
  if (!round || !round.shown) return null;
  const link = (r: LeagueRound | undefined) => (r && r.shown ? { name: r.round.name, href: roundPath(season, key, ag, r) } : null);
  const all = round.groups.flatMap((g) => g.pools.flatMap((p) => p.matches));
  // A round on two days (114 pools of the 2025-26 league are split over a weekend): each row then says its day.
  const withDay = new Set(all.map((m) => pacificDay(m.start))).size > 1;
  return {
    ageGroup: ageGroupTitle(ag.ageGroup),
    ageGroupHref: ageGroupPath(season, key, ag),
    round: round.round.name,
    event: eventWords(entry),
    stamp: stampLine(entry.file.fetchedAt),
    days: daysOf(season, all),
    groups: round.groups.map((g) => {
      const n = g.pools.reduce((k, p) => k + p.matches.length, 0);
      return {
        key: String(g.group.id),
        anchor: `group-${g.group.abbreviation.toLowerCase() || g.group.id}`,
        name: g.group.name,
        meta: plural(n, 'match', 'matches'),
        pools: g.pools.map((p) => poolView(league, season, p, withDay)),
      };
    }),
    matchCount: round.matchCount,
    prev: link(ag.rounds.slice(0, i).reverse().find((r) => r.shown)),
    next: link(ag.rounds.slice(i + 1).find((r) => r.shown)),
  };
}
