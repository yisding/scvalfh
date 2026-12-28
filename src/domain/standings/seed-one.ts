/**
 * The by-laws that seed one team at a time (`seed-one-restart`: BVAL and MCAL): bring the best team out of a tie, then
 * start again with the rest. MCAL's last tournament place is settled here too, by a head-to-head sweep or a play-in
 * (docs/LEAGUE-RULES.md, "MCAL").
 */

import type { LeagueConfig } from '../../catalog/leagues/config/shape';
import { drawNumberOf, tiebreakChainFor } from '../../catalog/leagues/league-rules';
import { UNCOMPUTABLE_STAGES } from '../../catalog/leagues/stages';
import type { Game } from '../../model/game';
import type { TeamId } from '../../model/ids';
import type { Standing, TiebreakStage } from '../../model/standings';
import { divisionGames, perspective } from './records';
import type { DivisionCtx } from './tiebreak';
import { allEqual, byName, isStop, leaveLevel, slugOfId, stageKeys } from './tiebreak';

/**
 * How MCAL's last tournament place was settled, as `lastSpotSeed` decided it: one team swept the other 2-0, or a
 * play-in between `pair`. `group` is every team the case depends on (the pair, plus the 5th seed in the three-way 5-7
 * case, or the whole bucket when three or more are level at the last place); `fifth` is the 5th seed draw numbers
 * placed in the three-way 5-7 case.
 */
export type LastSpotOutcome =
  | { kind: 'sweep'; winner: TeamId; loser: TeamId }
  | { kind: 'play-in'; pair: [TeamId, TeamId]; group: TeamId[]; fifth: TeamId | null };

interface SeedCtx extends DivisionCtx {
  bucketStart: number;
  /** The lower points buckets, as a walk reads them. */
  below: TeamId[][];
  /** Written by `lastSpotSeed`, which only ever runs on a whole points tie, never on one a stage has narrowed. */
  lastSpot: LastSpotOutcome | null;
  /** The three-way 5-7 case: the 5th seed placed by draw number, and its group, waiting for the pair. */
  fifth: { id: TeamId; group: TeamId[] } | null;
}

/**
 * Bring the first team (or a shared first cluster) out of `group` with `chain`. `narrow` decides among several teams
 * level on the deciding stage's best key.
 */
function pickFirst(
  group: readonly TeamId[],
  chain: readonly TiebreakStage[],
  above: readonly TeamId[],
  below: readonly TeamId[][],
  ctx: DivisionCtx,
  narrow: (best: TeamId[]) => TeamId[],
): { cluster: TeamId[]; terminal: boolean } {
  for (const stage of chain) {
    if (UNCOMPUTABLE_STAGES.has(stage)) return { cluster: leaveLevel(group, stage, null, ctx), terminal: true };
    const keys = stageKeys(stage, group, above, below, ctx);
    if (isStop(keys)) {
      const terminal = chain.find((st) => UNCOMPUTABLE_STAGES.has(st)) ?? 'coin-flip';
      return { cluster: leaveLevel(group, terminal, keys, ctx), terminal: true };
    }
    if (keys === null) continue;
    const values = group.map((id) => keys.get(id) as number);
    if (allEqual(values)) continue;
    const max = Math.max(...values);
    const best = group.filter((id) => keys.get(id) === max);
    // Every team of the group was separated from the leader by this stage; deeper stages overwrite.
    for (const id of group) ctx.resolvedBy.set(id, stage);
    if (best.length === 1) return { cluster: best, terminal: false };
    return { cluster: narrow(best), terminal: false };
  }
  // Chain exhausted without a terminal (only possible if config is wrong): shared.
  return { cluster: byName(group), terminal: true };
}

/** Every non-empty selection from `ids`. */
const selections = (ids: readonly TeamId[]): TeamId[][] =>
  Array.from({ length: 2 ** ids.length - 1 }, (_, n) => ids.filter((_id, i) => (n + 1) & (1 << i)));

/**
 * What a 'record-vs-placed' walk may read of a tie that is not settled yet: its teams outside `contest`, best first, in
 * the order the table is certain to show them, teams with no certain order between them as one cluster. The tie is one
 * further down (`contest` empty), or the one being seeded, narrowed to `contest`, whose tie-mates are placed beneath it.
 *
 * Seeding takes out one team at a time and starts again among the rest, so a team the walk passes over can still fall
 * behind a tie-mate: one run of the stages before the walk does not show what is certain. Every run is followed
 * instead. Where those stages leave several teams first, any of them, or several level, may come out next.
 */
