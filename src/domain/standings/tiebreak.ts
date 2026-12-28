/**
 * Teams level on points, put in order by their league's own chain of tiebreaks (src/catalog/leagues/config/;
 * docs/LEAGUE-RULES.md, "How the engine reads a tie"). A group no stage separates stays together, and shares its place.
 */

import type { LeagueConfig, LeagueRules } from '../../catalog/leagues/config/shape';
import { drawNumberOf } from '../../catalog/leagues/league-rules';
import { UNCOMPUTABLE_STAGES } from '../../catalog/leagues/stages';
import { getTeamById } from '../../catalog/teams/teams';
import type { Game } from '../../model/game';
import type { DivisionId, TeamId, TeamSlug } from '../../model/ids';
import type { ComputedRecord, TiebreakStage } from '../../model/standings';
import { bump, emptyRecord3, perspective, winPct } from './records';

interface H2H {
  gp: number;
  w: number;
  l: number;
  t: number;
  gf: number;
  ga: number;
}

const emptyH2H = (): H2H => ({ gp: 0, w: 0, l: 0, t: 0, gf: 0, ga: 0 });

/** Head-to-head sub-table over the games played among `group` only (Article VI §3, §5, §6). */
function headToHead(group: readonly TeamId[], games: readonly Game[]): Map<TeamId, H2H> {
  const set = new Set(group);
  const out = new Map<TeamId, H2H>(group.map((id) => [id, emptyH2H()]));
  for (const game of games) {
    const h = game.home.teamId;
    const a = game.away.teamId;
    if (!h || !a || !set.has(h) || !set.has(a)) continue;
    for (const id of [h, a]) {
      const view = perspective(game, id);
      const row = out.get(id);
      if (!view || !row) continue;
      row.gp += 1;
      bump(row, view.outcome);
      if (!game.isForfeit) {
        row.gf += view.for;
        row.ga += view.against;
      }
    }
  }
  return out;
}

/** Everything a stage key may read for one division. */
export interface DivisionCtx {
  division: DivisionId;
  league: LeagueConfig;
  rules: LeagueRules;
  /** The division's counted finals. */
  games: readonly Game[];
  computed: Map<TeamId, ComputedRecord>;
  resolvedBy: Map<TeamId, TiebreakStage>;
  /** The lower points buckets, final order, as clusters (filled bucket by bucket). */
  placedBelowOf: (bucketIndex: number) => TeamId[][];
  /**
   * The teams each team was left level with (a shared place), filled as a group ends unresolved (`leaveLevel`). The
   * record-vs-placed stages read it: a level group above the tie has no order among its members, so it is walked as
   * one cluster, never member by member in the order the names happen to sort.
   */
  levelWith?: Map<TeamId, readonly TeamId[]>;
  /** Why a tie stopped before its chain's last step (HALT or SPLIT), by team: the note gives that reason. */
  stopped?: Map<TeamId, Stop>;
}

/** Points team `id` earned in its meetings with `other` (win·w + tie·t over their counted games). */
function pointsVs(ctx: DivisionCtx, id: TeamId, other: TeamId): { pts: number; gp: number } {
  let pts = 0;
  let gp = 0;
  for (const g of ctx.games) {
    const ids = [g.home.teamId, g.away.teamId];
    if (!ids.includes(id) || !ids.includes(other)) continue;
    const view = perspective(g, id);
    if (!view) continue;
    gp += 1;
    if (view.outcome === 'W') pts += ctx.rules.points.win;
    else if (view.outcome === 'T') pts += ctx.rules.points.tie;
    else pts += ctx.rules.points.loss;
  }
  return { pts, gp };
}

export const allEqual = (values: readonly number[]): boolean => values.every((v) => v === values[0]);

/**
 * Points each team of `group` earned against `target` (PCAL §23.3.1(b)/§23.3.3(c): "compare one team
 * at a time"), or `null` when the tied teams have not all met `target` the same number of times (at
 * least once): an unplayed meeting is not a 0-point meeting, so it can neither separate nor be
 * passed over.
 */
