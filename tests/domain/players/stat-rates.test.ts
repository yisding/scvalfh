/**
 * The percentages worked out from a season's totals (src/domain/players/stat-rates.ts): never of counts that cannot go
 * together, and only over the games both were entered for; and the games a per-game rate is over. Basketball's and
 * volleyball's lines are built here by their own keys, which these functions take as they come. The tables that print
 * them are basketball-stats.test.ts's and tests/catalog/sports/volleyball.test.ts's.
 */
import { describe, expect, it } from 'vitest';

import type { PlayerStatLine, TeamPlayerStats } from '../../../src/domain/players/player-stats-schema';
import { ATTACKS, THREE_POINTERS, hittingPercent, overAttemptedGames, overCountedGames, shootingPercent } from '../../../src/domain/players/stat-rates';

const player = (fullName: string, jersey: string, field: Record<string, number | null>) => ({ fullName, jersey, field }) as unknown as PlayerStatLine;
const box = (...players: Array<[string, string, Record<string, number>]>) => ({ players: players.map(([name, jersey, field]) => ({ name, jersey, field, goalkeeping: null })) });
const team = (players: PlayerStatLine[], games: Array<ReturnType<typeof box>>) => ({ players, games }) as unknown as Pick<TeamPlayerStats, 'players' | 'games'>;

describe('a percentage', () => {
  it('is none where more was made than attempted', () => {
    expect(shootingPercent(3, 3)).toBe(100);
    expect(shootingPercent(4, 3)).toBeNull();
    expect(hittingPercent(2, 1, 3)).toBeCloseTo(1 / 3);
    // Five attempts at least, by the kills and errors.
    expect(hittingPercent(3, 2, 4)).toBeNull();
  });
});