function settledAround(tie: readonly TeamId[], contest: readonly TeamId[], chain: readonly TiebreakStage[], ctx: DivisionCtx): TeamId[][] {
  const others = tie.filter((id) => !contest.includes(id));
  if (others.length <= 1) return others.map((id) => [id]);
  const before: TiebreakStage[] = [...chain.slice(0, chain.indexOf('record-vs-placed')), 'coin-flip'];
  const scratch: DivisionCtx = { ...ctx, resolvedBy: new Map(), levelWith: new Map(), stopped: new Map() };
  const firstOf = (left: readonly TeamId[]): TeamId[] => pickFirst(left, before, [], [], scratch, firstOf).cluster;

  // `${a} ${b}`: some run takes `a` out before `b`, or with it.
  const notBelow = new Set<string>();
  const seen = new Set<string>();
  const follow = (left: readonly TeamId[], first: readonly TeamId[]): void => {
    for (const out of selections(first)) {
      for (const a of out) for (const b of left) notBelow.add(`${a} ${b}`);
      const rest = left.filter((id) => !out.includes(id));
      if (rest.length === 0 || seen.has(rest.join())) continue;
      seen.add(rest.join());
      follow(rest, firstOf(rest));
    }
  };
  follow(tie, contest.length > 0 ? contest : firstOf(tie));

  const above = (a: TeamId, b: TeamId): boolean => !notBelow.has(`${b} ${a}`);
  const countBelow = (id: TeamId): number => others.filter((other) => above(id, other)).length;
  const order = [...others].sort((a, b) => countBelow(b) - countBelow(a));
  // A cluster ends where every team so far is above every team still to come.
  const ends = order.flatMap((_, i) => (order.slice(0, i + 1).every((a) => order.slice(i + 1).every((b) => above(a, b))) ? [i + 1] : []));
  return ends.map((end, k) => order.slice(ends[k - 1] ?? 0, end));
}

/** `settledAround` for a tie further down: `settledBeforeWalk` (tiebreak.ts) for the leagues that seed one team at a time. */
export const settledBeforeSeeding = (tie: readonly TeamId[], chain: readonly TiebreakStage[], ctx: DivisionCtx): TeamId[][] =>
  settledAround(tie, [], chain, ctx);

/**
 * seed-one-restart: place one team, then restart the whole chain among the rest.
 *
 * `tie` is set when `group` is the subgroup a stage left level at its best key while seeding one team out of that
 * larger tie: the chain then runs among the subgroup only ("The above criteria will be used to break the tie, seeding
 * one team"). Its walk also reads the tie-mates left behind, which will be placed beneath it, and only its first cluster
 * is returned, for the rest of the larger tie starts again without it. MCAL's last-place rules (the three-way 5-7 draw
 * and the play-in) apply to teams tied ON POINTS for those places, never to such a remainder.
 */
export function seedOne(
  group: readonly TeamId[],
  place: number,
  above: readonly TeamId[],
  ctx: SeedCtx,
  tie: readonly TeamId[] | null = null,
): TeamId[][] {
  if (group.length === 0) return [];
  if (group.length === 1) return [[group[0]]];
  const ps = ctx.league.postseason;
  if (tie === null && ps.kind === 'league-tournament' && ps.lastSpot !== null) {
    const L = ps.lastSpot.place;
    if (place <= L && L < place + group.length - 1) return lastSpotSeed(group, place, above, ctx);
  }
  const chain = tiebreakChainFor(ctx.division, ctx.bucketStart);
  const below =
    tie !== null && chain.includes('record-vs-placed') ? [...settledAround(tie, group, chain, ctx), ...ctx.below] : ctx.below;
  const head = pickFirst(group, chain, above, below, ctx, (best) => seedOne(best, place, above, ctx, tie ?? group)[0]);
  if (head.terminal || tie !== null) return [head.cluster];
  const rest = group.filter((id) => !head.cluster.includes(id));
  return [head.cluster, ...seedOne(rest, place + head.cluster.length, [...above, ...head.cluster], ctx)];
}

/** MCAL Tie-Breaking Criteria for the play-in pair: criteria 1-2, then draw numbers. */
const PLAY_IN_CHAIN: readonly TiebreakStage[] = ['h2h-win-pct', 'record-above-tie', 'draw-number'];

