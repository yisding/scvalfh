/**
 * src/ingest/official/transcribe/pcal-soccer.ts: the PCAL's four 2026-27 girls soccer schedules' text → the bundled official
 * fixtures (data/soccer/official/pcal-2026.json), and the soccer PCAL config that reads them.
 *
 * The parser is pure and tested here on the committed `pdftotext -layout` texts; the bundle is held to them by
 * running the script's `--check` under the soccer build.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { DOCUMENTS, GAME_TIMES, parsePcalSoccerText, readHostTimes } from '../../src/ingest/official/transcribe/pcal-soccer';
import { REPO, runScript } from '../support/helpers';

const source = (file: string) => readFileSync(path.join(REPO, 'tests', 'fixtures', 'official', 'source', file), 'utf8');
const parsed = (division: string) => {
  const s = DOCUMENTS.find((x) => x.division === division);
  if (!s) throw new Error(`no source for ${division}`);
  return parsePcalSoccerText(s.division, source(s.file));
};

describe('the division texts', () => {
  it('reads every division as a double round robin with the "Back to Back" times', () => {
    const counts = Object.fromEntries(DOCUMENTS.map((s) => [s.division, parsed(s.division).games.length]));
    expect(counts).toEqual({ gabilan: 42, mission: 42, cypress: 30, 'santa-lucia': 42 });
    for (const s of DOCUMENTS) expect(parsed(s.division).times).toEqual(GAME_TIMES);
  });

  it('reads the two hosts whose home games start at other times, and throws on a clause it cannot read', () => {
    expect(parsed('gabilan').hostTimes).toEqual([{ school: 'Watsonville', varsity: '18:45', jv: '17:00' }]);
    expect(parsed('mission').hostTimes).toEqual([{ school: 'Pajaro Valley', varsity: '15:00', jv: null }]);
    expect(parsed('cypress').hostTimes).toEqual([]);
    expect(readHostTimes('gabilan', ' except Watsonville (JV 5:00; V 6:45)')).toHaveLength(1);
    expect(() => readHostTimes('gabilan', ' except Watsonville (noon)')).toThrow(/unreadable game-time exception/);
    expect(() => readHostTimes('gabilan', ' except Watsonville (JV 5:00)')).toThrow(/incomplete game times/);
    expect(() => readHostTimes('gabilan', ' but later')).toThrow(/unreadable game times/);
  });

  it('gives a host its own times on its home games only', async () => {
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    vi.resetModules();
    const mod = await import('../../src/ingest/official/transcribe/pcal-soccer');
    const times = (division: string, code: string) =>
      [...new Set(mod.fixturesOf(mod.parsePcalSoccerText(division as never, source(`pcal-soccer-girls-${division}-2026.txt`)))
        .filter((f) => f.home === code).map((f) => `${f.time} ${f.jv?.time ?? 'none'}`))];
    expect(times('gabilan', 'WAT')).toEqual(['18:45 17:00']);
    expect(times('gabilan', 'SAL')).toEqual(['17:45 16:00']);
    expect(times('mission', 'PV')).toEqual(['15:00 none']);
    vi.unstubAllEnvs();
  });

  it('lists Santa Catalina and York apart in the Santa Lucia, each with its own 12 games', () => {
    const lucia = parsed('santa-lucia');
    const codes = lucia.schools.map((x) => x.code);
    expect(codes).toContain('CAT');
    expect(codes).toContain('YOR');
    for (const code of ['CAT', 'YOR']) {
      expect(lucia.games.filter((g) => g.away === code || g.home === code)).toHaveLength(12);
    }
    expect(lucia.games.some((g) => [g.away, g.home].sort().join() === 'CAT,YOR')).toBe(true);
  });

  it('dates every game inside league play, from early January to the Feb 12 finish', () => {
    for (const s of DOCUMENTS) {
      for (const g of parsed(s.division).games) {
        expect(g.date >= '2027-01-04' && g.date <= '2027-02-12', `${s.division} ${g.date}`).toBe(true);
      }
    }
  });
});

describe('the bundle', () => {
  it('data/soccer/official/pcal-2026.json is its transcription, byte for byte', () => {
    const run = runScript('scripts/season/build-pcal-soccer-fixtures.ts', ['--check'], { env: { ...process.env, SCVAL_SPORT: 'soccer' } });
    expect(run.status, run.output).toBe(0);
  });
});

describe('the soccer PCAL config', () => {
  it('keeps the Dec 12 King City @ North Salinas preseason game from the Jan 22 league fixture', async () => {
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    vi.resetModules();
    const { getLeague } = await import('../../src/catalog/leagues/leagues');
    const { isExcludedFor } = await import('../../src/ingest/pipeline/steps/official/match-league');
    const { getSnapshot } = await import('../../src/store/season/snapshot');
    const pcal = getLeague('pcal');
    const id = '879e86fa-8463-4512-87f3-6f77342c4de9';
    expect(Object.keys(pcal.rules.notFixtures ?? {})).toEqual([id]);
    const game = getSnapshot().games.find((g) => g.contestId === id);
    expect(game?.dateKey).toBe('2026-12-12');
    expect(game && isExcludedFor(pcal)(game)).toBe(true);
    expect(game?.official ?? null).toBeNull();
    vi.unstubAllEnvs();
  });
});