describe('overAttemptedGames', () => {
  const ana = player('Ana', '1', { threePointsMade: 7, threePointAttempts: 8, points: 30 });
  const bea = player('Bea', '2', { threePointsMade: 1, threePointAttempts: 4 });

  it('leaves out the makes of a game nobody has attempts in, the player’s own', () => {
    const t = team([ana, bea], [
      box(['Ana', '1', { threePointsMade: 3, threePointAttempts: 8 }], ['Bea', '2', { threePointsMade: 0, threePointAttempts: 4 }]),
      box(['Ana', '1', { threePointsMade: 4 }], ['Bea', '2', { threePointsMade: 1, threePointAttempts: 0 }]),
    ]);
    expect(overAttemptedGames(ana, t, THREE_POINTERS)).toEqual({ threePointsMade: 3, threePointAttempts: 8, points: 30 });
    expect(overAttemptedGames(bea, t, THREE_POINTERS)).toMatchObject({ threePointsMade: 0, threePointAttempts: 4 });
    expect(ana.field, 'the line is not changed').toMatchObject({ threePointsMade: 7 });
  });

  it('leaves out a game only the player has no attempts in, and counts the teammate who has', () => {
    const t = team([ana, bea], [
      box(['Ana', '1', { threePointsMade: 3, threePointAttempts: 8 }]),
      box(['Ana', '1', { threePointsMade: 4 }], ['Bea', '2', { threePointsMade: 1, threePointAttempts: 4 }]),
      box(['Ana', '1', { points: 2 }]),
    ]);
    expect(overAttemptedGames(ana, t, THREE_POINTERS)).toMatchObject({ threePointsMade: 3, threePointAttempts: 8 });
    expect(overAttemptedGames(bea, t, THREE_POINTERS)).toMatchObject({ threePointsMade: 1, threePointAttempts: 4 });
  });

  it('leaves out all of a game with more made than attempted, the attempts it has too', () => {
    const t = team([ana], [box(['Ana', '1', { threePointsMade: 4, threePointAttempts: 3 }]), box(['Ana', '1', { threePointsMade: 3, threePointAttempts: 5 }])]);
    expect(overAttemptedGames(ana, t, THREE_POINTERS)).toMatchObject({ threePointsMade: 3, threePointAttempts: 5 });
  });

  it('takes what no box score has for one more game, and gives no count where that has more made than attempted', () => {
    const season = (made: number, attempts: number, ...games: Array<ReturnType<typeof box>>) => {
      const p = player('Ana', '1', { threePointsMade: made, threePointAttempts: attempts });
      const line = overAttemptedGames(p, team([p], games), THREE_POINTERS);
      return [line.threePointsMade, line.threePointAttempts];
    };
    const both = box(['Ana', '1', { threePointsMade: 3, threePointAttempts: 7 }]);
    const makesAlone = box(['Ana', '1', { threePointsMade: 2 }]);
    expect(season(9, 7, both, makesAlone), 'four makes more, of no attempt').toEqual([null, 7]);
    expect(season(9, 12, both, makesAlone), 'four of five more').toEqual([7, 12]);
    expect(season(5, 3), 'no box score at all').toEqual([null, 3]);
    expect(season(3, 5)).toEqual([3, 5]);
  });

  it('takes a hitting percentage’s kills and errors together', () => {
    const cai = player('Cai', '3', { kills: 10, attackErrors: 4, attackAttempts: 12 });
    const t = team([cai], [box(['Cai', '3', { kills: 6, attackErrors: 0, attackAttempts: 12 }]), box(['Cai', '3', { kills: 4, attackErrors: 4 }])]);
    expect(overAttemptedGames(cai, t, ATTACKS)).toMatchObject({ kills: 6, attackErrors: 0, attackAttempts: 12 });
    const short = team([cai], [box(['Cai', '3', { kills: 10, attackErrors: 0, attackAttempts: 12 }])]);
    expect(overAttemptedGames(cai, short, ATTACKS), 'four errors of no attempt').toMatchObject({ kills: null, attackErrors: null });
  });

  it('gives no count where the season holds less than those games, and leaves an untracked one null', () => {
    const short = player('Ana', '1', { threePointsMade: 2, threePointAttempts: 8 });
    expect(overAttemptedGames(short, team([short], [box(['Ana', '1', { threePointsMade: 4 }])]), THREE_POINTERS).threePointsMade).toBeNull();
    const none = player('Ana', '1', { threePointsMade: null, threePointAttempts: null });
    expect(overAttemptedGames(none, team([none], [box(['Ana', '1', { threePointsMade: 4 }])]), THREE_POINTERS).threePointsMade).toBeNull();
  });

  it('tells two players of one name apart by number', () => {
    const other = player('Ana', '9', { threePointsMade: 5, threePointAttempts: 5 });
    const t = team([ana, other], [box(['Ana', '1', { threePointsMade: 4 }], ['Ana', '9', { threePointsMade: 1 }])]);
    expect(overAttemptedGames(ana, t, THREE_POINTERS).threePointsMade).toBe(3);
    expect(overAttemptedGames(other, t, THREE_POINTERS).threePointsMade).toBe(4);
  });
});

describe('overCountedGames', () => {
  const ana = player('Ana', '1', { gamesPlayed: 9, setsPlayed: 20, rebounds: 40, points: 90 });
  const bea = player('Bea', '2', { gamesPlayed: 5, rebounds: 4 });
  const uncounted = { ...box(['Ana', '1', { points: 10, setsPlayed: 3 }]), uncounted: ['rebounds'] };
  const t = team([ana, bea], [uncounted, box(['Ana', '1', { points: 8 }], ['Bea', '2', { rebounds: 4 }])]);

  it('leaves out of a rate the games whose count of the stat is off the season, for a player who was in them', () => {
    expect(overCountedGames(ana, t, 'rebounds', 'gamesPlayed')).toEqual({ ...ana.field, gamesPlayed: 8 });
    expect(overCountedGames(ana, t, 'rebounds', 'setsPlayed')).toMatchObject({ setsPlayed: 17, gamesPlayed: 9 });
    expect(overCountedGames(bea, t, 'rebounds', 'gamesPlayed')).toBe(bea.field);
  });

  it('is the season’s line for a stat every game counts, and for a player with no such count', () => {
    expect(overCountedGames(ana, t, 'points', 'gamesPlayed')).toBe(ana.field);
    const none = player('Ana', '1', { gamesPlayed: null, rebounds: 40 });
    expect(overCountedGames(none, team([none], [uncounted]), 'rebounds', 'gamesPlayed')).toBe(none.field);
  });
});