function pointsVsEach(ctx: DivisionCtx, group: readonly TeamId[], target: TeamId): number[] | null {
  const r = group.map((id) => pointsVs(ctx, id, target));
  if (r.some((x) => x.gp === 0) || !allEqual(r.map((x) => x.gp))) return null;
  return r.map((x) => x.pts);
}

/**
 * Two ways a stage can be reached and not applied. Skipping to the next stage would decide the tie on the steps the
 * by-laws put after it, so the chain stops and the teams stay level on its terminal uncomputable stage.
 * HALT: the tied teams have not all met the placed team it must compare them on (or not as often), so not YET.
 * SPLIT: they have, but they did differently against teams that are level themselves, which have no order to walk.
 */
export const HALT = 'halt' as const;
export const SPLIT = 'split' as const;
export type Stop = typeof HALT | typeof SPLIT;

export const isStop = (keys: Map<TeamId, number> | null | Stop): keys is Stop => keys === HALT || keys === SPLIT;

/**
 * Compare `group` on each placed team of `clusters` in turn, best place first: the first one the tied teams did not all
 * do equally well against gives their keys. A cluster of several teams shares a place, so it is passed over only when
 * the tied teams did equally well against every member of it. Whether they have all met every member is asked first, so
 * that the reason given for stopping does not hang on the order of the members' names.
 */
function walkPlaced(ctx: DivisionCtx, group: readonly TeamId[], clusters: readonly (readonly TeamId[])[]): Map<TeamId, number> | null | Stop {
  for (const cluster of clusters) {
    const points = cluster.map((member) => pointsVsEach(ctx, group, member));
    if (points.some((p) => p === null)) return HALT;
    if (points.every((p) => allEqual(p!))) continue;
    if (cluster.length > 1) return SPLIT;
    return new Map(group.map((id, i) => [id, points[0]![i]]));
  }
  return null;
}

/** The teams placed above a tie, best first, those left level with each other as one cluster. */
function placedAbove(ctx: DivisionCtx, above: readonly TeamId[]): TeamId[][] {
  const clusters: TeamId[][] = [];
  for (const id of above) {
    if (!clusters.some((c) => c.includes(id))) clusters.push([...(ctx.levelWith?.get(id) ?? [id])]);
  }
  return clusters;
}

/**
 * Stage keys, higher is better; `null` = the stage is skipped for this group; a `Stop` = the chain stops here,
 * unresolved. `head-to-head`, `division-wins`, `h2h-goals-against` and `h2h-goal-diff` are SCVAL's original stages
 * (golden-gated).
 */
