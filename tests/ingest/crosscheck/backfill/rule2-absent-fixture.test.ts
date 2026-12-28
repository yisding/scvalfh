/**
 * Rule 2 (src/ingest/crosscheck/backfill/rule2-absent-fixture.ts): an official fixture MaxPreps has no contest for.
 */

import { describe, expect, it } from 'vitest';

import { eligibleItems } from '../../../../src/ingest/crosscheck/backfill/eligible';
import { type BackfillInput } from '../../../../src/ingest/crosscheck/backfill/types';
import { unknownFixtureMoves } from '../../../../src/ingest/crosscheck/backfill/fixture-moves';
import { jvSlotsOf } from '../../../../src/domain/levels/jv-official';
import { game } from '../../../support/game-builder';
import { applyBackfill } from '../../../support/checked-decisions';
import { AT, GRE_AT_CAT, HOL_AT_GRE, TODAY, fixture, input, previousWith, sb } from './rows';

describe('backfill rule 2: an official fixture MaxPreps has no contest for', () => {
  it('publishes si.com’s Final as a new sblive: game, oriented by the fixture, and the fixture leaves unmatched', () => {
    const row = sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { sbliveGameId: '6541425', dateIso: '2026-09-04T16:45:00-07:00' });
    const res = applyBackfill(input({ unmatched: [GRE_AT_CAT, HOL_AT_GRE], sblive: [row] }));
    expect(res.unmatched).toEqual([HOL_AT_GRE]);
    expect(res.games).toHaveLength(1);
    const g = res.games[0];
    expect(g).toMatchObject({
      contestId: 'sblive:6541425',
      dateKey: '2026-09-04',
      dateLocal: '2026-09-04T16:45:00',
      dateUtc: '2026-09-04T23:45:00Z',
      isDateTba: false,
      isTimeTba: false,
      status: 'final',
      isLeague: true,
      leagueDivision: 'pcal',
      contestTypes: { home: null, away: null },
      countsFor: null,
      postseason: null,
      decider: 'REG',
      site: 'home',
      official: { scheduledDate: '2026-09-04', division: 'pcal', source: 'pcal-pdf', fixtureId: GRE_AT_CAT.id, pass: 'same-date' },
      urls: { maxpreps: null, sblive: row.url, nfhsStream: null, goFan: null },
      provenance: { scores: 'sblive', schedule: 'sblive', fetchedAt: AT },
    });
    expect(g.home).toMatchObject({ slug: 'santa-catalina', score: 1, result: 'W' });
    expect(g.away).toMatchObject({ slug: 'greenfield', score: 0, result: 'L' });
    expect(g.provenance.backfill).toEqual({
      rule: 'absent-fixture',
      sbliveGameId: '6541425',
      maxpreps: null,
      note: 'MaxPreps has no contest for this PCAL fixture (official date Sep 4), so the score is si.com’s.',
    });
    expect(res.rows).toEqual([
      {
        contestId: 'sblive:6541425',
        dateKey: '2026-09-04',
        label: 'Greenfield at Santa Catalina',
        rule: 'absent-fixture',
        sblive: { home: 1, away: 0 },
        maxpreps: null,
        sbliveUrl: row.url,
        maxprepsUrl: null,
        note: g.provenance.backfill?.note,
      },
    ]);
  });

  it('keeps the fixture’s JV slot on the new game, so the league’s JV schedule still holds it', () => {
    const f = { ...GRE_AT_CAT, jv: { dateKey: '2026-09-03', time: '14:30' } };
    const res = applyBackfill(input({ unmatched: [f], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1])] }));
    expect(res.unmatched).toEqual([]);
    expect(res.games[0].official?.jv).toEqual(f.jv);
    expect(jvSlotsOf(res.games, res.unmatched)).toEqual([{ ...jvSlotsOf([], [f])[0], playedOn: '2026-09-04' }]);
    // A fixture with no JV slot gives none.
    const plain = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1])] }));
    expect(plain.games[0].official).not.toHaveProperty('jv');
  });

  it('accepts ±1 day (pass "rescheduled", si.com’s date) and refuses ±2', () => {
    const plus1 = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-05', ['greenfield', 0], ['santa-catalina', 1])] }));
    expect(plus1.games).toHaveLength(1);
    expect(plus1.games[0].dateKey).toBe('2026-09-05');
    expect(plus1.games[0].official?.pass).toBe('rescheduled');
    expect(plus1.games[0].official?.scheduledDate).toBe('2026-09-04');

    const minus1 = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-03', ['greenfield', 0], ['santa-catalina', 1])] }));
    expect(minus1.games).toHaveLength(1);

    const plus2 = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-06', ['greenfield', 0], ['santa-catalina', 1], { sbliveGameId: '61' })] }));
    expect(plus2.games).toEqual([]);
    expect(plus2.unmatched).toEqual([GRE_AT_CAT]);
    expect(plus2.skipped.map((r) => [r.contestId, r.note])).toEqual([['sblive:61', 'Outside ±1 day of the official date.']]);
  });

  it('never fills from a side resolved by name', () => {
    for (const via of ['name', null] as const) {
      const res = applyBackfill(
        input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0, via], ['santa-catalina', 1], { sbliveGameId: '62' })] }),
      );
      expect(res.games).toEqual([]);
      expect(res.rows).toEqual([]);
      expect(res.unmatched).toEqual([GRE_AT_CAT]);
      expect(res.skipped.map((r) => r.note)).toEqual(via === 'name' ? ['Resolved by name only.'] : []);
    }
    // School-id resolution is as good as team-id.
    const bySchool = applyBackfill(input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0, 'school-id'], ['santa-catalina', 1, 'school-id'])] }));
    expect(bySchool.games).toHaveLength(1);
  });

  it('never fills while any MaxPreps contest of the pair exists within ±14 days — and says why it is not counted', () => {
    const row = sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { sbliveGameId: '63' });
    // A contestType-4 contest of the pair 10 days later (the matcher never let it consume the fixture).
    const ct4 = game({ home: 'santa-catalina', away: 'greenfield', date: '2026-09-14', contestTypes: { home: 4, away: 4 }, official: null });
    const res = applyBackfill(input({ games: [ct4], unmatched: [GRE_AT_CAT], sblive: [row] }));
    expect(res.games).toEqual([ct4]);
    expect(res.unmatched).toEqual([GRE_AT_CAT]);
    expect(res.rows).toEqual([]);
    expect(res.skipped).toHaveLength(1);
    expect(res.skipped[0]).toMatchObject({
      contestId: ct4.contestId,
      sblive: { home: 1, away: 0 },
      status: 'scheduled',
      note: `MaxPreps has this game (${ct4.contestId}) but it is not counted: MaxPreps marks it contestType 4.`,
    });

    // Any status, any type, any tag: a plain final non-league contest 14 days earlier also blocks it.
    for (const spec of [
      { date: '2026-08-21', hs: 2, as: 1, league: false },
      { date: '2026-09-18', status: 'postponed' as const },
      { date: '2026-09-04', status: 'score-pending' as const },
    ]) {
      const c = game({ home: 'greenfield', away: 'santa-catalina', official: null, ...spec });
      const blocked = applyBackfill(input({ games: [c], unmatched: [GRE_AT_CAT], sblive: [row] }));
      expect(blocked.games.filter((g) => g.contestId.startsWith('sblive:')), spec.date).toEqual([]);
    }

    // 15 days away is outside the window: the fixture is absent and si.com fills it.
    const far = game({ home: 'santa-catalina', away: 'greenfield', date: '2026-09-19', hs: 1, as: 0, official: null });
    const filled = applyBackfill(input({ games: [far], unmatched: [GRE_AT_CAT], sblive: [row] }));
    expect(filled.games.map((g) => g.contestId)).toEqual([far.contestId, 'sblive:63']);
  });

  it('the pair’s other leg, matched to its own fixture, does not block a fill (MCAL legs 6 days apart)', () => {
    const leg1 = fixture('marin-county', '2026-09-18', 'marin-academy', 'tamalpais');
    const leg2 = fixture('marin-county', '2026-09-24', 'tamalpais', 'marin-academy');
    const played = game({ home: 'tamalpais', away: 'marin-academy', date: '2026-09-18', hs: 2, as: 0, official: { fixtureId: leg1.id } });
    expect(played.countsFor).toBe('marin-county');
    const rows = [
      sb('2026-09-18', ['marin-academy', 0], ['tamalpais', 2], { sbliveGameId: '81' }),
      sb('2026-09-24', ['marin-academy', 1], ['tamalpais', 1], { sbliveGameId: '82' }),
    ];
    expect(eligibleItems([played], [leg2], TODAY).map((i) => `${i.kind} ${i.date}`)).toEqual(['absent-fixture 2026-09-24']);
    const res = applyBackfill(input({ games: [played], unmatched: [leg2], sblive: rows }));
    expect(res.games.map((g) => g.contestId)).toEqual([played.contestId, 'sblive:82']);
    expect(res.games[1].official?.fixtureId).toBe(leg2.id);
    expect(res.unmatched).toEqual([]);
    // Never a false "MaxPreps has this game … it did not match" row about the other leg.
    expect(res.skipped.filter((r) => r.contestId === played.contestId)).toEqual([]);

    // An UNSTAMPED contest of the pair still blocks, and is the one named.
    const loose = game({ home: 'tamalpais', away: 'marin-academy', date: '2026-09-20', hs: 1, as: 0, official: null, league: false });
    const blocked = applyBackfill(input({ games: [played, loose], unmatched: [leg2], sblive: rows }));
    expect(blocked.games.some((g) => g.contestId.startsWith('sblive:'))).toBe(false);
  });

  it('never fills a leg with the si.com row of the other leg’s MaxPreps game (legs two days apart)', () => {
    const leg1 = fixture('marin-county', '2026-09-22', 'marin-academy', 'tamalpais');
    const leg2 = fixture('marin-county', '2026-09-24', 'tamalpais', 'marin-academy');
    // MaxPreps dates leg 1's contest Sep 23 (matched to leg 1); si.com has that same game on Sep 23.
    const played = game({ home: 'tamalpais', away: 'marin-academy', date: '2026-09-23', hs: 2, as: 0, official: { fixtureId: leg1.id, scheduledDate: leg1.dateKey } });
    const res = applyBackfill(input({ games: [played], unmatched: [leg2], sblive: [sb('2026-09-23', ['marin-academy', 0], ['tamalpais', 2])] }));
    expect(res.games).toEqual([played]);
    expect(res.unmatched).toEqual([leg2]);
  });

  it('names the MCAL cut-off when MaxPreps moved a league game past it', () => {
    const f = fixture('marin-county', '2026-10-22', 'redwood', 'tamalpais');
    const moved = game({ home: 'tamalpais', away: 'redwood', date: '2026-10-23', status: 'score-pending', official: null });
    const res = applyBackfill(
      input({ games: [moved], unmatched: [f], sblive: [sb('2026-10-22', ['redwood', 1], ['tamalpais', 2])], today: '2026-10-28' }),
    );
    // Rule 3 fills the contest itself (si.com within ±1 day of MaxPreps’ date), so no "not counted" row.
    expect(res.games).toHaveLength(1);
    expect(res.games[0].provenance.backfill?.rule).toBe('score-pending');
    expect(res.skipped).toEqual([]);

    const scheduled = { ...moved, status: 'scheduled' as const };
    const res2 = applyBackfill(
      input({ games: [scheduled], unmatched: [f], sblive: [sb('2026-10-22', ['redwood', 1], ['tamalpais', 2])], today: '2026-10-28' }),
    );
    expect(res2.skipped.map((r) => r.note)).toEqual([
      `MaxPreps has this game (${moved.contestId}) but it is not counted: MaxPreps dates it Oct 23, on or after MCAL’s Oct 23 postseason cut-off.`,
    ]);
  });

  it('refuses conflicting si.com candidates', () => {
    const res = applyBackfill(
      input({
        unmatched: [GRE_AT_CAT],
        sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1]), sb('2026-09-05', ['greenfield', 2], ['santa-catalina', 1])],
      }),
    );
    expect(res.games).toEqual([]);
    expect(res.unmatched).toEqual([GRE_AT_CAT]);
    expect(res.warnings.join(' ')).toMatch(/different scores/);
    expect(res.skipped.map((r) => r.note)).toEqual(['si.com has two different scores for this game.']);
    // Two rows with the SAME score are one game seen twice: fill.
    const same = applyBackfill(
      input({ unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1]), sb('2026-09-05', ['greenfield', 0], ['santa-catalina', 1])] }),
    );
    expect(same.games).toHaveLength(1);
    expect(same.games[0].dateKey).toBe('2026-09-04');
  });

  it('needs a past fixture, a si.com Final, integer scores and a California game row', () => {
    const cases: Array<[string, Partial<BackfillInput>]> = [
      ['dated today', { unmatched: [fixture('pcal', TODAY, 'greenfield', 'santa-catalina')], sblive: [sb(TODAY, ['greenfield', 0], ['santa-catalina', 1])] }],
      ['not final', { unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { isFinal: false })] }],
      ['unscored', { unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', null], ['santa-catalina', null])] }],
      [
        'a /new-york/ row',
        {
          unmatched: [GRE_AT_CAT],
          sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { url: 'https://www.si.com/high-school/stats/new-york/field-hockey/games/6642005-x' })],
        },
      ],
      ['no url', { unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1], { url: null })] }],
      ['another pair', { unmatched: [GRE_AT_CAT], sblive: [sb('2026-09-04', ['greenfield', 0], ['hollister', 1])] }],
    ];
    for (const [why, over] of cases) {
      const res = applyBackfill(input(over));
      expect(res.games, why).toEqual([]);
      expect(res.rows, why).toEqual([]);
      expect(res.unmatched.length, why).toBe(1);
    }
  });

  it('fills an absent fixture in any league, SCVAL included', () => {
    const f = fixture('de-anza', '2026-09-24', 'saint-francis', 'homestead');
    const res = applyBackfill(input({ unmatched: [f], sblive: [sb('2026-09-24', ['saint-francis', 7], ['homestead', 0])] }));
    expect(res.games).toHaveLength(1);
    expect(res.games[0]).toMatchObject({ leagueDivision: 'de-anza', official: { source: 'scval-pdf', division: 'de-anza' } });
    expect(res.games[0].provenance.backfill?.note).toContain('SCVAL fixture');
  });

  it('uses a si.com game once', () => {
    const twin = fixture('pcal', '2026-09-05', 'santa-catalina', 'greenfield');
    const res = applyBackfill(input({ unmatched: [GRE_AT_CAT, twin], sblive: [sb('2026-09-04', ['greenfield', 0], ['santa-catalina', 1])] }));
    expect(res.games).toHaveLength(1);
    expect(res.unmatched).toEqual([twin]);
  });

  it('looks for a league fixture the ledger links to its own fixture on that fixture’s day, with its host', () => {
    // A link the ledger once held, given to the run as its `moves`: Homestead at Cupertino, officially Sep 9, taken
    // as played Oct 13 at Homestead.
    const moves = {
      'de-anza:2026-09-09:homestead@cupertino': {
        dateKey: '2026-10-13',
        home: 'homestead',
        source: 'si.com and the NFHS Network both have it on Oct 13 at Homestead.',
      },
    };
    const today = '2026-10-22';
    const f = fixture('de-anza', '2026-09-09', 'homestead', 'cupertino');
    const leg2 = game({ home: 'homestead', away: 'cupertino', date: '2026-10-05', hs: 1, as: 1, official: { fixtureId: 'de-anza:2026-10-05:cupertino@homestead' } });
    const junk = sb('2026-09-11', ['homestead', 5], ['cupertino', 5], { sbliveGameId: '6762239' });
    const row = sb('2026-10-13', ['cupertino', 0], ['homestead', 3], { sbliveGameId: '6575658', dateIso: '2026-10-13T16:45:00.000-07:00' });
    expect(eligibleItems([leg2], [f], today, moves).map((i) => `${i.kind} ${i.date}`)).toEqual(['absent-fixture 2026-10-13']);
    // With no link, the fixture is looked for on its official day.
    expect(eligibleItems([leg2], [f], today, {}).map((i) => `${i.kind} ${i.date}`)).toEqual(['absent-fixture 2026-09-09']);

    const res = applyBackfill(input({ games: [leg2], unmatched: [f], sblive: [junk, row], today, moves }));
    expect(res.unmatched).toEqual([]);
    const g = res.games.find((x) => x.contestId === 'sblive:6575658')!;
    expect(g).toMatchObject({
      dateKey: '2026-10-13',
      dateLocal: '2026-10-13T16:45:00',
      official: { scheduledDate: '2026-09-09', fixtureId: f.id, pass: 'rescheduled' },
    });
    expect(g.home).toMatchObject({ slug: 'homestead', score: 3, result: 'W' });
    expect(g.away).toMatchObject({ slug: 'cupertino', score: 0, result: 'L' });
    // The note ends with the link's own source.
    expect(g.provenance.backfill?.note).toMatch(/\(official date Sep 9\), so the score is si\.com’s\. si\.com and the NFHS Network both have it on Oct 13 at Homestead\.$/);
    expect(res.rows.map((r) => r.label)).toEqual(['Cupertino at Homestead']);

    // Carried on a run that read no si.com data.
    const carried = applyBackfill(input({ games: [leg2], unmatched: [f], today, moves, previous: previousWith([g]), sbliveFailed: true }));
    expect(carried.games.map((x) => x.contestId)).toEqual([leg2.contestId, 'sblive:6575658']);
    expect(carried.unmatched).toEqual([]);
  });

  it('flags a linked league fixture id that names no fixture of a division that was read (a typo moves nothing)', () => {
    const moved = fixture('de-anza', '2026-09-09', 'homestead', 'cupertino');
    const other = fixture('de-anza', '2026-09-14', 'los-altos', 'homestead');
    const moves = { [moved.id]: {} };
    expect(unknownFixtureMoves([moved, other], moves)).toEqual([]);
    expect(unknownFixtureMoves([other], moves)).toEqual([moved.id]);
    // A division not read this run (its PDF failed) is not judged.
    expect(unknownFixtureMoves([fixture('el-camino', '2026-09-10', 'saratoga', 'mitty')], moves)).toEqual([]);
    expect(unknownFixtureMoves([other], { 'de-anza:2026-09-09:homestead@cupertin': {} })).toEqual(['de-anza:2026-09-09:homestead@cupertin']);
  });
});
