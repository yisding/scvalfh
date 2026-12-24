/**
 * A match as a row of the league's pages: two sides, each a team or the words for the seat it is waiting for, the sets,
 * the points and the court. The age groups' round pages and the day pages print the same sides.
 */
import { matchNumber, pointsWords, seatSourceWords } from '../../../../domain/club-season/club-season';
import type { LeagueIndex } from '../../../../domain/club-season/club-season';
import type { NcvaMatch, NcvaPool, NcvaSeat } from '../../../../domain/club-season/ncva-event-schema';
import { startDay, startTime } from './league-words';
import type { TeamRef } from './links';
import { teamRef } from './links';

export interface MatchSideView {
  /** The team in the seat, or null while it is not filled. */
  team: TeamRef | null;
  /** Where the seat's team comes from, in words ('Winner of match 1'), or null for a seat seeded directly. */
  slot: string | null;
  /** Sets won, or null before a result. */
  sets: number | null;
  result: 'won' | 'lost' | null;
}

export interface MatchView {
  key: string;
  /** 'Match 3', or the bracket's name for a one-match bracket. */
  label: string;
  time: string;
  /** 'Jan 10' when the round is played on more than one day, so a row says which; null in a one-day round. */
  day: string | null;
  /** The start as an ISO instant, for `<time dateTime>`. */
  dateTime: string;
  court: string;
  site: string;
  sides: [MatchSideView, MatchSideView];
  /** Each set's points, position one's first: '25-22, 21-25, 15-12'; null before a result. */
  points: string | null;
  /** 'No result posted' for a match with no result; null otherwise. */
  status: string | null;
}

export function matchLabel(match: NcvaMatch, pool: NcvaPool): string {
  const n = matchNumber(match, pool);
  return n === null ? pool.name : `Match ${n}`;
}

/** One side of a match: the team in the seat or where it comes from, its sets, and whether it won. */
export function sideView(league: LeagueIndex, season: string, seat: NcvaSeat, winner: number | null, pool: NcvaPool): MatchSideView {
  return {
    team: seat.team === null ? null : teamRef(league, season, seat.team),
    slot: seat.from === null ? null : seatSourceWords(league, seat.from, pool),
    sets: seat.sets,
    result: winner === null || seat.team === null ? null : winner === seat.team ? 'won' : 'lost',
  };
}

export function matchView(league: LeagueIndex, season: string, match: NcvaMatch, pool: NcvaPool, withDay: boolean): MatchView {
  const { court, site } = courtOf(league, match.courtId);
  return {
    key: String(match.id),
    label: matchLabel(match, pool),
    time: startTime(match.start),
    day: withDay ? startDay(match.start) : null,
    dateTime: match.start,
    court,
    site,
    sides: [sideView(league, season, match.one, match.winner, pool), sideView(league, season, match.two, match.winner, pool)],
    points: match.points.length > 0 ? pointsWords(match.points) : null,
    status: match.one.sets === null ? 'No result posted' : null,
  };
}

const siteCache = new WeakMap<LeagueIndex, Map<number, { court: string; site: string }>>();

export function courtOf(league: LeagueIndex, courtId: number): { court: string; site: string } {
  let map = siteCache.get(league);
  if (!map) {
    const sites = new Map(league.file.sites.map((s) => [s.id, s.name]));
    map = new Map(league.file.courts.map((c) => [c.id, { court: c.name, site: sites.get(c.siteId) ?? '' }]));
    siteCache.set(league, map);
  }
  return map.get(courtId) ?? { court: '', site: '' };
}
