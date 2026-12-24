/**
 * Rule 3 (src/ingest/crosscheck/backfill/rule3-score-pending.ts): MaxPreps has the contest but no score.
 */

import { describe, expect, it } from 'vitest';

import { game } from '../../../support/game-builder';
import { applyBackfill } from '../../../support/checked-decisions';
import { TODAY, input, sb } from './rows';

describe('backfill rule 3: MaxPreps has the contest but no score', () => {
  const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending', contestId: 'f06f9d76-c8a1-4358-b7a9-1c97c2d686f0' });
  const row = sb('2026-09-29', ['carmel', 0], ['stevenson', 9], { sbliveGameId: '6499423' });

  it('writes si.com’s Final onto the MaxPreps contest (contestId kept) and it becomes final', () => {
    const res = applyBackfill(input({ games: [pending], sblive: [row] }));
    const g = res.games[0];
    expect(g.contestId).toBe(pending.contestId);
    expect(g.status).toBe('final');
    expect(g.decider).toBe('REG');
    expect(g.home).toMatchObject({ slug: 'stevenson', score: 9, result: 'W' });
    expect(g.away).toMatchObject({ slug: 'carmel', score: 0, result: 'L' });
    expect(g.official).toEqual(pending.official);
    expect(g.urls.sblive).toBe(row.url);
    expect(g.provenance.scores).toBe('sblive');
    expect(g.provenance.scoreConflict).toBeUndefined();
    expect(g.provenance.backfill).toEqual({
      rule: 'score-pending',
      sbliveGameId: '6499423',
      maxpreps: null,
      note: 'MaxPreps lists this game without a score, so the score is si.com’s.',
    });
    expect(res.rows).toEqual([expect.objectContaining({ contestId: pending.contestId, rule: 'score-pending', sblive: { home: 9, away: 0 }, maxpreps: null })]);
  });

  it('accepts ±1 day and refuses ±2', () => {
    expect(applyBackfill(input({ games: [pending], sblive: [sb('2026-09-30', ['carmel', 0], ['stevenson', 9])] })).games[0].status).toBe('final');
    expect(applyBackfill(input({ games: [pending], sblive: [sb('2026-10-01', ['carmel', 0], ['stevenson', 9])] })).games[0]).toBe(pending);
  });

  it('never fills a game dated today, a name-only side, a conflict, or a pair MaxPreps already scored', () => {
    const today = { ...pending, dateKey: TODAY, dateLocal: `${TODAY}T16:00:00` };
    expect(applyBackfill(input({ games: [today], sblive: [sb(TODAY, ['carmel', 0], ['stevenson', 9])] })).games[0]).toBe(today);

    const nameOnly = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9, 'name'])] }));
    expect(nameOnly.games[0]).toBe(pending);
    expect(nameOnly.skipped.map((r) => [r.contestId, r.note])).toEqual([[pending.contestId, 'Resolved by name only.']]);

    const conflict = applyBackfill(
      input({ games: [pending], sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9]), sb('2026-09-29', ['carmel', 1], ['stevenson', 9])] }),
    );
    expect(conflict.games[0]).toBe(pending);
    expect(conflict.skipped.map((r) => r.note)).toEqual(['si.com has two different scores for this game.']);

    const scored = game({ home: 'stevenson', away: 'carmel', date: '2026-09-30', hs: 9, as: 0, official: null });
    const twin = applyBackfill(input({ games: [pending, scored], sblive: [row] }));
    expect(twin.games[0]).toBe(pending);
    expect(twin.rows).toEqual([]);
  });

  it('needs both sides to be our teams', () => {
    const outside = { ...pending, away: { ...pending.away, teamId: null, slug: null, name: "Bishop's" } };
    expect(applyBackfill(input({ games: [outside], sblive: [row] })).games[0]).toBe(outside);
  });
});