export function stageKeys(
  stage: TiebreakStage,
  group: readonly TeamId[],
  above: readonly TeamId[],
  below: readonly TeamId[][],
  ctx: DivisionCtx,
): Map<TeamId, number> | null | Stop {
  const { rules } = ctx;
  const out = new Map<TeamId, number>();
  switch (stage) {
    case 'head-to-head':
    case 'h2h-goals-against':
    case 'h2h-goal-diff':
    case 'h2h-sets-won':
    case 'h2h-set-ratio':
    case 'h2h-win-pct': {
      const h2h = headToHead(group, ctx.games);
      const gps = group.map((id) => h2h.get(id)?.gp ?? 0);
      const allEqualGp = gps.every((g) => g === gps[0]);
      if (stage === 'h2h-win-pct' && gps.some((g) => g === 0)) return null;
      // Every stage here reads the same games, so a team that has played none of the others has no value for any of
      // them: a 0 would place it on games it has not played.
      if (rules.h2hUnmet === 'skip' && gps.some((g) => g === 0)) return null;
      for (const id of group) {
        const row = h2h.get(id) ?? emptyH2H();
        let key: number;
        if (stage === 'head-to-head') {
          // "Better head-to-head record". With an equal number of head-to-head games the by-laws'
          // own currency (points) ranks them; with an unequal number (mid-season, or an unplayed
          // fixture) points would reward the team that simply played more, so use win percentage.
          key = allEqualGp ? rules.points.win * row.w + rules.points.tie * row.t : winPct(row);
        } else if (stage === 'h2h-goals-against') {
          // "Least goals given up between head to head teams tied" — fewer is better.
          key = -row.ga;
        } else if (stage === 'h2h-goal-diff') {
          key = row.gf - row.ga;
        } else if (stage === 'h2h-sets-won') {
          // "Sets won in head-to-head league matches" (a team's stored `gf` is its sets won in volleyball).
          key = row.gf;
        } else if (stage === 'h2h-set-ratio') {
          // "Sets won/loss ratio amongst the tied teams", as the share of those sets won: the same order as the
          // ratio, defined when a team has lost none, and for two teams the same as "sets won head to head".
          key = row.gf + row.ga === 0 ? 0 : row.gf / (row.gf + row.ga);
        } else {
          key = winPct(row);
        }
        out.set(id, key);
      }
      return out;
    }
    case 'division-wins':
      for (const id of group) out.set(id, ctx.computed.get(id)?.w ?? 0);
      return out;
    case 'division-goals-against':
      for (const id of group) out.set(id, -(ctx.computed.get(id)?.ga ?? 0));
      return out;
    case 'record-above-tie': {
      if (above.length === 0) return null;
      for (const id of group) {
        const rec = { ...emptyRecord3(), gp: 0 };
        for (const g of ctx.games) {
          const ids = [g.home.teamId, g.away.teamId];
          if (!ids.includes(id)) continue;
          const other = g.home.teamId === id ? g.away.teamId : g.home.teamId;
          if (!other || !above.includes(other)) continue;
          const view = perspective(g, id);
          if (!view) continue;
          rec.gp += 1;
          bump(rec, view.outcome);
        }
        if (rec.gp === 0) return null;
        out.set(id, winPct(rec));
      }
      return out;
    }
    case 'record-vs-higher-placed':
      return walkPlaced(ctx, group, placedAbove(ctx, above));
    case 'record-vs-placed':
      // SCVAL basketball Art. VI §1.1: "record vs. highest placed opponent in league (descending order)". Walk
      // every other team from first place down: the teams above the tie in their placed order, then the teams
      // below it, a group still level there as one cluster.
      return walkPlaced(ctx, group, [...placedAbove(ctx, above), ...below]);
    case 'record-vs-lower-placed': {
      const keys = walkPlaced(ctx, group, below);
      // A split goes on to PCAL §23.3's next step, the CCS points, which the note then cites.
      return keys === SPLIT ? null : keys;
    }
    case 'draw-number': {
      if (!rules.drawNumbers) return null;
      for (const id of group) out.set(id, -drawNumberOf(rules, slugOfId(id)));
      return out;
    }
    default:
      // 'points', 'ccs-points', 'coin-flip', 'coaches-vote', 'set-points', 'second-meeting', 'no-rule', 'play-in':
      // never keyed.
      return null;
  }
}

/** The chain split into its computable stages and its terminal uncomputable stage (if any). */
function splitChain(chain: readonly TiebreakStage[]): {
  stages: TiebreakStage[];
  terminal: TiebreakStage | null;
} {
  const last = chain[chain.length - 1];
  if (last !== undefined && UNCOMPUTABLE_STAGES.has(last)) {
    return { stages: chain.slice(0, -1), terminal: last };
  }
  return { stages: [...chain], terminal: null };
}

/** By name: the order in which teams that share a place are listed. */
export const byName = (ids: readonly TeamId[]): TeamId[] => [...ids].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

/** Leave `group` level on its chain's uncomputable last stage; `stop` is why the chain ended before it, if it did. */
export function leaveLevel(group: readonly TeamId[], terminal: TiebreakStage, stop: Stop | null, ctx: DivisionCtx): TeamId[] {
  for (const id of group) {
    ctx.resolvedBy.set(id, terminal);
    ctx.levelWith?.set(id, group);
    if (stop !== null) ctx.stopped?.set(id, stop);
  }
  return byName(group);
}

