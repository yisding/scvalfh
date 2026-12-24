/**
 * The name a player is shown by (src/ingest/player-registry/build/player-records.ts), and what a person decides about it.
 */

import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../../src/ingest/player-registry/build/build-registry';
import type { PlayerIdentity } from '../../../../src/ingest/player-registry/registry-schema';
import type { RosterDrift } from '../../../../src/domain/players/roster-drift';
import { NO_IDENTITY, build, named, row } from '../../../support/registry-rows';

describe('official names', () => {
  it('a player is shown by her official name, and every other spelling says what it is', () => {
    const file = build([
      row({ name: 'Maddie Grimsley', careerIds: ['c1'], obs: { grade: 11 } }),
      { ...row({ name: 'Madeleine Grimsly', careerIds: ['c1'], season: '25-26' }), softLevel: true, observations: [{ src: 'maxpreps-stats', name: 'Madeleine Grimsly', grade: 10 }] },
      row({ name: 'Madeleine Grimsley', careerIds: ['c1'], level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Madeleine Grimsley' }] }),
    ]);
    const [p] = file.players;
    expect(p.name).toBe('Madeleine Grimsley');
    expect(p.aliases).toEqual([
      { name: 'Maddie Grimsley', kind: 'nickname' },
      { name: 'Madeleine Grimsly', kind: 'spelling' },
    ]);
    // A stint still shows what its own best source says.
    expect(p.stints.find((s) => s.level === 'varsity' && s.season === '26-27')?.name).toBe('Maddie Grimsley');
  });

  it('a person decides an official name and the names a player no longer goes by, and names one player only', () => {
    const rows = [
      {
        ...row({ name: 'Domingo Jhayde', careerIds: ['c1'] }),
        observations: [{ src: 'maxpreps-roster' as const, name: 'Domingo Jhayde' }, { src: 'enrichment' as const, name: 'Jhayde Domingo' }],
      },
    ];
    const decide = (names: PlayerIdentity['names']) => build(rows, { identity: { ...NO_IDENTITY, names } });
    const file = decide([{ sport: 'field-hockey', team: 'alpha', name: 'Domingo Jhayde', official: 'Jhayde Domingo', previous: ['Jhayde Cruz'], basis: 'swapped fields; a name change' }]);
    expect(file.players[0]).toMatchObject({
      name: 'Jhayde Domingo',
      names: ['Jhayde Domingo', 'Domingo Jhayde', 'Jhayde Cruz'],
      aliases: [{ name: 'Domingo Jhayde', kind: 'variant' }, { name: 'Jhayde Cruz', kind: 'previous' }],
    });
    // An entry that fits no player (the name left every source) is curation drift: left out and reported, not fatal.
    for (const e of [
      { sport: 'field-hockey' as const, team: 'alpha', name: 'Nobody Here', official: 'X Y', basis: 'b' },
      { sport: 'soccer' as const, team: 'alpha', name: 'Jhayde Domingo', official: 'X Y', basis: 'b' },
    ]) {
      const drift: RosterDrift[] = [];
      const out = buildRegistry({ previous: null, identity: { ...NO_IDENTITY, names: [e] }, built: [{ sport: 'field-hockey', season: '26-27' }], sightings: rows, builtBy: 'test' }, { onDrift: (d) => drift.push(d) });
      expect(drift.map((d) => d.what)).toEqual(['names gives the official name of a player no source lists under this name']);
      expect(out.players[0].name).not.toBe('X Y');
    }
    expect(() =>
      decide([
        { sport: 'field-hockey', team: 'alpha', name: 'Jhayde Domingo', official: 'Jhayde Domingo', basis: 'b' },
        { sport: 'field-hockey', team: 'alpha', name: 'Domingo Jhayde', previous: ['Jhayde Cruz'], basis: 'b' },
      ]),
    ).toThrow(/2 entries for one player/);
  });

  it('the name shown is the latest season\'s, and a stat sheet\'s only when no other source spells it', () => {
    const file = build([
      row({ name: "Nia D'Souza", careerIds: ['c1'] }),
      { ...row({ name: 'Nia D Souza', careerIds: ['c1'], season: '25-26' }), softLevel: true, observations: [{ src: 'maxpreps-stats', name: 'Nia D Souza', grade: 10 }] },
      { ...row({ name: 'Ola Berg', careerIds: ['c2'], season: '25-26' }), softLevel: true, observations: [{ src: 'maxpreps-stats', name: 'Ola Berg', grade: 12 }] },
    ]);
    expect(named(file, "Nia D'Souza")[0].names).toEqual(["Nia D'Souza"]);
    expect(named(file, 'Ola Berg')[0]).toMatchObject({ name: 'Ola Berg', classOf: 2026 });
  });
});
