/**
 * Rule 10 (src/ingest/crosscheck/backfill/rule10-carry.ts): a backfilled game gives way to MaxPreps' own, or is carried when si.com was not read.
 */

import { describe, expect, it } from 'vitest';

import { game } from '../../../support/game-builder';
import { applyBackfill } from '../../../support/checked-decisions';
import { GRE_AT_CAT, input, nonFinalsNeverScored, previousWith, sb } from './rows';

describe('backfill rule 10: supersede and carry-forward', () => {
  const filled = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { sbliveGameId: '6541425' })] })).games[0];

  // The sblive: id's map to the contest that superseded it is the snapshot's (tests/ingest/pipeline/assemble.test.ts).
  it('a MaxPreps contest that now matches the filled fixture wins', () => {
    const contest = game({ home: 'santa-catalina', away: 'greenfield', date: '2026-09-04', hs: 1, as: 0, official: { fixtureId: GRE_AT_CAT.id } });
    const res = applyBackfill(
      input({ games: [contest], unmatched: [], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { sbliveGameId: '6541425' })], previous: previousWith([filled]) }),
    );
    expect(res.games).toEqual([contest]);
    expect(res.rows).toEqual([]);
  });

  it('when every si.com request failed, re-applies earlier fills that are still eligible', () => {
    const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' });
    const pendingFilled = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9])] })).games[0];
    const base = game({ home: 'salinas', away: 'monterey', date: '2026-09-09', hs: 1, as: 2 });
    const bad = { ...base, provenance: { ...base.provenance, resultConflict: 'flags contradict' } };
    const badFixed = applyBackfill(input({ games: [bad], sblive: [sb('2026-09-09', ['monterey', 1], ['salinas', 2])] })).games[0];
    const previous = previousWith([filled, pendingFilled, badFixed]);

    const res = applyBackfill(input({ games: [pending, bad], unmatched: [GRE_AT_CAT], previous, sbliveFailed: true }));
    expect(res.unmatched).toEqual([]);
    expect(res.games.map((g) => [g.contestId, g.status, g.home.score, g.away.score, g.provenance.backfill?.rule])).toEqual([
      [pending.contestId, 'final', 9, 0, 'score-pending'],
      [bad.contestId, 'final', 2, 1, 'contradictory-result'],
      ['sblive:6541425', 'final', 1, 0, 'absent-fixture'],
    ]);
    expect(res.rows.map((r) => r.rule).sort()).toEqual(['absent-fixture', 'contradictory-result', 'score-pending']);
    nonFinalsNeverScored(res.games);
  });

  it('…but not once MaxPreps has caught up', () => {
    const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' });
    const pendingFilled = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9])] })).games[0];
    const nowScored = { ...pending, status: 'final' as const, home: { ...pending.home, score: 9, result: 'W' as const }, away: { ...pending.away, score: 0, result: 'L' as const } };
    const contest = game({ home: 'greenfield', away: 'santa-catalina', date: '2026-09-11', status: 'scheduled', official: null });
    const res = applyBackfill(
      input({ games: [nowScored, contest], unmatched: [GRE_AT_CAT], previous: previousWith([filled, pendingFilled]), sbliveFailed: true }),
    );
    expect(res.games).toEqual([nowScored, contest]);
    expect(res.unmatched).toEqual([GRE_AT_CAT]);
    expect(res.rows).toEqual([]);
  });

  it('a run that read si.com but not the page an earlier fill came from carries that fill; a consulted item is decided afresh', () => {
    const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' });
    const pendingFilled = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9])] })).games[0];
    const previous = previousWith([filled, pendingFilled]);
    const notRead = applyBackfill(input({ games: [pending], unmatched: [GRE_AT_CAT], previous, consulted: () => false }));
    expect(notRead.games.map((g) => [g.contestId, g.status, g.provenance.backfill?.rule])).toEqual([
      [pending.contestId, 'final', 'score-pending'],
      ['sblive:6541425', 'final', 'absent-fixture'],
    ]);
    expect(notRead.carried.sort()).toEqual([pending.contestId, 'sblive:6541425'].sort());
    expect(notRead.unmatched).toEqual([]);
    // Only the Greenfield/Santa Catalina item was read (and si.com no longer has it): only the other is carried.
    const partly = applyBackfill(
      input({ games: [pending], unmatched: [GRE_AT_CAT], previous, consulted: (pairKey) => pairKey.includes('greenfield') }),
    );
    expect(partly.carried).toEqual([pending.contestId]);
    expect(partly.unmatched).toEqual([GRE_AT_CAT]);
    // Read and filled afresh: never carried on top.
    const fresh = applyBackfill(
      input({ games: [pending], previous, sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9])], consulted: () => true }),
    );
    expect(fresh.carried).toEqual([]);
    expect(fresh.games).toHaveLength(1);
  });

  it('applies nothing new from si.com when it failed, and nothing at all without a previous snapshot', () => {
    const res = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1])], sbliveFailed: true }));
    expect(res.games).toEqual([]);
    expect(res.unmatched).toEqual([GRE_AT_CAT]);
  });
});
