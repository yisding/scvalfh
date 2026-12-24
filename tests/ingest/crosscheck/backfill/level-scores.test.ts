/**
 * A level si.com score (src/ingest/crosscheck/backfill/level-scores.ts): a tie, or a shootout win in a league that has one, and never 0-0.
 */

import { describe, expect, it } from 'vitest';

import { scoreSentence } from '../../../../src/site/words/score-sentence';
import { loadSnapshot, parseSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import { game } from '../../../support/game-builder';
import { readGoldenSnapshot } from '../../../support/helpers';
import { applyBackfill } from '../../../support/checked-decisions';
import { GRE_AT_CAT, TODAY, fixture, input, nonFinalsNeverScored, sb } from './rows';

describe('backfill: a level si.com score in a 1 v 1 league (EAL)', () => {
  const LEVEL_NOTE =
    'si.com has a level score, but a varsity EAL game is decided on 1 v 1s and si.com does not say who won them, so it is not used.';
  const pending = game({ home: 'corning', away: 'pleasant-valley', date: '2026-09-29', status: 'score-pending' });

  it('rule 3 does not fill a score-pending EAL game from a level si.com score, and says why', () => {
    const row = sb('2026-09-29', ['corning', 1], ['pleasant-valley', 1]);
    const res = applyBackfill(input({ games: [pending], sblive: [row] }));
    expect(res.games[0]).toBe(pending);
    expect(res.rows).toEqual([]);
    expect(res.skipped).toEqual([
      expect.objectContaining({ contestId: pending.contestId, sblive: { home: 1, away: 1 }, sbliveUrl: row.url, note: LEVEL_NOTE }),
    ]);
  });

  it('rule 3 fills it from a decisive si.com score, as for any league', () => {
    const res = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['corning', 0], ['pleasant-valley', 3])] }));
    const g = res.games[0];
    expect(g.status).toBe('final');
    expect(g.home).toMatchObject({ slug: 'corning', score: 0, result: 'L' });
    expect(g.away).toMatchObject({ slug: 'pleasant-valley', score: 3, result: 'W' });
    expect(g.provenance.backfill?.rule).toBe('score-pending');
    expect(res.skipped).toEqual([]);
  });

  it('a level si.com score still fills a league that ends level games as ties (PCAL)', () => {
    const pcal = game({ home: 'carmel', away: 'salinas', date: '2026-09-29', status: 'score-pending' });
    const g = applyBackfill(input({ games: [pcal], sblive: [sb('2026-09-29', ['carmel', 1], ['salinas', 1])] })).games[0];
    expect(g.status).toBe('final');
    expect([g.home.result, g.away.result]).toEqual(['T', 'T']);
  });

  it('rules 4a and 4b never override an EAL final with a level si.com score; a decisive one still does', () => {
    const base = game({ home: 'chico', away: 'davis', date: '2026-09-28', hs: 2, as: 1 });
    const bad = { ...base, provenance: { ...base.provenance, resultConflict: 'the side with more goals is marked L' } };
    expect(applyBackfill(input({ games: [bad], sblive: [sb('2026-09-28', ['chico', 1], ['davis', 1])] })).games[0]).toBe(bad);
    const decisive = applyBackfill(input({ games: [bad], sblive: [sb('2026-09-28', ['chico', 0], ['davis', 1])] })).games[0];
    expect(decisive.provenance.backfill?.rule).toBe('contradictory-result');

    // 4b needs an official stamp, which no EAL game carries; a stamped one still meets the guard.
    const late = game({
      home: 'lassen', away: 'bella-vista', date: '2026-09-30', hs: 3, as: 0,
      official: { source: 'scval-pdf', pass: 'rescheduled', scheduledDate: '2026-09-21' },
    });
    expect(applyBackfill(input({ games: [late], sblive: [sb('2026-09-21', ['lassen', 2], ['bella-vista', 2])] })).games[0]).toBe(late);
    const moved = applyBackfill(input({ games: [late], sblive: [sb('2026-09-21', ['lassen', 2], ['bella-vista', 1])] })).games[0];
    expect(moved.provenance.backfill?.rule).toBe('off-schedule-date');
  });

  it('a decisive si.com score over a 1 v 1 win (SO) drops the SO decider, and the snapshot stays valid', () => {
    // One team feed has Chico 1 W, Davis 1 L (a 1 v 1 win); the other Chico 2, Davis 1. Normalize keeps
    // the level copy as 'SO' and the feed-disagreement note, which is rule 4a evidence.
    const so = game({ home: 'chico', away: 'davis', date: '2026-09-28', hs: 1, as: 1, results: { home: 'W', away: 'L' } });
    expect(so.decider).toBe('SO');
    const split = {
      ...so,
      provenance: {
        ...so.provenance,
        resultConflict: "MaxPreps' two team feeds disagree on the score (Chico 1, Davis 1 in one; Chico 2, Davis 1 in the other).",
      },
    };
    const g = applyBackfill(input({ games: [split], sblive: [sb('2026-09-28', ['chico', 2], ['davis', 1])] })).games[0];
    expect(g.provenance.backfill?.rule).toBe('contradictory-result');
    expect(g).toMatchObject({ decider: 'REG', shootout: null });
    expect(g.home).toMatchObject({ score: 2, result: 'W' });
    expect(g.away).toMatchObject({ score: 1, result: 'L' });
    expect(scoreSentence(g)).not.toMatch(/1 v 1/);
    const s = loadSnapshot(readGoldenSnapshot());
    expect(() => parseSnapshot({ ...s, games: [...s.games, g], counts: { ...s.counts, games: s.games.length + 1 } })).not.toThrow();

    // Rule 4b (stamped, as above): the decider follows MaxPreps' overtime count.
    const lateSo = game({
      home: 'lassen', away: 'bella-vista', date: '2026-09-30', hs: 2, as: 2, ot: 1, results: { home: 'L', away: 'W' },
      official: { source: 'scval-pdf', pass: 'rescheduled', scheduledDate: '2026-09-21' },
    });
    expect(lateSo.decider).toBe('SO');
    const moved = applyBackfill(input({ games: [lateSo], sblive: [sb('2026-09-21', ['lassen', 2], ['bella-vista', 3])] })).games[0];
    expect(moved.provenance.backfill?.rule).toBe('off-schedule-date');
    expect(moved).toMatchObject({ decider: 'OT', shootout: null });
  });
});

