/**
 * Rule 8 (src/ingest/crosscheck/backfill/page-plan.ts): which team pages are asked for, and how many.
 */

import { describe, expect, it } from 'vitest';

import { BACKFILL_TEAM_PAGE_CAP, planBackfill } from '../../../../src/ingest/crosscheck/backfill/page-plan';
import { scoreboardCoverage } from '../../../../src/ingest/crosscheck/backfill/sblive-rows';
import { eligibleItems } from '../../../../src/ingest/crosscheck/backfill/eligible';
import { game } from '../../../support/game-builder';
import { GRE_AT_CAT, HOL_AT_GRE, TODAY, fixture, sb } from './rows';

describe('backfill rule 8: planBackfill', () => {
  it('lists every eligible item with the date si.com must have it on', () => {
    const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' });
    const late = game({ home: 'hollister', away: 'monterey', date: '2026-09-30', hs: 3, as: 3, official: { pass: 'rescheduled', scheduledDate: '2026-09-21' } });
    const tie = game({ home: 'carmel', away: 'salinas', date: '2026-09-23', hs: 0, as: 0 });
    const fine = game({ home: 'greenfield', away: 'stevenson', date: '2026-09-21', hs: 0, as: 8 });
    const items = eligibleItems([pending, late, tie, fine], [GRE_AT_CAT, fixture('pcal', '2026-10-06', 'santa-catalina', 'greenfield')], TODAY);
    expect(items.map((i) => [i.kind, i.pairKey, i.date])).toEqual([
      ['score-pending', 'carmel~stevenson', '2026-09-29'],
      ['clearly-wrong', 'hollister~monterey', '2026-09-21'],
      ['clearly-wrong', 'carmel~salinas', '2026-09-23'],
      ['absent-fixture', 'greenfield~santa-catalina', '2026-09-04'],
    ]);
  });

  it('covers what the scoreboard did not with the fewest team pages, ties by slug', () => {
    const unmatched = [
      GRE_AT_CAT,
      HOL_AT_GRE,
      fixture('pcal', '2026-09-08', 'monterey', 'greenfield'),
      fixture('pcal', '2026-09-10', 'salinas', 'carmel'),
    ];
    const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' });
    const covers = scoreboardCoverage([sb('2026-09-30', ['hollister', 3], ['greenfield', 1])]);
    const plan = planBackfill({ games: [pending], unmatched, today: TODAY }, covers);
    expect(plan.eligible).toHaveLength(5);
    // HOL@GRE is on the scoreboard. carmel (SAL@CAR, CAR@STE) and greenfield (GRE@CAT, MON@GRE) each cover
    // two of the four left: the tie goes to the slug, and the second page covers the rest.
    expect(plan.teamPagesNeeded).toEqual(['carmel', 'greenfield']);
    // One page that covers three beats any page that covers two.
    const three = planBackfill({ games: [pending], unmatched: [...unmatched, fixture('pcal', '2026-09-12', 'greenfield', 'hollister')], today: TODAY }, covers);
    expect(three.teamPagesNeeded).toEqual(['greenfield', 'carmel']);
    expect(plan.deferred).toEqual([]);
  });

  it('a scoreboard row resolved only by name does not cover an item', () => {
    const covers = scoreboardCoverage([sb('2026-09-04', ['greenfield', 0, 'name'], ['santa-catalina', 1])]);
    expect(covers('greenfield~santa-catalina', '2026-09-04')).toBe(false);
    expect(scoreboardCoverage([sb('2026-09-05', ['greenfield', 0], ['santa-catalina', 1])])('greenfield~santa-catalina', '2026-09-04')).toBe(true);
  });

  it('stops at the cap on team pages; the rest wait for the next run', () => {
    // Ten disjoint score-pending pairs across leagues: ten pages would be needed.
    const pairs: Array<[string, string]> = [
      ['branham', 'christopher'], ['gilroy', 'leigh'], ['leland', 'willow-glen'], ['del-mar', 'live-oak'], ['prospect', 'silver-creek'],
      ['sobrato', 'westmont'], ['archie-williams', 'redwood'], ['berkeley', 'lick-wilmerding'], ['university-sf', 'marin-catholic'], ['carmel', 'stevenson'],
    ];
    const games = pairs.map(([home, away]) => game({ home, away, date: '2026-09-29', status: 'score-pending' }));
    const plan = planBackfill({ games, unmatched: [], today: TODAY }, () => false);
    expect(plan.teamPagesNeeded).toHaveLength(BACKFILL_TEAM_PAGE_CAP);
    expect(plan.deferred).toHaveLength(pairs.length - BACKFILL_TEAM_PAGE_CAP);
    expect(planBackfill({ games, unmatched: [], today: TODAY }, () => false, 3).teamPagesNeeded).toHaveLength(3);
    // Everything on the scoreboard: no pages at all.
    expect(planBackfill({ games, unmatched: [], today: TODAY }, () => true).teamPagesNeeded).toEqual([]);
  });
});
