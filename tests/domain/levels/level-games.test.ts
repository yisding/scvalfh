/**
 * src/domain/levels/level-games.ts: the questions a level's pages ask of its games, on games built here. What the
 * committed JV and freshman files answer is tests/store/levels/jv.test.ts' and freshman.test.ts'.
 */
import { describe, expect, it } from 'vitest';

import type { JvTeam } from '../../../src/domain/levels/level-file-schema';
import { levelGames } from '../../../src/domain/levels/level-games';
import { byDateThenId } from '../../../src/domain/games/game-order';
import type { TeamSlug } from '../../../src/model/ids';
import { game } from '../../support/game-builder';

const GAMES = [
  game({ home: 'los-gatos', away: 'santa-clara', date: '2026-10-01' }),
  game({ home: 'los-gatos', away: 'saratoga', date: '2026-10-05' }),
  game({ home: 'los-gatos', away: 'saratoga', date: '2026-10-05' }),
].sort(byDateThenId);
const TEAM = { slug: 'saratoga' } as JvTeam;
const at = (gamePath: string) => levelGames({ games: GAMES, teams: [TEAM], withheld: new Map([[GAMES[0].contestId, { score: 41 }]]), gamePath });

describe('a level\u2019s games', () => {
  const level = at('/jv/game');

  it('are listed in the order given, in a list of their own', () => {
    expect(level.all()).toEqual(GAMES);
    level.all().pop();
    expect(level.all()).toHaveLength(GAMES.length);
  });

  it('are found by school, by day and by contest id', () => {
    expect(level.ofTeam('saratoga' as TeamSlug)).toEqual(GAMES.slice(1));
    expect(level.on('2026-10-01')).toEqual([GAMES[0]]);
    expect(level.on('2026-10-02')).toEqual([]);
    expect(level.byId(GAMES[2].contestId)).toBe(GAMES[2]);
    expect(level.where((g) => g.away.slug === 'santa-clara')).toEqual([GAMES[0]]);
  });

  it('each have one address, numbered for the second of a same-day pair, under the level\u2019s own path', () => {
    expect(level.slugs()).toEqual(['2026-10-01-santa-clara-at-los-gatos', '2026-10-05-saratoga-at-los-gatos', '2026-10-05-saratoga-at-los-gatos-2']);
    for (const g of GAMES) expect(level.bySlug(level.slugOf(g.contestId)!)).toBe(g);
    expect(level.hrefOf(GAMES[1])).toBe('/jv/game/2026-10-05-saratoga-at-los-gatos');
    expect(at('/freshman/game').hrefOf(GAMES[1])).toBe('/freshman/game/2026-10-05-saratoga-at-los-gatos');
  });

  it('answer nothing for a game, a slug or a school that is not the level\u2019s', () => {
    expect(level.hrefOf({ contestId: 'not-listed' as (typeof GAMES)[number]['contestId'] })).toBeUndefined();
    expect(level.bySlug('2026-10-05-saratoga-at-los-gatos-3')).toBeUndefined();
    expect(level.team('los-gatos' as TeamSlug)).toBeUndefined();
    expect(level.team('saratoga' as TeamSlug)).toBe(TEAM);
  });

  it('carry a note only where their level final was withheld', () => {
    expect(level.levelScoreNote(GAMES[0])).toMatch(/^MaxPreps lists this game as a 41-41 final/);
    expect(level.levelScoreNote(GAMES[1])).toBeNull();
  });
});
