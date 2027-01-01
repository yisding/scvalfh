/**
 * A pool's table and a team's place in it. The order is TourneyMachine's; this module only says which neighbours it
 * lists that are level by the event's own rules, since a level place is not settled by the order they are printed in
 * (regs D.2, D.3; DESIGN §35.5). Held by tests/site/features/tournaments/event-model.test.ts.
 */
import { ordinal, plural, signedGd } from '../../../../../core/words';
import { recordString } from '../../../../../domain/games/record-words';
import type { FestivalPool } from '../../../../../domain/tournaments/event-file-schema';
import type { EventModel, TeamRef } from './event-model';
import { teamRef } from './event-model';

/** Whether every game of the pool has a final score: its table is then the final one. */
export function poolComplete(m: EventModel, poolId: string): boolean {
  const games = m.gamesOfPool.get(poolId) ?? [];
  return games.length > 0 && games.every((g) => g.status === 'final');
}

/** Whether any game of the pool is final: before that, TourneyMachine's order is only the seeding. */
export function poolHasResults(m: EventModel, poolId: string): boolean {
  return (m.gamesOfPool.get(poolId) ?? []).some((g) => g.status === 'final');
}

export interface PoolRowModel {
  team: TeamRef;
  /**
   * The place, from TourneyMachine's order; null before any result in the pool, or where that order is no ranking. Teams level on every figure the
   * feed carries (points, wins, goal difference, goals for; regs D.2) share the rank of the first of them
   * (`tied`): TourneyMachine lists such teams alphabetically until the event staff fill the placement sides, and
   * the feed has no head-to-head, shoot-out or coin-toss result (regs D.2–D.3) to break them.
   */
  rank: number | null;
  /** Level with a neighbour on (pts, w, gd, gf): the table prints the rank as '=1'. */
  tied: boolean;
  gp: number;
  w: number;
  l: number;
  t: number;
  gf: number;
  ga: number;
  /** Signed: '+3', '−2', '0'. */
  gd: string;
  pts: number;
  /** '2-1-0'. */
  record: string;
  /** The page's own team (a team page, a club's team section). */
  self: boolean;
}

export interface PoolTableModel {
  id: string;
  /** 'Pool K'. */
  name: string;
  /** 'pool-k': the anchor on the division page. */
  anchor: string;
  divisionShort: string;
  rows: PoolRowModel[];
  complete: boolean;
  hasResults: boolean;
  /** Pool games without a final score yet. */
  toPlay: number;
  /** 'Pool complete', '4 games to play', or '1 game with no score posted' once the event is over. */
  status: string;
  /**
   * What makes two neighbours share a rank, for the table's caption: 'every figure', or 'points' where the event states
   * no tiebreak.
   */
  levelOn: 'every figure' | 'points';
}

