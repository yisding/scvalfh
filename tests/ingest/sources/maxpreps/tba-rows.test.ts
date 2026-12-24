/**
 * src/ingest/sources/maxpreps/tba-rows.ts: a row with an unnamed side leaves the feed and is recorded.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { MaxPrepsClient } from '../../../../src/ingest/sources/maxpreps/requests';
import { ScheduleResponseSchema, type ScheduleRow } from '../../../../src/ingest/sources/maxpreps/payload';
import { TBA_TEAM_ID, splitTbaRows } from '../../../../src/ingest/sources/maxpreps/tba-rows';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { allScheduleRows, corpusDir } from '../../../support/helpers';

const CORPUS_SCHEDULES = path.join(corpusDir('all-2026-10-02'), 'maxpreps', 'schedule');

function corpusFeedText(slug: string): string {
  return readFileSync(path.join(CORPUS_SCHEDULES, `${slug}.json`), 'utf8');
}

function corpusFeed(slug: string): ScheduleRow[] {
  return ScheduleResponseSchema.parse(JSON.parse(corpusFeedText(slug)) as unknown).data;
}

function response(body: string, init: { status?: number; headers?: Record<string, string> } = {}) {
  return new Response(body, {
    status: init.status ?? 200,
    headers: init.headers,
  });
}

const noSleep = async () => {};

function client(fetchImpl: typeof fetch) {
  return new MaxPrepsClient({ fetchImpl, sleep: noSleep, spacingMs: 0 });
}

describe('maxpreps: TBA opponents (DATA-SOURCES §5.1 step 1)', () => {
  // [feed, contestId, the named side]
  const cases = [
    ['sobrato', '64c8188b-db94-44ff-8477-d60b4e3db218', 'Ann Sobrato'],
    ['stevenson', '55207683-8dd2-41c6-aa1b-02919d6bb261', 'Stevenson'],
    ['university-sf', '64e0b2e5-abef-4db0-97e9-54c8c4bb9af0', 'University'],
  ] as const;

  it('parses a feed whose TBA row has a null teamId and name instead of rejecting it', () => {
    for (const [slug, contestId] of cases) {
      const rows = corpusFeed(slug);
      const tba = rows.find((r) => r.contest.contestId === contestId)!;
      expect(tba.contest.teams.some((t) => t.teamId === null && t.name === null)).toBe(true);
    }
  });

  it('splits off exactly the TBA row of each feed, one dropped entry per row', () => {
    for (const [slug, contestId, named] of cases) {
      const rows = corpusFeed(slug);
      const res = splitTbaRows(rows);
      expect(res.rows).toEqual(rows.filter((r) => r.contest.contestId !== contestId));
      expect(res.dropped).toHaveLength(1);
      expect(res.dropped[0]).toMatchObject({ contestId, reason: 'tba-opponent', teams: [named] });
      expect(res.dropped[0].dateKey).toMatch(/^2026-\d{2}-\d{2}$/);
      expect(res.dropped[0].note).toContain(named);
    }
  });

  it('treats an all-zero teamId and a null name as TBA too, and passes a clean feed through', () => {
    const rows = allScheduleRows().slice(0, 4);
    expect(splitTbaRows(rows)).toEqual({ rows, dropped: [] });
    const zero = {
      ...rows[0],
      contest: {
        ...rows[0].contest,
        teams: rows[0].contest.teams.map((t, i) => (i === 1 ? { ...t, teamId: TBA_TEAM_ID } : t)),
      },
    };
    const nameless = {
      ...rows[1],
      contest: {
        ...rows[1].contest,
        teams: rows[1].contest.teams.map((t, i) => (i === 0 ? { ...t, name: null } : t)),
      },
    };
    const res = splitTbaRows([zero, nameless, rows[2]]);
    expect(res.rows).toEqual([rows[2]]);
    expect(res.dropped.map((d) => d.contestId)).toEqual([rows[0].contest.contestId, rows[1].contest.contestId]);
    expect(res.dropped.every((d) => d.reason === 'tba-opponent' && d.teams.length === 1)).toBe(true);
  });

  it('serves a feed with a TBA row through getSchedule (the own-team guard still holds)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response(corpusFeedText('sobrato')));
    const c = client(fetchImpl as unknown as typeof fetch);
    const res = await c.getSchedule(getTeamBySlug('sobrato')!.id);
    expect(res.data.length).toBe(corpusFeed('sobrato').length);
  });
});