/**
 * partition-restart: a stage that separates anyone splits the group, best first, and each part starts the chain again
 * among its own members. `chain` is the chain of the ORIGINAL points bucket. A group no stage separates is left level
 * on the chain's uncomputable last stage.
 */
export function resolveGroup(
  group: readonly TeamId[],
  chain: readonly TiebreakStage[],
  above: readonly TeamId[],
  below: readonly TeamId[][],
  ctx: DivisionCtx,
): TeamId[][] {
  if (group.length <= 1) return [[...group]];
  const { stages, terminal } = splitChain(chain);

  let stop: Stop | null = null;
  for (const stage of stages) {
    const keys = stageKeys(stage, group, above, below, ctx);
    if (isStop(keys)) {
      stop = keys;
      break;
    }
    if (keys === null) continue;
    const keyed = group.map((id) => ({ id, key: keys.get(id) as number }));
    const distinct = new Set(keyed.map((k) => k.key));
    if (distinct.size === 1) continue;

    // This stage brings at least one team out. Partition into buckets, best first, then start
    // the chain again for each bucket (Article VI §3: "once one is out start again").
    const buckets = [...distinct]
      .sort((a, b) => b - a)
      .map((key) => keyed.filter((k) => k.key === key).map((k) => k.id));
    const out: TeamId[][] = [];
    // Under 'record-vs-placed' a sub-bucket's walk also reads the tie-mates this stage has just placed beneath
    // it (they are neither above it nor in the lower buckets): each later sub-bucket as far as the stages
    // before the walk settle it. Other chains keep the lower places they were given.
    const walks = chain.includes('record-vs-placed');
    buckets.forEach((bucket, k) => {
      // Recorded now and overwritten by a deeper stage if this bucket splits again, so the note
      // always names the step that actually separated the team from its last tie-mates.
      for (const id of bucket) ctx.resolvedBy.set(id, stage);
      const beneath = walks ? [...buckets.slice(k + 1).flatMap((b) => settledBeforeWalk(b, chain, ctx)), ...below] : below;
      out.push(...resolveGroup(bucket, chain, [...above, ...out.flat()], beneath, ctx));
    });
    return out;
  }

  // Unresolved ⇒ an uncomputable last step (SCVAL Article VI §7's coin flip). The teams stay tied.
  return [leaveLevel(group, terminal ?? 'coin-flip', stop, ctx)];
}

/**
 * A tied group as far as the stages BEFORE 'record-vs-placed' settle it (SCVAL basketball: head-to-head), in
 * order, a part still level as one cluster. It is what a higher tie's walk may read of a lower tie before
 * that lower tie is resolved itself: those stages read nothing outside the group, so the order they give is
 * the order the table will show, and whatever they leave level is treated as level (never guessed). That holds under
 * partition-restart, where a part never leaves its place; `settledBeforeSeeding` (seed-one.ts) is the other leagues'.
 * Resolved on a scratch context, so nothing here reaches a note or a place.
 */
export function settledBeforeWalk(group: readonly TeamId[], chain: readonly TiebreakStage[], ctx: DivisionCtx): TeamId[][] {
  if (group.length <= 1) return [[...group]];
  const before = chain.slice(0, chain.indexOf('record-vs-placed'));
  if (before.length === 0) return [[...group]];
  const scratch: DivisionCtx = { ...ctx, resolvedBy: new Map(), levelWith: new Map(), stopped: new Map() };
  return resolveGroup(group, [...before, 'coin-flip'], [], [], scratch);
}

export function nameOf(id: TeamId): string {
  return getTeamById(id)?.name ?? id;
}

export function slugOfId(id: TeamId): TeamSlug {
  return getTeamById(id)?.slug ?? id;
}
