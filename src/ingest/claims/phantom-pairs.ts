/**
 * One league game MaxPreps lists as two contests on one day: which of the two is kept. Held by
 * tests/ingest/claims/phantom-pairs.test.ts.
 */

import { getTeamById } from '../../catalog/teams/teams';
import type { Game } from '../../model/game';
import type { ContestId } from '../../model/ids';
import type { DroppedContest } from '../../model/run-report';
import { droppedRow } from './exclusions';

/** final-with-score > score-pending > scheduled (then live/postponed/canceled last). */
function phantomStatusRank(g: Game): number {
  if (g.status === 'final' && g.home.score !== null && g.away.score !== null) return 3;
  if (g.status === 'score-pending') return 2;
  if (g.status === 'scheduled') return 1;
  return 0;
}

/** Negative when `a` is the better row to keep (the order is dedupePhantomPairs'). */
function comparePhantom(a: Game, b: Game): number {
  const status = phantomStatusRank(b) - phantomStatusRank(a);
  if (status !== 0) return status;
  const leagueTyped = (g: Game) => (g.contestTypes.home === 0 || g.contestTypes.away === 0 ? 1 : 0);
  const typed = leagueTyped(b) - leagueTyped(a);
  if (typed !== 0) return typed;
  const am = a.provenance.maxprepsModifiedOn ?? '';
  const bm = b.provenance.maxprepsModifiedOn ?? '';
  if (am !== bm) return am > bm ? -1 : 1;
  return a.contestId < b.contestId ? -1 : a.contestId > b.contestId ? 1 : 0;
}

/**
 * Of the contests one pair of teams has on one day, keep one (DATA-SOURCES §5.4, "Phantom duplicates"). ONLY contests
 * whose two sides are registry members of the SAME division are grouped, by (dateKey, unordered teamId pair); each
 * group keeps one contest (final with a score > score-pending > scheduled, then a contestType 0 row, then the later
 * `maxprepsModifiedOn`, then the smaller contestId) and records the others as 'phantom-duplicate'. Any other pair (a
 * non-league double-header, a cross-division or non-member game) is never touched. Order is kept.
 *
 * `preferred` (optional) ranks above everything else: a group keeps a preferred contest over any other
 * (the pipeline prefers this run's rows over games carried from the previous snapshot).
 */
export function dedupePhantomPairs(
  games: readonly Game[],
  opts: { preferred?: (game: Game) => boolean } = {},
): {
  games: Game[];
  dropped: DroppedContest[];
} {
  const preferred = opts.preferred ?? (() => false);
  const order = (a: Game, b: Game): number =>
    (preferred(a) === preferred(b) ? 0 : preferred(a) ? -1 : 1) || comparePhantom(a, b);
  const groups = new Map<string, Game[]>();
  for (const game of games) {
    const home = game.home.teamId ? getTeamById(game.home.teamId) : undefined;
    const away = game.away.teamId ? getTeamById(game.away.teamId) : undefined;
    if (!home || !away || home.id === away.id || home.division !== away.division) continue;
    const pair = [home.id, away.id].sort().join('|');
    const key = `${game.dateKey}|${pair}`;
    const list = groups.get(key);
    if (list) list.push(game);
    else groups.set(key, [game]);
  }

  const losers = new Map<ContestId, Game>();
  const dropped: DroppedContest[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const [keep, ...rest] = [...group].sort(order);
    for (const g of rest) {
      losers.set(g.contestId, g);
      dropped.push(
        droppedRow(
          g,
          'phantom-duplicate',
          `MaxPreps lists ${g.home.name} and ${g.away.name} twice on ${g.dateKey}; kept contest ${keep.contestId}.`,
        ),
      );
    }
  }
  return { games: games.filter((g) => !losers.has(g.contestId)), dropped };
}
