/**
 * Rule 10: an earlier si.com fill whose item this run did not read (its page failed, was past the cap, or si.com was
 * not read at all) is applied again while the game is still in the state it answered. The earlier fills are what the
 * last publication showed: the claims hold them, and a previous snapshot shows the same (earlierFillsOf).
 */

import type { FixtureMoves } from '../../../domain/corrections/ledger';
import { isSbliveContestId } from '../../../domain/games/game-id';
import type { BackfillProvenance, Game, OfficialFixture } from '../../../model/game';
import type { ContestId } from '../../../model/ids';
import type { Snapshot } from '../../../model/snapshot';
import { hasPairContestNear, MAXPREPS_PAIR_WINDOW_DAYS, offScheduleDate } from './eligible';
import { playedFixture } from './fixture-moves';
import { fixturePair, gamePair } from './pairs';
import type { BackfillCreate, BackfillDecision, BackfillPublished, EarlierFills } from './types';

/** What a published game with a si.com fill shows of it: the value rule 10 carries. */
export function backfillPublishedOf(g: Game & { provenance: { backfill: BackfillProvenance } }): BackfillPublished {
  return {
    home: { score: g.home.score, result: g.home.result },
    away: { score: g.away.score, result: g.away.result },
    decider: g.decider,
    otPeriods: g.otPeriods,
    isOt: g.isOt,
    isForfeit: g.isForfeit,
    forfeitBy: g.forfeitBy,
    sbliveUrl: g.urls.sblive,
    backfill: g.provenance.backfill,
    scoreConflict: g.provenance.scoreConflict,
  };
}

/** Whether `g` is a rule-2 game rule 10 can carry: an `sblive:` id, the absent-fixture rule and an official stamp. */
export function isCarriableRule2Game(g: Game): boolean {
  return isSbliveContestId(g.contestId) && g.provenance.backfill?.rule === 'absent-fixture' && g.official !== undefined;
}

/** The fills a previous snapshot shows (rule 10's input when no claims are at hand); null with no previous snapshot. */
export function earlierFillsOf(previous: Pick<Snapshot, 'games'> | null): EarlierFills | null {
  if (!previous) return null;
  const contests = new Map<ContestId, BackfillPublished>();
  for (const g of previous.games) {
    if (g.provenance.backfill) contests.set(g.contestId, backfillPublishedOf(g as Game & { provenance: { backfill: BackfillProvenance } }));
  }
  return { contests, games: previous.games.filter(isCarriableRule2Game) };
}

export interface CarryDecisions {
  /** Rules 3 and 4 carried: a `carried` decision per MaxPreps contest. */
  decisions: Map<ContestId, BackfillDecision>;
  /** Rule 2 carried: the published games, in the publication's order. */
  created: BackfillCreate[];
  unmatched: OfficialFixture[];
  touched: string[];
}

/**
 * Rule 10 carry-forward: the earlier si.com fills that are still eligible and that `carry` accepts (by the
 * item's pair, date and contest id) are re-applied: rules 3/4 onto the same MaxPreps contest, rule 2 as the
 * same `sblive:<id>` game.
 */
export function decideCarry(
  games: readonly Game[],
  unmatched: readonly OfficialFixture[],
  earlier: EarlierFills | null,
  today: string,
  carry: (pairKey: string, date: string, contestId: string) => boolean,
  moves: FixtureMoves | undefined,
): CarryDecisions {
  const decisions = new Map<ContestId, BackfillDecision>();
  if (!earlier) return { decisions, created: [], unmatched: [...unmatched], touched: [] };
  const touched: string[] = [];

  // Rules 3 and 4: the same contest, still in the state the earlier override answered.
  for (const g of games) {
    const prev = earlier.contests.get(g.contestId);
    const b = prev?.backfill;
    if (!prev || !b || isSbliveContestId(g.contestId) || prev.home.score === null || prev.away.score === null) continue;
    if (g.provenance.backfill) continue;
    const pairKey = gamePair(g);
    const itemDate = b.rule === 'off-schedule-date' ? (offScheduleDate(g) ?? g.dateKey) : g.dateKey;
    if (!pairKey || !carry(pairKey, itemDate, g.contestId)) continue;
    const stillEligible =
      b.rule === 'score-pending'
        ? g.status === 'score-pending' && g.dateKey < today
        : g.status === 'final' && b.maxpreps !== null && g.home.score === b.maxpreps.home && g.away.score === b.maxpreps.away;
    if (!stillEligible) continue;
    touched.push(g.contestId);
    decisions.set(g.contestId, { kind: 'carried', published: prev });
  }

  // Rule 2: the fixture is still unmatched, past-dated and absent from MaxPreps.
  const byFixtureId = new Map(unmatched.map((f) => [f.id, f]));
  const have = new Set(games.map((g) => g.contestId));
  const created: BackfillCreate[] = [];
  const filled = new Set<string>();
  for (const prev of earlier.games) {
    if (!isCarriableRule2Game(prev) || !prev.official) continue;
    if (have.has(prev.contestId)) continue;
    const f = byFixtureId.get(prev.official.fixtureId);
    const pairKey = f ? fixturePair(f) : null;
    const date = f ? playedFixture(f, moves).dateKey : null;
    if (!f || !pairKey || !date || date >= today || filled.has(f.id)) continue;
    if (!carry(pairKey, date, prev.contestId)) continue;
    if (hasPairContestNear(games, pairKey, date, MAXPREPS_PAIR_WINDOW_DAYS, f.id).length) continue;
    filled.add(f.id);
    touched.push(prev.contestId);
    created.push({ kind: 'create', game: prev, fixture: f, carried: true });
  }
  return { decisions, created, unmatched: unmatched.filter((f) => !filled.has(f.id)), touched };
}
