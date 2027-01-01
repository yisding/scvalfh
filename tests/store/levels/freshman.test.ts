/**
 * The freshman level (girls soccer and boys basketball, added 2026-11-25): `scripts/refresh/fetch-jv.ts --level freshman` run
 * offline over the WCAL captures in tests/fixtures/freshman (README there). What the committed
 * data/<sport>/freshman.json files must hold, whatever status a refresh wrote, is tests/refresh/live-data.test.ts's.
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { JvFile } from '../../../src/domain/levels/level-file-schema';
import { REPO, runScript } from '../../support/helpers';
import { runMain } from '../../support/run-main';

afterEach(() => {
  vi.doUnmock('../../../src/domain/levels/jv-corrections');
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('scripts/fetch-jv.ts --level freshman, offline over the WCAL captures', () => {
  const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'freshman');
  const fetchedAt = '2026-11-25T22:38:00.000Z';

  it('builds a valid freshman file: the WCAL read from MaxPreps, si.com unavailable, every other league pending', async () => {
    // The soccer build's script, run in this process (tests/support/run-main.ts).
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    vi.resetModules();
    const fr = await import('../../../src/domain/levels/freshman-file');
    const { main } = await import('../../../scripts/refresh/fetch-jv');
    const out = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-freshman-')), 'freshman.json');
    const r = await runMain(main, ['--level', 'freshman', '--fixtures', FIXTURES, '--leagues', 'wcal', '--out', out, '--fetched-at', fetchedAt]);
    expect(r.status, r.output).toBe(0);
    expect(r.stdout).toContain('fetch-jv: offline');
    expect(r.stdout).toMatch(/WCAL {3}6 teams · 6 ok/);
    const file = fr.FreshmanFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
    expect(file.source.builtBy).toBe('scripts/fetch-jv.ts --level freshman');
    expect(file.sportSeasonId).toBe('bd80f68e-f984-4c54-92c2-1845a8572f85');
    expect(file.sblive).toEqual([]);
    const wcal = new Set(['mitty', 'riordan', 'sacred-heart-cathedral', 'saint-francis', 'st-ignatius', 'valley-christian']);
    for (const t of file.teams) {
      expect(t.sblive.status).toBe('unavailable');
      expect(t.maxpreps.status).toBe(wcal.has(t.slug) ? 'ok' : 'pending');
    }
    const sf = file.teams.find((t) => t.slug === 'saint-francis')!;
    expect(sf.maxprepsScheduleUrl).toBe('https://www.maxpreps.com/ca/mountain-view/saint-francis-lancers/soccer/girls/freshman/winter/schedule/');
    // Saint Francis' feed has four rows; the Dec 4 game against California (San Ramon) is one MaxPreps marks deleted
    // (contestState 1), so three are kept: Redwood, Livermore and Carlmont.
    const sfGames = file.games.filter((g) => g.home.slug === 'saint-francis' || g.away.slug === 'saint-francis');
    expect(sfGames.map((g) => g.dateKey)).toEqual(['2026-12-05', '2026-12-05', '2026-12-10']);
    // Five WCAL schools with games (Riordan has none) and two registry opponents of theirs from other leagues.
    expect(file.counts.teamsWithGames).toBe(7);
  });

  it('takes a school’s rows all marked deleted as an answer, an empty feed as none, and names a copy left without its row', async () => {
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    vi.resetModules();
    const SCHED = 'freshman-sched-saint-francis.json';
    const feed = JSON.parse(readFileSync(path.join(FIXTURES, SCHED), 'utf8')) as { data: Array<{ contest: { contestId: string }; calculatedFields: { contestState: number } }> };
    const copy = feed.data.find((r) => r.calculatedFields.contestState !== 1)!.contest.contestId;
    const corrections = await import('../../../src/domain/levels/jv-corrections');
    vi.doMock('../../../src/domain/levels/jv-corrections', () => ({
      ...corrections,
      FRESHMAN_CORRECTIONS: { ...corrections.FRESHMAN_CORRECTIONS, copies: { [copy]: { of: 'a row MaxPreps deleted', reason: 'a second row' } } },
    }));
    const { main } = await import('../../../scripts/refresh/fetch-jv');
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-freshman-'));
    cpSync(FIXTURES, dir, { recursive: true });
    const out = path.join(dir, 'freshman.json');
    const run = async (data: unknown[]) => {
      writeFileSync(path.join(dir, SCHED), JSON.stringify({ ...feed, data }));
      const r = await runMain(main, ['--level', 'freshman', '--fixtures', dir, '--leagues', 'wcal', '--out', out, '--fetched-at', fetchedAt]);
      const file = JSON.parse(readFileSync(out, 'utf8')) as JvFile;
      const games = file.games.filter((g) => g.home.slug === 'saint-francis' || g.away.slug === 'saint-francis').length;
      return { said: r.stdout, games, status: file.teams.find((t) => t.slug === 'saint-francis')!.maxpreps.status };
    };
    const first = await run(feed.data);
    expect(first).toMatchObject({ games: 3, status: 'ok' });
    expect(first.said).toContain(`WARN jv-corrections: ${copy} is listed, though its entry calls it a second row of another game`);
    expect(await run([])).toMatchObject({ games: 3, status: 'carried-forward' });
    const deleted = await run(feed.data.map((r) => ({ ...r, calculatedFields: { ...r.calculatedFields, contestState: 1 } })));
    expect(deleted).toMatchObject({ games: 0, status: 'ok' });
    expect(deleted.said).not.toContain('WARN jv-corrections');
  });

  // The one spawned run of the freshman flag: the script as the workflow starts it, with its exit code.
  it('has nothing to read in a build that does not cover the freshman level', () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-freshman-')), 'freshman.json');
    const r = runScript(
      'scripts/refresh/fetch-jv.ts',
      ['--level', 'freshman', '--fixtures', FIXTURES, '--out', out, '--fetched-at', '2026-10-05T19:00:00.000Z'],
      { env: { ...process.env, SCVAL_SPORT: 'field-hockey' } },
    );
    expect(r.status, r.output).toBe(0);
    expect(r.stdout).toContain('this build covers no freshman level');
    expect(() => readFileSync(out)).toThrow();
  });
});
