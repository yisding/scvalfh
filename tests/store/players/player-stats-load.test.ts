/**
 * What src/store/players/player-stats.ts makes of the file as it loads it, over built files (SCVAL_PLAYER_STATS): the
 * corrections are applied, in the one order that is right, and the lookups the pages use say so. Each correction's own
 * rules are tests/domain/players/{duplicate-games,box-score-fixes,split-lines}.test.ts's.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BOX_SCORE_FIXES } from '../../../src/domain/corrections/box-scores';
import { LEDGER_VIEW } from '../../../src/domain/corrections/ledger';
import { TEAMS } from '../../../src/catalog/teams/teams';
import type { BoxScore, PlayerStatsFile, TeamPlayerStats } from '../../../src/domain/players/player-stats-schema';
import { countPlayerStats } from '../../../src/domain/players/player-stats-schema';
import type { Snapshot } from '../../../src/model/snapshot';
import { final2026SnapshotRaw, writeTempSnapshot } from '../../support/helpers';
import { boxScore, statLine, teamStats } from '../../support/player-stats-builder';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-stats-load-'));
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  rmSync(dir, { recursive: true, force: true });
});

/** The store over a file whose one team with stats is `team`. */
async function storeOver(team: TeamPlayerStats) {
  const teams = TEAMS.map((t): TeamPlayerStats => {
    const base = { slug: t.slug, teamId: t.id, name: t.name };
    return t.slug === team.slug ? { ...team, ...base } : { ...teamStats({ ...base, status: 'pending' }) };
  });
  const file: PlayerStatsFile = { season: '2026-27', fetchedAt: '2026-12-01T00:00:00.000Z', source: { id: 'maxpreps-api', builtBy: 'test', notes: [] }, teams, counts: countPlayerStats(teams) };
  const at = path.join(dir, 'player-stats.json');
  writeFileSync(at, JSON.stringify(file));
  vi.stubEnv('SCVAL_PLAYER_STATS', at);
  return import('../../../src/store/players/player-stats');
}

describe('a box score on a second row the ledger names', () => {
  const [second, kept] = Object.entries(LEDGER_VIEW.duplicates).find(([, id]) => LEDGER_VIEW.byContest.get(id)?.home === 'bonita')!;
  const slug = 'san-pasqual';
  const lines: BoxScore['players'] = [{ name: 'Player One', jersey: '1', field: { goals: 1, points: 2 }, goalkeeping: null }];
  const team = teamStats({
    slug, teamId: TEAMS.find((t) => t.slug === slug)!.id,
    tracked: { field: ['goals', 'points'], goalkeeping: [] },
    totals: { field: { goals: 1, points: 2 }, goalkeeping: {} },
    players: [statLine('Player One', '1', { goals: 1, points: 2 })],
    games: [boxScore(second, lines)],
  });

  it('stays on that row once MaxPreps no longer lists the game it repeats', async () => {
    const season = final2026SnapshotRaw() as Snapshot;
    const games = season.games.filter((g) => g.contestId !== second).map((g) => (g.contestId === kept ? { ...g, contestId: second, aliases: [second] } : g));
    vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot({ ...season, games }, 'stats-alone'));
    expect((await storeOver(team)).getTeamPlayerStats(slug)!.games!.map((g) => g.contestId)).toEqual([second]);
  });
});

describe('a box score entered under the wrong game', () => {
  const fix = BOX_SCORE_FIXES.find((f) => 'copyOf' in f)! as (typeof BOX_SCORE_FIXES)[number] & { copyOf: string };
  const lines: BoxScore['players'] = [{ name: 'Player One', jersey: '1', field: { goals: 1, points: 2 }, goalkeeping: null }];
  const team = (rowKey: string) =>
    teamStats({
      slug: fix.team, teamId: TEAMS.find((t) => t.slug === fix.team)!.id,
      tracked: { field: ['goals', 'points'], goalkeeping: [] },
      totals: { field: { goals: 2, points: 4 }, goalkeeping: {} },
      players: [statLine('Player One', '1', { goals: 2, points: 4 })],
      games: [boxScore(fix.copyOf, lines), { ...boxScore(fix.contestId, lines), rowKey }],
    });

  it('is off the season and off its game, which says why', async () => {
    const store = await storeOver(team(fix.rowKey));
    expect(store.getTeamPlayerStats(fix.team)).toMatchObject({ totals: { field: { goals: 1, points: 2 } }, players: [{ field: { goals: 1, points: 2 } }] });
    expect(store.getGameStatsEntry(fix.contestId, fix.team)).toEqual({ box: undefined, unread: false, misfiled: true, credits: [] });
    expect(store.getGameStatsEntry(fix.copyOf, fix.team).box?.players).toHaveLength(1);
  });

  it('is the game’s once the coach has entered it again', async () => {
    const store = await storeOver(team('entered-again'));
    expect(store.getTeamPlayerStats(fix.team)!.totals.field).toEqual({ goals: 2, points: 4 });
    expect(store.getGameStatsEntry(fix.contestId, fix.team)).toMatchObject({ box: { rowKey: 'entered-again' }, unread: false });
  });
});
