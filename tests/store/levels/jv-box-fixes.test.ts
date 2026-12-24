/**
 * What src/store/levels/jv.ts says of a JV box score entered under the wrong game (src/domain/corrections/box-scores.ts),
 * over a built file (SCVAL_JV), as volleyball, the sport with a JV entry: it is off its game, and the lookup the game page
 * asks says the stats entered are another game's, not that none were. What an entry does is
 * tests/domain/players/box-score-fixes.test.ts's.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { JvTeam } from '../../../src/domain/levels/level-file-schema';
import type { BoxScore } from '../../../src/domain/players/player-stats-schema';

const READ_AT = '2026-12-01T00:00:00.000Z';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-'));
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  rmSync(dir, { recursive: true, force: true });
});

it('a JV box score that is other games’ is off its game, and the lookup says so of that game alone', async () => {
  const { BOX_SCORE_FIXES } = await import('../../../src/domain/corrections/box-scores');
  const fix = BOX_SCORE_FIXES.find((f) => f.level === 'jv' && 'includes' in f)! as (typeof BOX_SCORE_FIXES)[number] & { includes: readonly string[] };
  const box = (contestId: string, kills: number, rowKey: string): BoxScore => ({
    contestId, rowKey, tracked: { field: ['kills'], goalkeeping: [] }, warnings: [],
    players: [{ name: 'Player One', jersey: '1', field: { kills }, goalkeeping: null }],
  });
  const boxScores = [...fix.includes.map((id, i) => box(id, i + 1, `k-${i}`)), box(fix.contestId, fix.includes.reduce((n, _, i) => n + i + 1, 0), fix.rowKey)];

  const { TEAMS } = await import('../../../src/catalog/teams/teams');
  const { countJv } = await import('../../../src/domain/levels/level-file-schema');
  const { JV_SPORT_SEASON_ID, SEASON_YEAR } = await import('../../../src/catalog/sports/current-season');
  const none = { status: 'pending' as const, rowCount: null, fetchedAt: null, error: null };
  const teams = TEAMS.map((t): JvTeam => ({
    slug: t.slug, teamId: t.id, name: t.name, maxprepsScheduleUrl: null, sbliveUrl: null, maxpreps: none, sblive: { ...none, status: 'unavailable' },
    ...(t.slug === fix.team ? { stats: { status: 'ok', rowCount: boxScores.length, fetchedAt: READ_AT, error: null }, boxScores } : {}),
  }));
  const at = path.join(dir, 'jv.json');
  writeFileSync(at, JSON.stringify({ season: SEASON_YEAR, fetchedAt: READ_AT, sportSeasonId: JV_SPORT_SEASON_ID, source: { builtBy: 'test', notes: [] }, teams, games: [], sblive: [], counts: countJv(teams, [], []) }));
  vi.stubEnv('SCVAL_JV', at);

  const { getJvGameStatsEntry } = await import('../../../src/store/levels/jv');
  expect(getJvGameStatsEntry(fix.contestId, fix.team)).toEqual({ box: undefined, unread: false, misfiled: true, credits: [] });
  expect(getJvGameStatsEntry(fix.includes[0], fix.team).box?.players).toHaveLength(1);
  expect(getJvGameStatsEntry('no-such-contest', fix.team)).toEqual({ box: undefined, unread: false, credits: [] });
}, 120_000);