export function poolAnchor(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function poolTable(m: EventModel, poolId: string, selfIds: readonly string[] = []): PoolTableModel {
  const pool = m.poolById.get(poolId);
  if (!pool) throw new Error(`event-model: no pool ${poolId}`);
  const division = m.divisionOfPool.get(poolId)!;
  const hasResults = poolHasResults(m, poolId);
  const ranked = hasResults && isRanked(m, pool);
  const complete = poolComplete(m, poolId);
  const toPlay = (m.gamesOfPool.get(poolId) ?? []).filter((g) => g.status !== 'final').length;
  return {
    id: pool.id,
    name: pool.name,
    anchor: poolAnchor(pool.name),
    divisionShort: division.short,
    rows: pool.teamIds.map((id, i) => {
      const r = m.teamById.get(id)!.record;
      const tie = tieAt(m, pool, i + 1);
      return {
        team: teamRef(m, id),
        rank: ranked ? tie.first : null,
        tied: ranked && tie.tied,
        gp: r.w + r.l + r.t,
        w: r.w,
        l: r.l,
        t: r.t,
        gf: r.gf,
        ga: r.ga,
        gd: signedGd(r.gd),
        pts: r.pts,
        record: recordString(r),
        self: selfIds.includes(id),
      };
    }),
    complete,
    hasResults,
    toPlay,
    status: complete ? 'Pool complete' : `${plural(toPlay, 'game')} ${m.over ? 'with no score posted' : 'to play'}`,
    levelOn: m.event.tiebreak === 'points' ? 'points' : 'every figure',
  };
}

/**
 * The key a full tie is level on: the figures of regs D.2 the feed carries (points, wins, goal difference, goals for).
 */
function recordKey(m: EventModel, teamId: string): string {
  const r = m.teamById.get(teamId)!.record;
  return [r.pts, r.w, r.gd, r.gf].join();
}

/**
 * Whether the team at `place` (1-based) in TourneyMachine's order is level on every figure with a neighbour, and the
 * places its tie group spans. TourneyMachine lists fully level teams alphabetically, by the raw name ("Atlanta FHC U19"
 * over "FHL" at 1-0-0, +1, 2 goals). That order is not a result: regs D.2 then goes to the head-to-head result and a
 * shoot-out (a coin toss without time), which the feed does not carry, so a tied place is open until the event staff
 * fill the placement sides (DESIGN §35.5).
 */
export function tieAt(m: EventModel, pool: FestivalPool, place: number): { tied: boolean; first: number; last: number } {
  const ids = pool.teamIds;
  let first = place;
  let last = place;
  while (first > 1 && level(m, ids[first - 2], ids[first - 1])) first--;
  while (last < ids.length && level(m, ids[last - 1], ids[last])) last++;
  return { tied: last > first, first, last };
}

/**
 * Whether two neighbours in TourneyMachine's order are level on what the event's tiebreak lets the feed decide
 * (FestivalEventInfo.tiebreak). The festival's (regs D.2): points, wins, goal difference and goals for. Shooting Star's
 * (its club packet): points, then the head-to-head result, then goal difference (TourneyMachine's `gd`, which already
 * counts at most 8 goals a game, as the packet says), then goals allowed; its fifth step, the goal difference against
 * the next team, is not decided here, so teams it would separate stay shared ("=1"), never a wrong order. The Winter
 * Escape's ('points'): its organizer states no order past the table's points, so teams level on points are level.
 */
function level(m: EventModel, a: string, b: string): boolean {
  if (m.event.tiebreak === 'usafh') return recordKey(m, a) === recordKey(m, b);
  const [ra, rb] = [m.teamById.get(a)!.record, m.teamById.get(b)!.record];
  if (m.event.tiebreak === 'points') return ra.pts === rb.pts;
  if (ra.pts !== rb.pts || ra.gd !== rb.gd || ra.ga !== rb.ga) return false;
  return headToHead(m, a, b) === 0;
}

/**
 * Goals for `a` less goals for `b` over their final pool games against each other (0 when they have not met). Pool
 * games only: they are what the table counts (a crossover counts in neither), and gamesOfPool is indexed before
 * gamesOfTeam, which a placement side's tieAt can be asked for while it is still being built.
 */
function headToHead(m: EventModel, a: string, b: string): number {
  let diff = 0;
  for (const g of m.gamesOfPool.get(m.teamById.get(a)!.poolId) ?? []) {
    if (g.status !== 'final' || !g.score) continue;
    const ids = g.sides.map((s) => s.teamId);
    // Both teams: a pool's games include b's against a third team, which say nothing of a v b.
    if (!ids.includes(a) || !ids.includes(b)) continue;
    diff += ids[0] === a ? g.score[0] - g.score[1] : g.score[1] - g.score[0];
  }
  return diff;
}

/**
 * Whether TourneyMachine's order ranks the pool: by points, each team's from its wins. The Winter Escape's Open pools of
 * 2025 and 2026 printed no points, in an order that ranked nobody (../../archive/team-results.ts isRanking).
 */
function isRanked(m: EventModel, pool: FestivalPool): boolean {
  const records = pool.teamIds.map((id) => m.teamById.get(id)!.record);
  return records.every((r, i) => (r.pts > 0 || r.w === 0) && (i === 0 || r.pts <= records[i - 1]!.pts));
}

/** A team's place in its pool ('2nd of 6', 'tied for 1st of 6'), once the pool has a result. */
export interface PlaceModel {
  /** Level with a neighbour on every figure the feed carries: its place is not settled (tieAt). */
  tied: boolean;
  /** The places a tie spans (`place` alone when not tied). */
  first: number;
  last: number;
  /** '2nd of 6', 'tied for 1st of 6'. */
  words: string;
  /** The pool's table is final and the team is alone at its place. */
  final: boolean;
}

export function placeOf(m: EventModel, teamId: string): PlaceModel | null {
  const team = m.teamById.get(teamId)!;
  const pool = m.poolById.get(team.poolId)!;
  if (!poolHasResults(m, team.poolId) || !isRanked(m, pool)) return null;
  const place = pool.teamIds.indexOf(teamId) + 1;
  const of = pool.teamIds.length;
  const { tied, first, last } = tieAt(m, pool, place);
  return {
    tied,
    first,
    last,
    words: tied ? `tied for ${ordinal(first)} of ${of}` : `${ordinal(place)} of ${of}`,
    final: poolComplete(m, team.poolId) && !tied,
  };
}