/** MCAL's last tournament place: a play-in decides it unless one team swept 2-0. */
function lastSpotSeed(group: readonly TeamId[], place: number, above: readonly TeamId[], ctx: SeedCtx): TeamId[][] {
  const ps = ctx.league.postseason;
  if (ps.kind !== 'league-tournament' || ps.lastSpot === null) return seedOne(group, place, above, ctx);
  const L = ps.lastSpot.place;

  if (place < L) {
    if (group.length === 3 && place === L - 1) {
      // "tie breaking numbers will be used for placing #5"
      const drawOf = (id: TeamId): number => drawNumberOf(ctx.rules, slugOfId(id));
      const first = [...group].sort((a, b) => drawOf(a) - drawOf(b))[0];
      ctx.resolvedBy.set(first, 'draw-number');
      ctx.fifth = { id: first, group: [...group] };
      const rest = group.filter((id) => id !== first);
      return [[first], ...seedOne(rest, L, [...above, first], ctx)];
    }
    const chain = tiebreakChainFor(ctx.division, ctx.bucketStart);
    const head = pickFirst(group, chain, above, ctx.below, ctx, (best) => seedOne(best, place, above, ctx, group)[0]);
    if (head.terminal) return [head.cluster];
    const rest = group.filter((id) => !head.cluster.includes(id));
    return [head.cluster, ...seedOne(rest, place + head.cluster.length, [...above, ...head.cluster], ctx)];
  }

  // place === L
  if (group.length === 2) {
    const [a, b] = group;
    const meetings = ctx.games.filter((g) => {
      const ids = [g.home.teamId, g.away.teamId];
      return ids.includes(a) && ids.includes(b);
    });
    const aWins = meetings.filter((g) => perspective(g, a)?.outcome === 'W').length;
    const bWins = meetings.filter((g) => perspective(g, b)?.outcome === 'W').length;
    if (meetings.length >= 2 && (aWins === meetings.length || bWins === meetings.length)) {
      const winner = aWins === meetings.length ? a : b;
      const loser = winner === a ? b : a;
      ctx.resolvedBy.set(winner, 'h2h-win-pct');
      ctx.resolvedBy.set(loser, 'h2h-win-pct');
      ctx.lastSpot = { kind: 'sweep', winner, loser };
      return [[winner], [loser]];
    }
    // A split, a tie or an unplayed meeting: a play-in decides it.
    ctx.resolvedBy.set(a, 'play-in');
    ctx.resolvedBy.set(b, 'play-in');
    ctx.lastSpot = { kind: 'play-in', pair: [a, b], group: ctx.fifth?.group ?? [a, b], fifth: ctx.fifth?.id ?? null };
    return [byName(group)];
  }

  // Three or more level at L: "1 & 2 above … to qualify the first play in team … The criteria will
  // start OVER to determine the second".
  const pickPlayIn = (pool: readonly TeamId[], pickAbove: readonly TeamId[]): TeamId => {
    const narrow = (best: TeamId[]): TeamId[] => pickFirst(best, PLAY_IN_CHAIN, pickAbove, ctx.below, ctx, narrow).cluster;
    return pickFirst(pool, PLAY_IN_CHAIN, pickAbove, ctx.below, ctx, narrow).cluster[0];
  };
  const p1 = pickPlayIn(group, above);
  const p2 = pickPlayIn(group.filter((id) => id !== p1), [...above, p1]);
  ctx.resolvedBy.set(p1, 'play-in');
  ctx.resolvedBy.set(p2, 'play-in');
  ctx.lastSpot = { kind: 'play-in', pair: [p1, p2], group: [...group], fifth: null };
  const rest = group.filter((id) => id !== p1 && id !== p2);
  return [byName([p1, p2]), ...seedOne(rest, L + 2, [...above, p1, p2], ctx)];
}

/**
 * How the league's last tournament place is settled over `rows`, or null when no tie on points reaches past it (or the
 * league has no league tournament). It runs `seedOne` over the points bucket holding the last place, with the
 * division's counted finals (`divisionGames`) and the same chain lookup, so a play-in pair is exactly the pair the
 * table shows sharing the place with `resolvedBy: 'play-in'`. src/domain/postseason/league-tournament.ts builds the
 * bracket's play-in on it.
 */
export function lastSpotOutcome(
  rows: readonly Standing[],
  games: readonly Game[],
  league: LeagueConfig,
): LastSpotOutcome | null {
  const ps = league.postseason;
  if (ps.kind !== 'league-tournament' || ps.lastSpot === null) return null;
  const L = ps.lastSpot.place;
  const divisionIds = new Set(league.divisions.map((d) => d.id));
  // Points order (the table's order is points first); the team(s) in place L are the L-th by points.
  const ranked = rows
    .filter((r) => r.hasReportedResults && divisionIds.has(r.division))
    .sort((a, b) => b.computed.pts - a.computed.pts || a.computed.place - b.computed.place);
  const atL = ranked[L - 1];
  if (!atL) return null;
  const pts = atL.computed.pts;
  const bucket = ranked.filter((r) => r.computed.pts === pts);
  const above = ranked.filter((r) => r.computed.pts > pts);
  const bucketStart = 1 + above.length;
  if (bucketStart + bucket.length - 1 <= L) return null;

  // The lower buckets as placed clusters (a shared place is one cluster), for a stage that reads them.
  const below: TeamId[][] = [];
  let last: number | null = null;
  for (const r of ranked.filter((x) => x.computed.pts < pts)) {
    if (r.computed.place === last) below[below.length - 1].push(r.teamId);
    else below.push([r.teamId]);
    last = r.computed.place;
  }
  const ctx: SeedCtx = {
    division: atL.division,
    league,
    rules: league.rules,
    games: divisionGames(games, atL.division),
    computed: new Map(rows.map((r) => [r.teamId, r.computed])),
    resolvedBy: new Map(),
    placedBelowOf: () => below,
    bucketStart,
    below,
    lastSpot: null,
    fifth: null,
  };
  seedOne(bucket.map((r) => r.teamId), bucketStart, above.map((r) => r.teamId), ctx);
  return ctx.lastSpot;
}
