/**
 * src/ingest/pipeline/steps/sblive-step.ts: the scoreboards, the targeted team pages, the backfill and the cross-check in one step.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { FixtureMissing, TransportError, resourcePath, type ResourceKey, type RunContext } from '../../../src/ingest/pipeline/contract';
import { stepSblive } from '../../../src/ingest/pipeline/steps/sblive-step';
import { scoreboardDates } from '../../../src/ingest/pipeline/steps/sblive/scoreboards';
import type { Snapshot } from '../../../src/model/snapshot';
import type { SourceStatus } from '../../../src/model/run-report';
import { game } from '../../support/game-builder';
import { corpusDir } from '../../support/helpers';
import { testRunArgs } from '../../pipeline/support/run-args';
import { applyBackfill } from '../../support/checked-decisions';
import { AT, GRE_AT_CAT, HOL_AT_GRE, TODAY, input, nonFinalsNeverScored, sb } from '../crosscheck/backfill/rows';

describe('stepSblive (DATA-SOURCES §5.2): scoreboards, targeted team pages, D2, reconcile', () => {
  const CORPUS = path.join(corpusDir('all-2026-10-02'), 'sblive');
  const files: Record<string, string> = {
    'sblive/scores/2026-09-30': path.join(CORPUS, 'scores/2026-09-30.html'),
    'sblive/team-games/greenfield': path.join(CORPUS, 'team-games/greenfield.html'),
    'sblive/team-games/carmel': path.join(CORPUS, 'team-games/carmel.html'),
  };

  function ctxWith(get: (key: ResourceKey) => Promise<{ url: string; httpStatus: number; body: string }>, over: Partial<RunContext> = {}) {
    const sources: SourceStatus[] = [];
    const lines: string[] = [];
    const ctx = {
      args: testRunArgs({ sblive: true }),
      fetchedAt: AT,
      today: TODAY,
      previous: null,
      transport: { mode: 'fixture' as const, get },
      source: (r: SourceStatus) => sources.push(r),
      log: (l: string) => lines.push(l),
      warn: (l: string) => lines.push(`warn ${l}`),
      degrade: () => {},
      drop: () => {},
      leaguesInRun: () => ['pcal'],
      ...over,
    } as unknown as RunContext;
    return { ctx, sources, lines };
  }

  const corpusGet = async (key: ResourceKey) => {
    const file = files[resourcePath(key)];
    if (!file) throw new FixtureMissing(key);
    return { url: `https://www.si.com/${resourcePath(key)}`, httpStatus: 200, body: readFileSync(file, 'utf8') };
  };

  const pending = game({ home: 'stevenson', away: 'carmel', date: '2026-09-29', status: 'score-pending' });
  const played = game({ home: 'greenfield', away: 'carmel', date: '2026-09-30', status: 'scheduled' });

  it('reads the trailing-14-day scoreboards with a game, then only the team pages D2 needs, and publishes the fills', async () => {
    expect(scoreboardDates([pending, played], ['2026-09-04', '2026-10-06'], TODAY)).toEqual(['2026-09-29', '2026-09-30']);
    const { ctx, sources } = ctxWith(corpusGet);
    const res = await stepSblive(ctx, { games: [pending, played], unmatched: [GRE_AT_CAT, HOL_AT_GRE] });
    // HOL@GRE (9/30) is on the 9/30 scoreboard; GRE@CAT (9/4) and CAR@STE (9/29) need team pages.
    expect(sources.map((r) => [r.kind, r.label, r.status])).toEqual([
      ['sblive-scoreboard', 'sblive scoreboard 2026-09-29', 'skipped'],
      ['sblive-scoreboard', 'sblive scoreboard 2026-09-30', 'ok'],
      ['sblive-team-games', 'sblive carmel games', 'ok'],
      ['sblive-team-games', 'sblive greenfield games', 'ok'],
    ]);
    expect(res.unmatched).toEqual([]);
    expect(res.sbliveCrossCheck?.backfilled.map((r) => [r.contestId, r.rule, r.sblive])).toEqual([
      ['sblive:6541425', 'absent-fixture', { home: 1, away: 0 }],
      [pending.contestId, 'score-pending', { home: 9, away: 0 }],
      ['sblive:6543072', 'absent-fixture', { home: 1, away: 3 }],
    ]);
    nonFinalsNeverScored(res.games);
  });

  it('skips everything with --no-sblive', async () => {
    const { ctx, sources } = ctxWith(corpusGet, { args: testRunArgs({ sblive: false }) });
    const res = await stepSblive(ctx, { games: [pending], unmatched: [GRE_AT_CAT] });
    expect(res).toEqual({ games: [pending], unmatched: [GRE_AT_CAT], sbliveCrossCheck: undefined });
    expect(sources).toEqual([]);
  });

  it('when every si.com request fails: rows stale, earlier fills re-applied, the previous report carried', async () => {
    const filledPending = applyBackfill(input({ games: [pending], sblive: [sb('2026-09-29', ['carmel', 0], ['stevenson', 9])] })).games[0];
    const previous = {
      fetchedAt: '2026-10-01T15:00:00.000Z',
      games: [filledPending],
      supersededGames: {},
      sources: [
        { id: 'sblive', kind: 'sblive-scoreboard', label: 'sblive scoreboard 2026-09-29', url: 'https://www.si.com/high-school/stats/california/field-hockey/scores?date=2026-09-29', status: 'ok', fetchedAt: '2026-10-01T15:00:00.000Z' },
      ],
      sbliveCrossCheck: { sbliveFetchedAt: '2026-10-01T15:00:00.000Z', compared: 4, agreements: 4, conflicts: [], sbliveOnlyScored: [], backfilled: [] },
    } as unknown as Snapshot;
    const fail = async (key: ResourceKey): Promise<never> => {
      throw new TransportError('HTTP 503', `https://www.si.com/${resourcePath(key)}`, 503);
    };
    const { ctx, sources } = ctxWith(fail, { previous });
    const res = await stepSblive(ctx, { games: [pending], unmatched: [] });
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every((r) => r.status === 'stale' && r.httpStatus === 503)).toBe(true);
    expect(sources[0].carriedFrom).toBe('2026-10-01T15:00:00.000Z');
    expect(res.games[0]).toMatchObject({ status: 'final', home: { score: 9 }, provenance: { scores: 'sblive' } });
    expect(res.sbliveCrossCheck?.compared).toBe(4);
    expect(res.sbliveCrossCheck?.backfilled.map((r) => r.contestId)).toEqual([pending.contestId]);
  });
});
