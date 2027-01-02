/**
 * scripts/by-hand/fetch-college-results.ts, driven through its seams on made-up boards: no test opens a connection. What a
 * season's file is made of is tests/ingest/college-rating/results.test.ts's.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from '../../scripts/by-hand/fetch-college-results';

let dir = '';
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'college-results-'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

interface Played {
  date: string;
  score: [number, number] | null;
  round?: string;
}
/** The boards of a season of two schools a division that meet on the days given, and how often they were asked. */
function boards(played: readonly Played[]) {
  const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
    const { division, contestDate } = JSON.parse(new URL(String(input)).searchParams.get('variables')!) as { division: number; contestDate: string };
    const contests = played.flatMap(({ date, score, round }, i) => {
      const [year, month, day] = date.split('-');
      if (contestDate !== `${month}/${day}/${year}`) return [];
      const side = (n: 0 | 1) => ({ isHome: n === 0, seoname: `d${division}-${n}`, nameShort: `D${division} ${n}`, score: score?.[n] ?? null, conferenceSeo: null });
      return [{ contestId: division * 1000 + i, gameState: score ? 'F' : 'P', currentPeriod: score ? 'FINAL' : '', startDate: contestDate, isChampionship: round !== undefined, roundDescription: round ?? null, teams: [side(0), side(1)] }];
    });
    return new Response(JSON.stringify({ data: { contests } }), { headers: { 'content-type': 'application/json' } });
  });
  return fetchImpl as unknown as typeof fetch & typeof fetchImpl;
}
const run = (capturedOn: string, fetchImpl: typeof fetch) =>
  main(['--season', '2026', '--boards', path.join(dir, 'boards'), '--captured-on', capturedOn], { fetchImpl, outDir: path.join(dir, 'out'), spacingMs: 0, corrections: [] });
const written = () => JSON.parse(readFileSync(path.join(dir, 'out/2026.json'), 'utf8')) as { games: unknown[] };

describe('reading a season of college results', () => {
  it('reads the last week anew each time, and an earlier day once', async () => {
    const during = boards([{ date: '2026-08-28', score: null }]);
    expect(await run('2026-08-29', during)).toBe(0);
    expect(existsSync(path.join(dir, 'out/2026.json'))).toBe(false);
    // August 22 alone is a week old: a board a division.
    expect(readdirSync(path.join(dir, 'boards')).sort()).toEqual(['d1-2026-08-22.json', 'd2-2026-08-22.json', 'd3-2026-08-22.json']);

    const after = boards([{ date: '2026-08-28', score: [2, 1] }]);
    // What is kept of a day inside the week, whoever put it there, is not read.
    writeFileSync(path.join(dir, 'boards/d1-2026-08-28.json'), JSON.stringify({ data: { contests: [] } }));
    await run('2026-08-30', after);
    expect(written().games).toHaveLength(3);
    expect(after).toHaveBeenCalledTimes(during.mock.calls.length);
  });

  it('refuses a season that is over and has no game at all', async () => {
    await expect(run('2026-12-20', boards([]))).rejects.toThrow('do not name two semifinals and a final');
    expect(existsSync(path.join(dir, 'out/2026.json'))).toBe(false);
  });

  it('refuses a season that is over and whose finals it does not know by their names', async () => {
    const rounds = (semifinal: string): Played[] => [
      { date: '2026-11-19', score: [1, 0], round: semifinal },
      { date: '2026-11-20', score: [1, 0], round: semifinal },
      { date: '2026-11-22', score: [1, 0], round: 'Championship' },
    ];
    await expect(run('2026-12-20', boards(rounds('National Semifinals')))).rejects.toThrow('do not name two semifinals and a final');
    rmSync(path.join(dir, 'boards'), { recursive: true });
    expect(await run('2026-12-20', boards(rounds('Semifinals')))).toBe(0);
    expect(written().games).toHaveLength(9);
  });
});
