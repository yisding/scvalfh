/**
 * Class years (src/ingest/player-registry/build/class-years.ts): a grade read against its season, and the year most sources give.
 */

import { describe, expect, it } from 'vitest';

import { classOfFor } from '../../../../src/ingest/player-registry/build/class-years';
import { build, row, stat } from '../../../support/registry-rows';

describe('class years', () => {
  it('classOfFor reads a grade against its season', () => {
    expect(classOfFor('26-27', 12)).toBe(2027);
    expect(classOfFor('25-26', 11)).toBe(2027);
    expect(classOfFor('26-27', 9)).toBe(2030);
  });

  it('the class year is the one most sources give, and a tie goes to the latest season', () => {
    // A coach copied last year's grades into this year's roster: last year's two sources outvote it.
    const file = build([
      row({ name: 'Milo Grant', careerIds: ['c1'], obs: { grade: 9 } }),
      stat('Milo Grant', 'c1', { season: '25-26' }, { grade: 9 }),
      row({ name: 'Milo Grant', season: '25-26', observations: [{ src: 'all-league', name: 'Milo Grant', grade: 9, award: 'firstTeam' }] }),
    ]);
    expect(file.players).toHaveLength(1);
    expect(file.players[0].classOf).toBe(2029);
    expect(file.players[0].classOfConflicts).toEqual([{ classOf: 2030, season: '26-27', sport: 'field-hockey', team: 'alpha', level: 'varsity', src: 'maxpreps-roster' }]);
  });
});
