/**
 * The percentages worked out from a season's totals (src/domain/players/stat-rates.ts): never of counts that cannot go
 * together, and only over the games whose coach entered attempts. Basketball's and volleyball's lines are built here by
 * their own keys, which these functions take as they come. The tables that print them are basketball-stats.test.ts's
 * and tests/catalog/sports/volleyball.test.ts's.
 */
import { describe, expect, it } from 'vitest';

import type { PlayerStatLine, TeamPlayerStats } from '../../../src/domain/players/player-stats-schema';
import { ATTACKS, THREE_POINTERS, hittingPercent, overAttemptedGames, shootingPercent } from '../../../src/domain/players/stat-rates';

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

  it('counts a game some teammate has attempts in, and one with no makes, as it is', () => {
    const t = team([ana, bea], [
      box(['Ana', '1', { threePointsMade: 7 }], ['Bea', '2', { threePointsMade: 1, threePointAttempts: 4 }]),
      box(['Ana', '1', { points: 2 }]),
    ]);
    expect(overAttemptedGames(ana, t, THREE_POINTERS)).toMatchObject({ threePointsMade: 7 });
  });

  it('takes a hitting percentage’s kills and errors together', () => {
    const cai = player('Cai', '3', { kills: 10, attackErrors: 4, attackAttempts: 12 });
    const t = team([cai], [box(['Cai', '3', { kills: 6, attackErrors: 0, attackAttempts: 12 }]), box(['Cai', '3', { kills: 4, attackErrors: 4 }])]);
    expect(overAttemptedGames(cai, t, ATTACKS)).toMatchObject({ kills: 6, attackErrors: 0, attackAttempts: 12 });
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
