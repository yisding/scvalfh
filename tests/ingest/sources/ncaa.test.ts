/** The NCAA scoreboard's address and answer (src/ingest/sources/ncaa.ts, DATA-SOURCES §1.22). */
import { describe, expect, it } from 'vitest';

import { NCAA_USER_AGENT, boardUrl, parseBoard } from '../../../src/ingest/sources/ncaa';

describe('the NCAA’s scoreboard', () => {
  it('is asked for one division and one day', () => {
    const url = new URL(boardUrl('d3', '2026-09-05'));
    expect(url.host).toBe('sdataprod.ncaa.com');
    expect(JSON.parse(url.searchParams.get('variables')!)).toEqual({ sportCode: 'WFH', division: 3, seasonYear: 2026, contestDate: '09/05/2026', week: null });
    const number = (division: 'd1' | 'd2') => JSON.parse(new URL(boardUrl(division, '2026-09-05')).searchParams.get('variables')!).division;
    expect([number('d1'), number('d2')]).toEqual([1, 2]);
  });

  it('is asked under a name with no one’s address in it', () => {
    expect(NCAA_USER_AGENT).not.toMatch(/@|mailto|https?:/);
  });

  it('gives a day’s games, and a refusal is no empty day', () => {
    expect(parseBoard({ data: { contests: [] } })).toEqual([]);
    expect(() => parseBoard({ errors: [{ message: 'PersistedQueryNotFound' }] })).toThrow();
    expect(() => parseBoard({ data: { contests: [] }, errors: [{ message: 'Internal server error' }] })).toThrow();
  });
});
