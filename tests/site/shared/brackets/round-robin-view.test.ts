/**
 * src/site/shared/brackets/round-robin-view.ts: a CCS division played as a round robin, on last season's boys basketball
 * Open Division (data/basketball/history-brackets-2025-26.json `roundRobins`: two pools of four, three games each,
 * then the pool winners' final). A basketball build's registry names the teams, so this file sets the switch before
 * importing anything that reads it.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../../src/model/game';
import { REPO } from '../../../support/helpers';

type View = typeof import('../../../../src/site/shared/brackets/round-robin-view');
interface StoredSide { teamId: string; name: string; score: number }
interface Stored { contestId: string; date: string; home: StoredSide; away: StoredSide }

const RIORDAN = 'ea81d3e5-b4ae-4673-afda-207b10865ffe';
let view: View;
let games: Stored[];
const input = (list: readonly Stored[]) =>
  list.map((g) => ({ ...g, winner: g.home.score > g.away.score ? ('home' as const) : ('away' as const), href: null }));

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.resetModules();
  view = await import('../../../../src/site/shared/brackets/round-robin-view');
  const file = JSON.parse(readFileSync(path.join(REPO, 'data/basketball/history-brackets-2025-26.json'), 'utf8'));
  games = file.published.roundRobins[0].games;
});

describe('last season’s Open Division', () => {
  it('is two pools of four and a final, each table ordered by record', () => {
    const v = view.roundRobinView({ event: 'ccs', name: 'Open Division', url: null, games: input(games) });
    expect(v).toMatchObject({ id: 'ccs-open-division-round-robin', name: 'CCS Open Division', meta: 'Round robin, 8 teams in two pools, then a final' });
    expect(v?.pools.map((p) => [p.name, p.rows.map((r) => `${r.name} ${view.recordWords(r)}`), p.games.length])).toEqual([
      ['Pool A', ['Riordan 3–0', 'King’s Academy 2–1', 'Bellarmine 1–2', 'Serra 0–3'], 6],
      ['Pool B', ['St. Ignatius 3–0', 'Mitty 2–1', 'M-A 1–2', 'Valley Christian 0–3'], 6],
    ]);
    expect(v?.pools[0].rows[0]).toMatchObject({ slug: 'riordan', difference: 19 + 31 + 23 });
    expect(v?.final).toMatchObject({
      dateLabel: 'Fri Feb 27',
      words: 'Riordan 73, St. Ignatius 51',
      champion: { slug: 'riordan', detail: 'Beat St. Ignatius 73-51 in the final' },
    });
  });

  it('has no final while the pools are still being played, and one pool has no name', () => {
    const early = view.roundRobinView({ event: 'ccs', name: 'Open Division', url: null, games: input(games.filter((g) => g.date <= '2026-02-23')) });
    expect(early?.final).toBeNull();
    expect(early?.pools).toHaveLength(2);
    // Part of the schedule only (the first day, then Bellarmine v Serra): the game joining two groups is a pool game.
    const partial = games.filter((g) => g.date === '2026-02-20' || g.contestId === '14b5e399-a856-4912-80af-fae8a652294e');
    const v = view.roundRobinView({ event: 'ccs', name: 'Open Division', url: null, games: input(partial) });
    expect(v?.final).toBeNull();
    expect(v?.pools.flatMap((p) => p.games).map((g) => g.key)).toContain('14b5e399-a856-4912-80af-fae8a652294e');
    const one = view.roundRobinView({ event: 'ccs', name: 'Open Division', url: null, games: input(games.filter((g) => g.date < '2026-02-27' && [g.home.teamId, g.away.teamId].includes(RIORDAN))) });
    expect(one?.pools.map((p) => p.name)).toEqual([null]);
    expect(view.roundRobinView({ event: 'ccs', name: 'Open Division', url: null, games: [] })).toBeNull();
  });
});

describe('a pool game in the snapshot', () => {
  it('is told by its MaxPreps bracket name, and gathered by division', () => {
    const game = (g: Stored, name: string | null): Game =>
      ({
        contestId: g.contestId, slug: `${g.date}-x`, dateKey: g.date, dateLocal: `${g.date}T19:00:00`, status: 'final',
        home: { teamId: g.home.teamId, score: g.home.score, result: g.home.score > g.away.score ? 'W' : 'L' },
        away: { teamId: g.away.teamId, score: g.away.score, result: g.away.score > g.home.score ? 'W' : 'L' },
        bracket: name === null ? null : { name },
      }) as unknown as Game;
    expect(view.poolDivisionName('Open Division - Pool Play')).toBe('Open Division');
    expect(view.isPoolGame(game(games[0], 'Open Division - Pool Play'))).toBe(true);
    expect(view.isPoolGame(game(games[0], 'Division I'))).toBe(false);
    expect(view.isPoolGame(game(games[0], null))).toBe(false);
    const drawn = view.ccsRoundRobins([...games.map((g) => game(g, 'Open Division - Pool Play')), game(games[0], 'Division I')], 'https://www.maxpreps.com/x.htm');
    expect(drawn.map((v) => [v.id, v.meta])).toEqual([['ccs-open-division-round-robin', 'Round robin, 8 teams in two pools, then a final']]);
    expect(drawn[0].final?.href).toMatch(/^\/game\//);
  });
});
