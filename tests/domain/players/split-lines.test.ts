/**
 * A player MaxPreps holds two records of, and the roster one row, has one stat line (src/domain/players/split-lines.ts).
 * Built players: Ana is records `a1` (the roster row's own) and `a2`, which MaxPreps spells Anna.
 */
import { describe, expect, it } from 'vitest';

import { TeamPlayerStatsSchema } from '../../../src/domain/players/player-stats-schema';
import { withoutSplitLines } from '../../../src/domain/players/split-lines';
import { boxScore, statLine, teamStats } from '../../support/player-stats-builder';

const ANA = { key: 'ana', athleteId: 'a1' };
const BEA = { key: 'bea', athleteId: 'b1' };
const rowOf = (id: string) => ({ a1: ANA, a2: ANA, b1: BEA })[id];

const season = () =>
  teamStats({
    tracked: { field: ['gamesPlayed', 'goals', 'assists'], goalkeeping: [] },
    totals: { field: { gamesPlayed: 6, goals: 9, assists: 2 }, goalkeeping: {} },
    players: [
      statLine('Anna', '20', { gamesPlayed: 3, goals: 4 }, null, { athleteId: 'a2', careerId: 'c2' }),
      statLine('Bea', '2', { gamesPlayed: 6, goals: 3, assists: 2 }, null, { athleteId: 'b1', careerId: 'c3' }),
      statLine('Ana', '1', { gamesPlayed: 4, goals: 2, assists: 0 }, null, { athleteId: 'a1', careerId: 'c1' }),
    ],
    games: [
      boxScore('both', [
        { name: 'Anna', jersey: '20', field: { goals: 1 }, goalkeeping: null },
        { name: 'Bea', jersey: '2', field: { goals: 1, assists: 1 }, goalkeeping: null },
        { name: 'Ana', jersey: '1', field: { goals: 2, assists: 0 }, goalkeeping: null },
      ]),
      boxScore('one', [{ name: 'Anna', jersey: '20', field: { goals: 3 }, goalkeeping: null }]),
      boxScore('neither', [{ name: 'Bea', jersey: '2', field: { goals: 1, assists: 1 }, goalkeeping: null }]),
    ],
  });

describe('withoutSplitLines', () => {
  it('adds the two lines up under the roster row’s own record, a game both are in counted once', () => {
    const t = season();
    const stored = structuredClone(t);
    const after = withoutSplitLines(t, rowOf);
    expect(after.players).toEqual([
      t.players[1],
      // 3 + 4 games, less the one both records are in. Assists: one record tracks none, and the other's 0 is a 0.
      statLine('Ana', '1', { gamesPlayed: 6, goals: 6, assists: 0 }, null, { athleteId: 'a1', careerId: 'c1' }),
    ]);
    expect(after.totals).toBe(t.totals);
    expect(after.tracked).toBe(t.tracked);
    expect(TeamPlayerStatsSchema.safeParse(after).success).toBe(true);
    expect(t, 'the argument is not changed').toEqual(stored);
  });

  it('adds up the player’s lines in a box score that lists both, and names the line of one that lists one as the row does', () => {
    const t = season();
    const after = withoutSplitLines(t, rowOf);
    expect(after.games![0].players).toEqual([
      { name: 'Ana', jersey: '1', field: { goals: 3, assists: 0 }, goalkeeping: null },
      { name: 'Bea', jersey: '2', field: { goals: 1, assists: 1 }, goalkeeping: null },
    ]);
    expect(after.games![1].players).toEqual([{ name: 'Ana', jersey: '1', field: { goals: 3 }, goalkeeping: null }]);
    expect(after.games![2]).toBe(t.games![2]);
  });

  it('keeps the first line where neither record is the row’s own, and a stat neither tracks null', () => {
    const after = withoutSplitLines(season(), (id) => (id === 'b1' ? BEA : { key: 'ana', athleteId: 'a9' }));
    expect(after.players.map((p) => [p.careerId, p.field?.goals, p.field?.shots])).toEqual([['c2', 6, null], ['c3', 3, null]]);
  });

  it('is the same object where no two lines are one roster row’s', () => {
    const t = season();
    expect(withoutSplitLines(t, (id) => ({ key: id, athleteId: id }))).toBe(t);
    expect(withoutSplitLines(t, () => undefined)).toBe(t);
  });
});