describe('backfill rule 5 and the never-0-0 rule', () => {
  it('leaves a plain disagreement alone (MaxPreps stays)', () => {
    const g = game({ home: 'greenfield', away: 'stevenson', date: '2026-09-21', hs: 0, as: 8 });
    const res = applyBackfill(input({ games: [g], sblive: [sb('2026-09-21', ['greenfield', 0], ['stevenson', 7])] }));
    expect(res.games[0]).toBe(g);
    expect(res.rows).toEqual([]);
    expect(res.skipped).toEqual([]);
  });

  it('never gives a non-final game a score, whatever si.com says', () => {
    const games = [
      game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' }),
      game({ home: 'salinas', away: 'monterey', date: '2026-09-30', status: 'scheduled' }),
      game({ home: 'hollister', away: 'greenfield', date: '2026-10-08', status: 'scheduled' }),
      game({ home: 'carmel', away: 'monterey', date: TODAY, status: 'score-pending' }),
      game({ home: 'tamalpais', away: 'redwood', date: '2026-09-25', status: 'postponed' }),
    ];
    const res = applyBackfill(
      input({
        games,
        unmatched: [GRE_AT_CAT, fixture('pcal', '2026-10-06', 'santa-catalina', 'greenfield')],
        sblive: [
          sb('2026-09-29', ['carmel', 0], ['stevenson', 9]),
          sb('2026-09-30', ['salinas', 1], ['monterey', 0], { isFinal: false }),
          sb('2026-10-08', ['hollister', null], ['greenfield', null]),
          sb(TODAY, ['carmel', 1], ['monterey', 0]),
          sb('2026-09-25', ['tamalpais', 1], ['redwood', 0], { isFinal: false }),
          sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1]),
        ],
      }),
    );
    nonFinalsNeverScored(res.games);
    expect(res.games.filter((g) => g.status === 'final').map((g) => g.provenance.backfill?.rule).sort()).toEqual(['absent-fixture', 'score-pending']);
  });
});
