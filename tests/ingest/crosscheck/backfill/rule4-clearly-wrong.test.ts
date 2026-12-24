/**
 * Rule 4 (src/ingest/crosscheck/backfill/rule4-clearly-wrong.ts): a clearly wrong MaxPreps final.
 */

import { describe, expect, it } from 'vitest';

import { type SbliveGame } from '../../../../src/ingest/sources/sblive/games';
import type { Game } from '../../../../src/model/game';
import { game } from '../../../support/game-builder';
import { applyBackfill } from '../../../support/checked-decisions';
import { input, sb } from './rows';

describe('backfill rule 4: a clearly wrong MaxPreps final', () => {
  it('4a: result flags contradict the score → si.com’s score, MaxPreps’ value kept as the conflict', () => {
    const base = game({ home: 'salinas', away: 'monterey', date: '2026-09-09', hs: 1, as: 2 });
    const bad = { ...base, provenance: { ...base.provenance, resultConflict: 'the side with more goals is marked L' } };
    const res = applyBackfill(input({ games: [bad], sblive: [sb('2026-09-09', ['monterey', 1], ['salinas', 2], { sbliveGameId: '64' })] }));
    const g = res.games[0];
    expect(g.home).toMatchObject({ score: 2, result: 'W' });
    expect(g.away).toMatchObject({ score: 1, result: 'L' });
    expect(g.provenance.scores).toBe('sblive');
    expect(g.provenance.backfill).toMatchObject({ rule: 'contradictory-result', sbliveGameId: '64', maxpreps: { home: 1, away: 2 } });
    expect(g.provenance.scoreConflict?.sblive).toEqual({ home: 1, away: 2 });
    expect(g.provenance.scoreConflict?.note).toMatch(/MaxPreps reported 2-1 \(Monterey–Salinas\)\.$/);
    expect(res.rows[0]).toMatchObject({ rule: 'contradictory-result', sblive: { home: 2, away: 1 }, maxpreps: { home: 1, away: 2 } });

    // A tournament game level at 1-1 with the winner marked, where si.com has 4-3 (Mission Vista–Westview, Oct 17):
    // the flags are the result and si.com's score is the level score with the shootout added, so MaxPreps' goals
    // in play stand and si.com's score is left for the cross-check (src/domain/results/result.ts reads the tally from it).
    const level = game({
      home: 'westview', away: 'mission-vista', date: '2026-10-17', hs: 1, as: 1, league: false,
      contestTypes: { home: 2, away: 2 }, results: { home: 'L', away: 'W' },
    });
    const flagged = { ...level, decider: 'REG' as const, provenance: { ...level.provenance, resultConflict: 'MaxPreps marks Westview L and Mission Vista W on a 1-1 score.' } };
    const kept = applyBackfill(input({ games: [flagged], sblive: [sb('2026-10-17', ['mission-vista', 4], ['westview', 3])] }));
    expect(kept.games[0]).toBe(flagged);
    expect(kept.rows).toEqual([]);
    // The same flags outside a tournament: no rule says the game needed a winner, so si.com's score is published.
    const plain = { ...flagged, contestTypes: { home: 1, away: 1 } };
    const filled = applyBackfill(input({ games: [plain], sblive: [sb('2026-10-17', ['mission-vista', 4], ['westview', 3])] }));
    expect(filled.games[0].provenance.backfill?.rule).toBe('contradictory-result');

    // The same si.com score as MaxPreps: nothing to override.
    const agree = applyBackfill(input({ games: [bad], sblive: [sb('2026-09-09', ['monterey', 2], ['salinas', 1])] }));
    expect(agree.games[0]).toBe(bad);
    // Without the contradiction it is a plain disagreement (rule 5): MaxPreps stays.
    expect(applyBackfill(input({ games: [base], sblive: [sb('2026-09-09', ['monterey', 1], ['salinas', 2])] })).games[0]).toBe(base);
  });

  it('4b: matched only in pass 3, > 7 days from the official date, si.com Final on the official date', () => {
    const late = game({
      home: 'hollister',
      away: 'monterey',
      date: '2026-09-30',
      hs: 3,
      as: 3,
      official: { pass: 'rescheduled', scheduledDate: '2026-09-21' },
    });
    const res = applyBackfill(input({ games: [late], sblive: [sb('2026-09-21', ['hollister', 7], ['monterey', 0], { sbliveGameId: '65' })] }));
    const g = res.games[0];
    expect(g.dateKey).toBe('2026-09-30');
    expect(g.home.score).toBe(7);
    expect(g.provenance.backfill?.rule).toBe('off-schedule-date');
    expect(g.provenance.backfill?.note).toContain('Sep 30');
    expect(g.provenance.backfill?.note).toContain('Sep 21');

    // 7 days is not "more than 7".
    const seven = { ...late, official: { ...late.official!, scheduledDate: '2026-09-23' } };
    expect(applyBackfill(input({ games: [seven], sblive: [sb('2026-09-23', ['hollister', 7], ['monterey', 0])] })).games[0]).toBe(seven);
    // si.com on MaxPreps’ date rather than the official date: no.
    expect(applyBackfill(input({ games: [late], sblive: [sb('2026-09-30', ['hollister', 7], ['monterey', 0])] })).games[0]).toBe(late);
    // A same-date or swapped match never qualifies.
    const sameDate = { ...late, official: { ...late.official!, pass: 'same-date' as const } };
    expect(applyBackfill(input({ games: [sameDate], sblive: [sb('2026-09-21', ['hollister', 7], ['monterey', 0])] })).games[0]).toBe(sameDate);
  });

  it('4c: a 0-0 tie in PCAL or MCAL with si.com decided the same day → si.com’s score', () => {
    for (const [home, away] of [
      ['carmel', 'salinas'],
      ['redwood', 'tamalpais'],
    ] as const) {
      const tie = game({ home, away, date: '2026-09-23', hs: 0, as: 0 });
      const res = applyBackfill(input({ games: [tie], sblive: [sb('2026-09-23', [home, 2], [away, 0])] }));
      expect(res.games[0].provenance.backfill?.rule, home).toBe('phantom-tie');
      expect(res.games[0].home.score).toBe(2);
      expect(res.games[0].provenance.scoreConflict?.sblive).toEqual({ home: 0, away: 0 });
    }
  });

  it('4c never applies in SCVAL or BVAL (sudden victory), on another day, or when si.com also has a tie', () => {
    const cases: Array<[Game, SbliveGame]> = [
      [game({ home: 'los-altos', away: 'cupertino', date: '2026-09-23', hs: 0, as: 0 }), sb('2026-09-23', ['los-altos', 1], ['cupertino', 0])],
      [game({ home: 'leigh', away: 'gilroy', date: '2026-09-23', hs: 0, as: 0 }), sb('2026-09-23', ['leigh', 1], ['gilroy', 0])],
      [game({ home: 'carmel', away: 'salinas', date: '2026-09-23', hs: 0, as: 0 }), sb('2026-09-24', ['carmel', 1], ['salinas', 0])],
      [game({ home: 'carmel', away: 'salinas', date: '2026-09-23', hs: 0, as: 0 }), sb('2026-09-23', ['carmel', 1], ['salinas', 1])],
      // A 1-1 tie is not a phantom 0-0.
      [game({ home: 'carmel', away: 'salinas', date: '2026-09-23', hs: 1, as: 1 }), sb('2026-09-23', ['carmel', 2], ['salinas', 1])],
    ];
    for (const [g, row] of cases) {
      const res = applyBackfill(input({ games: [g], sblive: [row] }));
      expect(res.games[0], `${g.home.slug} ${g.away.slug}`).toBe(g);
      expect(res.rows).toEqual([]);
    }
  });
});
