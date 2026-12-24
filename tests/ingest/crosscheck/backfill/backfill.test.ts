/**
 * si.com's backfill (src/ingest/crosscheck/backfill.ts) in the Southern California leagues: the rules there are the
 * ones every league has, and only the leagues whose si.com teams are known take part.
 *
 * Each numbered rule's tests are beside this file, over rows built by hand (./rows.ts). Every rule needs both si.com
 * sides resolved by si.com id, a si.com final, whole scores and a row that is no junk; the fills on the real captures
 * are asserted in tests/ingest/pipeline/end-to-end.test.ts.
 */

import { describe, expect, it } from 'vitest';

import { game } from '../../../support/game-builder';
import { applyBackfill } from '../../../support/checked-decisions';
import { input, sb } from './rows';

describe('backfill: the Southern California leagues (docs/LEAGUE-RULES.md)', () => {
  const SDS_LEVEL_NOTE =
    'si.com has a level score, but a varsity San Diego Section game outside a tournament is decided by a shootout and si.com does not say who won it, so it is not used.';

  it('rule 3 never fills a San Diego game from a level si.com score, across conferences too (the section’s shootout)', () => {
    for (const [home, away] of [['la-jolla', 'scripps-ranch'], ['clairemont', 'eastlake']] as const) {
      const pending = game({ home, away, date: '2026-09-29', status: 'score-pending' });
      const row = sb('2026-09-29', [home, 0], [away, 0]);
      const res = applyBackfill(input({ games: [pending], sblive: [row] }));
      expect(res.games[0], `${home} ${away}`).toBe(pending);
      expect(res.rows).toEqual([]);
      expect(res.skipped).toEqual([expect.objectContaining({ contestId: pending.contestId, note: SDS_LEVEL_NOTE })]);
    }
  });

  it('rule 3 fills a level si.com score for a San Diego TOURNAMENT row (the SDFHOA rule does not reach tournaments), as normalize records such a final a tie', () => {
    const pending = game({ home: 'la-jolla', away: 'scripps-ranch', date: '2026-09-12', status: 'score-pending', contestTypes: { home: 2, away: 2 } });
    const res = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-12', ['la-jolla', 0], ['scripps-ranch', 0])] }));
    expect(res.games[0].provenance.backfill?.rule).toBe('score-pending');
    expect(res.games[0].status).toBe('final');
    expect([res.games[0].home.result, res.games[0].away.result]).toEqual(['T', 'T']);
    expect(res.skipped).toEqual([]);

    // One side marked a tournament row is enough; a final marked wrong (rule 4a) is overridden too.
    const oneSide = game({ home: 'la-jolla', away: 'scripps-ranch', date: '2026-09-12', hs: 2, as: 1, contestTypes: { home: 2, away: 0 } });
    const bad = { ...oneSide, provenance: { ...oneSide.provenance, resultConflict: 'the side with more goals is marked L' } };
    const fixed = applyBackfill(input({ games: [bad], sblive: [sb('2026-09-12', ['la-jolla', 1], ['scripps-ranch', 1])] })).games[0];
    expect(fixed.provenance.backfill?.rule).toBe('contradictory-result');
    expect([fixed.home.score, fixed.away.score]).toEqual([1, 1]);

    // The EAL's rule covers tournaments (coversTournaments true), so its tournament row is still refused.
    const eal = game({ home: 'chico', away: 'davis', date: '2026-09-12', status: 'score-pending', contestTypes: { home: 2, away: 2 } });
    const ealRes = applyBackfill(input({ games: [eal], sblive: [sb('2026-09-12', ['chico', 1], ['davis', 1])] }));
    expect(ealRes.games[0]).toBe(eal);
    expect(ealRes.skipped).toHaveLength(1);
    expect(ealRes.skipped[0].note).toMatch(/varsity EAL game is decided on 1 v 1s/);
  });

  it('rule 3 fills a level si.com score between two Sunset teams (no shootout rule: a level game stands)', () => {
    const pending = game({ home: 'edison', away: 'marina', date: '2026-09-29', status: 'score-pending' });
    const res = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['edison', 1], ['marina', 1])] }));
    expect(res.games[0].provenance.backfill?.rule).toBe('score-pending');
    expect([res.games[0].home.score, res.games[0].away.score]).toEqual([1, 1]);
  });

  it('4c applies to the Sunset (leagueOvertime none), and its note claims no rule the Sunset does not publish', () => {
    const tie = game({ home: 'edison', away: 'marina', date: '2026-09-23', hs: 0, as: 0 });
    const res = applyBackfill(input({ games: [tie], sblive: [sb('2026-09-23', ['edison', 2], ['marina', 1])] }));
    const g = res.games[0];
    expect(g.provenance.backfill?.rule).toBe('phantom-tie');
    expect(g.provenance.backfill?.note).toBe(
      'MaxPreps shows a 0-0 tie, but si.com has a final score with a winner the same day and no published Sunset rule says a game ends level, so si.com’s score is published.',
    );
    expect(g.provenance.backfill?.note).not.toMatch(/no overtime/);
  });

  it('4c never applies to a San Diego game (a level game goes to a shootout)', () => {
    const tie = game({ home: 'la-jolla', away: 'scripps-ranch', date: '2026-09-23', hs: 0, as: 0 });
    const res = applyBackfill(input({ games: [tie], sblive: [sb('2026-09-23', ['la-jolla', 1], ['scripps-ranch', 0])] }));
    expect(res.games[0]).toBe(tie);
    expect(res.rows).toEqual([]);
  });
});
