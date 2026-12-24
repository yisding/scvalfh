/**
 * The decide/apply split of src/ingest/crosscheck/backfill.ts and src/ingest/crosscheck/sblive-crosscheck.ts: decisions on known inputs,
 * pinned to known values. What holds of every decision (what it does to its game, the order of the games it creates,
 * that decide leaves its input alone) is checked on every scenario of tests/ingest/crosscheck/backfill/backfill.test.ts and
 * tests/ingest/crosscheck/sblive-crosscheck.test.ts, which call the two composed functions through tests/support/checked-decisions.ts.
 */

import { describe, expect, it } from 'vitest';

import { decideBackfill } from '../../../../src/ingest/crosscheck/backfill';
import { applyBackfillDecision } from '../../../../src/ingest/crosscheck/backfill/apply';
import { type BackfillInput } from '../../../../src/ingest/crosscheck/backfill/types';
import { applyReconcile, decideReconcile } from '../../../../src/ingest/crosscheck/sblive-crosscheck';
import { getDivision } from '../../../../src/catalog/leagues/leagues';
import type { SbliveGame } from '../../../../src/ingest/sources/sblive/games';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import type { OfficialFixture } from '../../../../src/model/game';
import { game } from '../../../support/helpers';

describe('the decisions themselves, on known inputs', () => {
  const sbSide = (slug: string, score: number) => {
    const t = getTeamBySlug(slug)!;
    return { name: t.name, sbliveTeamId: t.external.sbliveTeamId ?? null, slug, via: 'team-id' as const, score };
  };
  const sbRow = (id: string, date: string, a: [string, number], b: [string, number]): SbliveGame => ({
    sbliveGameId: id,
    dateIso: `${date}T16:00:00.000-07:00`,
    dateKey: date,
    sides: [sbSide(...a), sbSide(...b)].sort((x, y) => x.slug.localeCompare(y.slug)) as SbliveGame['sides'],
    isFinal: true,
    isScored: true,
    url: `https://www.si.com/high-school/stats/california/field-hockey/games/${id}-x-vs-y`,
    gameTypeLabel: null,
    origin: 'team-games',
  });
  const fixtureOf = (date: string, away: string, home: string): OfficialFixture => ({
    id: `pcal:${date}:${away}@${home}`,
    league: 'pcal',
    division: 'pcal',
    dateKey: date,
    time: '16:00',
    awayName: getTeamBySlug(away)!.name,
    homeName: getTeamBySlug(home)!.name,
    awaySlug: away,
    homeSlug: home,
    source: getDivision('pcal').official.mode === 'none' ? (undefined as never) : (getDivision('pcal').official as { source: OfficialFixture['source'] }).source,
  });
  const base = { unmatched: [], sblive: [], today: '2026-10-02', previous: null, sbliveFailed: false, fetchedAt: '2026-10-02T15:00:00.000Z' } satisfies Partial<BackfillInput>;
  const run = (over: Partial<BackfillInput>) => decideBackfill({ ...base, games: [], ...over });

  it('rule 3: a score-pending contest takes si.com’s Final; a finished one and an unrelated one are not decided', () => {
    const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending', contestId: 'f06f9d76-c8a1-4358-b7a9-1c97c2d686f0' });
    const unrelated = game({ home: 'saratoga', away: 'lynbrook', date: '2026-09-29', hs: 1, as: 0 });
    const d = run({ games: [unrelated, pending], sblive: [sbRow('6499423', '2026-09-29', ['carmel', 0], ['stevenson', 9])] });
    expect([...d.byContestId.keys()]).toEqual([pending.contestId]);
    expect(d.byContestId.get(pending.contestId)).toMatchObject({ kind: 'override', rule: 'score-pending', score: { home: 9, away: 0 } });
    expect(d.created).toEqual([]);
    expect(d.rows.map((r) => [r.contestId, r.rule, r.sblive])).toEqual([[pending.contestId, 'score-pending', { home: 9, away: 0 }]]);
    expect(applyBackfillDecision(unrelated, d.byContestId.get(unrelated.contestId))).toBe(unrelated);
    expect(applyBackfillDecision(pending, d.byContestId.get(pending.contestId)).home.score).toBe(9);
  });

  it('rule 2: absent fixtures become new games in the order of the fixtures, and each leaves unmatched', () => {
    const first = fixtureOf('2026-09-04', 'greenfield', 'santa-catalina');
    const second = fixtureOf('2026-09-30', 'hollister', 'greenfield');
    const rows = [
      sbRow('6541425', '2026-09-04', ['greenfield', 0], ['santa-catalina', 1]),
      sbRow('6541426', '2026-09-30', ['hollister', 2], ['greenfield', 3]),
    ];
    const d = run({ unmatched: [first, second], sblive: rows });
    expect(d.byContestId.size).toBe(0);
    expect(d.created.map((c) => [c.game.contestId, c.fixture.id, c.carried])).toEqual([
      ['sblive:6541425', first.id, false],
      ['sblive:6541426', second.id, false],
    ]);
    expect(d.created[0].game.home).toMatchObject({ slug: 'santa-catalina', score: 1 });
    expect(d.created[1].game.home).toMatchObject({ slug: 'greenfield', score: 3 });
    expect(d.consumed).toEqual([first, second]);
    expect(d.unmatched).toEqual([]);
    // Only the second fixture's row: the first stays unmatched.
    const one = run({ unmatched: [first, second], sblive: [rows[1]] });
    expect(one.created.map((c) => c.game.contestId)).toEqual(['sblive:6541426']);
    expect(one.unmatched).toEqual([first]);
  });

  it('reconcile: a plain disagreement is a decision on that game only, carrying si.com’s numbers', () => {
    const agree = game({ home: 'los-altos', away: 'cupertino', hs: 4, as: 0, date: '2026-09-23' });
    const differ = game({ home: 'homestead', away: 'saint-francis', hs: 0, as: 7, date: '2026-09-24' });
    const d = decideReconcile(
      [agree, differ],
      [sbRow('11', '2026-09-23', ['los-altos', 4], ['cupertino', 0]), sbRow('12', '2026-09-24', ['homestead', 1], ['saint-francis', 7])],
      { sbliveFetchedAt: '2026-09-29T15:00:00.000Z' },
    );
    expect([...d.byContestId.keys()]).toEqual([differ.contestId]);
    expect(d.byContestId.get(differ.contestId)?.scoreConflict.sblive).toEqual({ home: 1, away: 7 });
    expect(d.report.agreements).toBe(1);
    expect(d.report.conflicts).toHaveLength(1);
    expect(applyReconcile(agree, undefined)).toBe(agree);
  });
});
