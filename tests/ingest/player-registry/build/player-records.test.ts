/**
 * The name a player is shown by (src/ingest/player-registry/build/player-records.ts), and what a person decides about it.
 */

import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../../src/ingest/player-registry/build/build-registry';
import type { PlayerIdentity } from '../../../../src/ingest/player-registry/registry-schema';
import type { RosterDrift } from '../../../../src/domain/players/roster-drift';
import { NO_IDENTITY, build, named, row, stat } from '../../../support/registry-rows';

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

  it('a player whose rows give only her initial keeps the name she had, unless it could not be hers', () => {
    const before = build([
      row({
        name: 'Maddie Mejia Palacios',
        lastName: 'Mejia Palacios',
        careerIds: ['c1'],
        observations: [{ src: 'maxpreps-roster', name: 'Maddie Mejia Palacios' }, { src: 'enrichment', name: 'Madeleine Mejia Palacios' }],
      }),
    ]);
    const { name, nameParts, names, aliases } = before.players[0];
    expect([name, nameParts.last, aliases]).toEqual(['Madeleine Mejia Palacios', 'Mejia Palacios', [{ name: 'Maddie Mejia Palacios', kind: 'nickname' }]]);
    for (const short of ['M. Mejia Palacios', 'M. Mejia', 'M.Mejia-Palacios']) {
      const after = build([stat(short, 'c1')], { previous: before });
      expect(after.players).toHaveLength(1);
      expect(after.players[0]).toMatchObject({ id: before.players[0].id, name, nameParts, names, aliases });
      // Her stint says what the sheet does.
      expect(after.players[0].stints[0].name).toBe(short);
      expect(build([stat(short, 'c1')], { previous: after })).toEqual(after);
    }
    for (const another of ['A. Mejia Palacios', 'M. Reed', 'M. Acios']) {
      expect(build([stat(another, 'c1')], { previous: before }).players.map((p) => p.names)).toEqual([[another]]);
    }
  });

  it('an initial is never the name of a player a source names in full', () => {
    const file = build([stat('Ada May Stone', 'c1', { season: '25-26' }), stat('A. Stone', 'c1')]);
    expect(file.players.map((p) => p.names)).toEqual([['Ada May Stone']]);
  });

  it('a decided name holds for a player whose rows give only her initial', () => {
    const decide = (names: PlayerIdentity['names']) => ({ ...NO_IDENTITY, names });
    const official = decide([{ sport: 'field-hockey', team: 'alpha', name: 'Ada Stone', official: 'Adeline Stone', basis: 'her school' }]);
    const onRoster = [row({ name: 'Ada Stone', careerIds: ['c1'] })];
    const onSheet = { built: [{ sport: 'field-hockey' as const, season: '26-27' }], sightings: [stat('A. Stone', 'c1')], builtBy: 'test' };
    // Decided before the roster dropped her, or after.
    for (const previous of [build(onRoster, { identity: official }), build(onRoster)]) {
      const drift: RosterDrift[] = [];
      const after = buildRegistry({ ...onSheet, previous, identity: official }, { onDrift: (d) => drift.push(d) });
      expect(after.players[0]).toMatchObject({ name: 'Adeline Stone', names: ['Adeline Stone', 'Ada Stone'] });
      expect(drift).toEqual([]);
      expect(buildRegistry({ ...onSheet, previous: after, identity: official })).toEqual(after);
    }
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

  it('a decided name follows a player entered again under a new career, and still names one listed player only', () => {
    const identity: PlayerIdentity = { ...NO_IDENTITY, names: [{ sport: 'field-hockey', team: 'alpha', name: 'Ada Stone', official: 'Adaline Stone', basis: 'b' }] };
    const entered = (careerId: string, grade: number) => row({ name: 'Ada Stone', careerIds: [careerId], obs: { grade, athleteId: `a-${careerId}` } });
    const before = build([entered('c1', 11)], { identity });
    const after = build([entered('c9', 11)], { identity, previous: before });
    expect(after.players.map((p) => [p.name, p.stints.map((s) => s.gone ?? false)]).sort()).toEqual([['Adaline Stone', [false]], ['Adaline Stone', [true]]]);
    expect(build([entered('c9', 11)], { identity, previous: after })).toEqual(after);
    expect(() => build([entered('c1', 12), entered('c9', 9)], { identity })).toThrow(/fits 2 players/);
    // The record left behind may still have last season's list, under a name the entry does not give.
    const lastSeason = row({ name: 'Adaline (Ada) Stone', careerIds: ['c1'], season: '25-26', obs: { grade: 10 } });
    const both = build([lastSeason, entered('c9', 11)], { identity, previous: build([lastSeason, entered('c1', 11)], { identity }) });
    expect(both.players.flatMap((p) => p.stints.map((s) => [s.season, s.name, s.gone ?? false])).sort()).toEqual([
      ['25-26', 'Adaline (Ada) Stone', false],
      ['26-27', 'Ada Stone', false],
      ['26-27', 'Ada Stone', true],
    ]);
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
