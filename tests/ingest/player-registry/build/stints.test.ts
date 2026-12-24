/**
 * What a stint shows (src/ingest/player-registry/build/stints.ts, and the level a row counts at in draft-players.ts): which source
 * each field is read from, and what is a conflict.
 */

import { describe, expect, it } from 'vitest';

import { positionCodes } from '../../../../src/ingest/player-registry/build/stints';
import { build, row, stat } from '../../../support/registry-rows';

describe('what a stint shows', () => {
  it('positionCodes reads words and codes as the same thing', () => {
    expect([...positionCodes(['Midfield/Defense'])].sort()).toEqual(['D', 'M']);
    expect([...positionCodes(['F', 'M'])].sort()).toEqual(['F', 'M']);
    expect([...positionCodes(['Goalkeeper'])]).toEqual(['G']);
  });

  it('fields come from the first source to state them, and every other statement is a conflict', () => {
    const file = build([
      {
        ...row({ name: 'Kai Lowe', careerIds: ['c1'], obs: { jersey: '6', positions: ['F'], athleteId: 'a1' } }),
        observations: [
          { src: 'maxpreps-roster', name: 'Kai Lowe', jersey: '6', positions: ['F'], athleteId: 'a1' },
          { src: 'enrichment', name: 'Kailani Lowe' },
          { src: 'enrichment', kind: 'school-site', url: 'https://s.test/r', grade: 11 },
          { src: 'enrichment', kind: 'news', url: 'https://n.test/a', jersey: '4', rejected: true },
          { src: 'enrichment', kind: 'school-site', url: 'https://s.test/r', positions: ['Forward/Midfield'] },
        ],
      },
      { ...row({ name: 'K. Lowe', careerIds: ['c1'] }), softLevel: true, nameKeys: [], observations: [{ src: 'maxpreps-stats', name: 'K. Lowe', jersey: '16' }] },
    ]);
    const [p] = file.players;
    // The stint shows its best source's spelling; the player, her official name (Kai is a short form).
    expect(p.names).toEqual(['Kailani Lowe', 'Kai Lowe']);
    expect(p.aliases).toEqual([{ name: 'Kai Lowe', kind: 'nickname' }]);
    const [s] = p.stints;
    expect(s).toMatchObject({ name: 'Kai Lowe', grade: 11, jersey: '6', positions: ['F'], captain: false });
    expect(s.conflicts).toEqual([
      { field: 'jersey', kept: '6', other: '4', src: 'enrichment', kind: 'news', url: 'https://n.test/a' },
      { field: 'jersey', kept: '6', other: '16', src: 'maxpreps-stats' },
    ]);
  });

  it('a rejected statement never decides a field or a class year', () => {
    const file = build([
      {
        ...row({ name: 'Lea Voss', careerIds: ['c1'] }),
        observations: [
          { src: 'maxpreps-roster', name: 'Lea Voss' },
          { src: 'enrichment', kind: 'school-site', url: 'https://s.test/1', grade: 10, rejected: true },
          { src: 'enrichment', kind: 'news', url: 'https://n.test/1', grade: 11, rejected: true },
        ],
      },
    ]);
    const [p] = file.players;
    expect(p.stints[0].grade).toBeNull();
    expect(p.classOf).toBeNull();
    expect(p.stints[0].conflicts.map((c) => `${c.kept} ${c.other}`)).toEqual(['null 10', 'null 11']);
    expect(p.classOfConflicts.map((c) => c.classOf)).toEqual([2029, 2028]);
  });

  it('a rejected statement that says what the stint shows is not a conflict', () => {
    const file = build([
      { ...row({ name: 'Una Hale', careerIds: ['c1'] }), observations: [{ src: 'maxpreps-roster', name: 'Una Hale', grade: 10 }, { src: 'enrichment', kind: 'news', url: 'https://n.test', grade: 10, rejected: true }] },
    ]);
    expect(file.players[0].stints[0].conflicts).toEqual([]);
    expect([...positionCodes(['Center Mid', 'CAM', 'Point Guard', 'Right Wing', 'Left Back', 'MF', 'LW'])].sort()).toEqual(['D', 'F', 'G', 'M']);
  });

  it('a stat sheet line follows the player to her only squad', () => {
    const file = build([
      row({ name: 'Mae Tran', careerIds: ['c1'], level: 'jv', observations: [{ src: 'maxpreps-roster', name: 'Mae Tran' }] }),
      { ...row({ name: 'M. Tran', careerIds: ['c1'] }), softLevel: true, nameKeys: [], observations: [{ src: 'maxpreps-stats', name: 'M. Tran', jersey: '3' }] },
    ]);
    expect(file.players[0].stints.map((s) => `${s.level} ${s.name} ${s.jersey}`)).toEqual(['jv Mae Tran 3']);
  });

  it('a varsity stat line stays on varsity when the player\'s only other row is a JV award', () => {
    const file = build([
      stat('Rocco Lane', 'c1', { season: '25-26' }, { jersey: '32' }),
      row({ name: 'Rocco Lane', season: '25-26', level: 'jv', observations: [{ src: 'all-league', name: 'Rocco Lane', grade: 10, award: 'firstTeam' }] }),
    ]);
    expect(file.players[0].stints.map((s) => `${s.level} ${s.observations.map((o) => o.src).join('+')}`)).toEqual(['varsity maxpreps-stats', 'jv all-league']);
  });

  it('a freshman team is its own level, and a stat line follows the highest squad a player is listed on', () => {
    const file = build([
      row({ name: 'Ty Boone', careerIds: ['c1'], sport: 'basketball', level: 'freshman', observations: [{ src: 'school-jv-roster', name: 'Ty Boone', grade: 9, jersey: '11' }] }),
      row({ name: 'Ty Boone', careerIds: ['c1'], sport: 'basketball', level: 'jv', obs: { grade: 9, jersey: '30' } }),
      { ...row({ name: 'T. Boone', careerIds: ['c1'], sport: 'basketball' }), softLevel: true, nameKeys: [], observations: [{ src: 'maxpreps-stats', name: 'T. Boone', jersey: '30' }] },
    ]);
    expect(file.players).toHaveLength(1);
    expect(file.players[0].stints.map((s) => `${s.level} ${s.jersey} ${s.observations.length}`)).toEqual(['jv 30 2', 'freshman 11 1']);
    expect(file.players[0].stints.flatMap((s) => s.conflicts)).toEqual([]);
  });
});
