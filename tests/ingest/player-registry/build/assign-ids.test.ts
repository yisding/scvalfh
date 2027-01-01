/**
 * Which id each player has (src/ingest/player-registry/build/assign-ids.ts): an id stays with the person it named.
 */

import { describe, expect, it } from 'vitest';

import type { Sighting } from '../../../../src/ingest/player-registry/build/sightings';
import { PlayersFileSchema, identifierKey, type Observation, type Player, type PlayersFile } from '../../../../src/ingest/player-registry/registry-schema';
import { NO_IDENTITY, build, jv, named, rebuilt, row, stat } from '../../../support/registry-rows';

describe('ids', () => {
  const first = () =>
    build([
      row({ name: 'Pia Kent', careerIds: ['c1'], obs: { grade: 10 } }),
      row({ name: 'Rae Diaz', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Rae Diaz', grade: 9 }] }),
    ]);

  it('a build from nothing gives the same ids every time, whatever the order', () => {
    const a = first();
    const b = build([
      row({ name: 'Rae Diaz', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Rae Diaz', grade: 9 }] }),
      row({ name: 'Pia Kent', careerIds: ['c1'], obs: { grade: 10 } }),
    ]);
    expect(b).toEqual(a);
    expect(a.players.every((p) => /^p[0-9a-f]{10}$/.test(p.id))).toBe(true);
  });

  it('a player known by name keeps her id when a career id arrives', () => {
    const before = first();
    const rae = named(before, 'Rae Diaz')[0];
    const after = build(
      [
        row({ name: 'Pia Kent', careerIds: ['c1'], obs: { grade: 10 } }),
        row({ name: 'Rae Diaz', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Rae Diaz', grade: 9 }] }),
        row({ name: 'Rae Diaz', careerIds: ['c9'], level: 'jv', obs: { grade: 9 } }),
      ],
      { previous: before },
    );
    expect(named(after, 'Rae Diaz')).toHaveLength(1);
    expect(named(after, 'Rae Diaz')[0]).toMatchObject({ id: rae.id, formerIds: [] });
    expect(named(after, 'Rae Diaz')[0].identifiers).toEqual([{ kind: 'maxpreps-career', careerId: 'c9', careerProfileId: null }]);
    // And she keeps it on the build after that, now that only the career id is written down.
    const again = build(
      [row({ name: 'Pia Kent', careerIds: ['c1'] }), row({ name: 'Rae Diaz', careerIds: ['c9'], level: 'jv' })],
      { previous: after },
    );
    expect(named(again, 'Rae Diaz')[0].id).toBe(rae.id);
  });

  it('a rebuild of the same rows never moves an id', () => {
    // A career player, an all-league row that joins her, and a namesake kept apart for her class year.
    const rows = [
      row({ name: 'Sam Kim', careerIds: ['c1'], season: '25-26', obs: { grade: 10 } }),
      row({ name: 'Sam Kim', observations: [{ src: 'all-league', name: 'Sam Kim', grade: 11, award: 'firstTeam' }] }),
      jv('Sam Kim', { grade: 9 }),
    ];
    const [first, ...later] = rebuilt(rows);
    expect(first.players).toHaveLength(2);
    for (const again of later) expect(again).toEqual(first);
  });

  it('adding a sameAs keeps the id the name had, as a former id', () => {
    const rows = [row({ name: 'Elizabeth Smith', careerIds: ['c1'] }), jv('Liz Smyth')];
    const before = build(rows);
    const liz = named(before, 'Liz Smyth')[0];
    const after = build(rows, {
      previous: before,
      identity: { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'alpha', name: 'Liz Smyth', careerId: 'c1', basis: 'the owner says so' }] },
    });
    expect(after.players).toHaveLength(1);
    expect([after.players[0].id, ...after.players[0].formerIds]).toContain(liz.id);
  });

  it('a sameAs reaches the record of a row that was deleted and entered again, by the career or the name the lists have now', () => {
    const before = build([row({ name: 'Ann Lee', careerIds: ['c1'], obs: { jersey: '5' } })]);
    for (const [now, who] of [
      [row({ name: 'Ann Lee', careerIds: ['c2'], level: 'jv', obs: { jersey: '2' } }), { careerId: 'c2' }],
      [jv('Ann Lee', { jersey: '2' }), { isName: 'Ann Lee' }],
    ] as const) {
      expect(build([now], { previous: before }).players).toHaveLength(2);
      const identity = { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey' as const, team: 'alpha', name: 'Ann Lee', ...who, basis: 'one player' }] };
      const after = build([now], { previous: before, identity });
      expect(after.players.map((p) => p.id)).toEqual([before.players[0].id]);
      expect(after.players[0].stints.map((s) => [s.level, s.gone === true])).toEqual([['varsity', true], ['jv', false]]);
      expect(build([now], { previous: after, identity })).toEqual(after);
    }
  });

  it('a name-only player whose list row gives way to a MaxPreps row keeps her id', () => {
    const before = build([jv('Ann Lee')]);
    const after = build([row({ name: 'Ann Lee', careerIds: ['c9'], level: 'jv' })], { previous: before });
    expect(after.players).toHaveLength(1);
    expect(after.players[0].id).toBe(before.players[0].id);
  });

  it('two players found to be one keep one id, and the other becomes a former id', () => {
    const before = build([
      row({ name: 'Sol Reyes', careerIds: ['c1'], obs: { grade: 12 } }),
      row({ name: 'Sol Reyes', careerIds: ['c2'], obs: { grade: 9 } }),
    ]);
    expect(before.players).toHaveLength(2);
    const ids = before.players.map((p) => p.id).sort();
    const after = build(
      [row({ name: 'Sol Reyes', careerIds: ['c1'], obs: { grade: 12 } }), row({ name: 'Sol Reyes', careerIds: ['c2'], obs: { grade: 12 } })],
      { previous: before },
    );
    expect(after.players).toHaveLength(1);
    expect([after.players[0].id, ...after.players[0].formerIds].sort()).toEqual(ids);
    expect(PlayersFileSchema.safeParse(after).success).toBe(true);
  });

  it('the record with the most behind it keeps its id when two become one', () => {
    for (const name of ['Ana Ruiz', 'Bo Chen', 'Cat Diaz', 'Dee Evans', 'Eli Ford', 'Fay Gomez']) {
      const career = [
        row({ name, careerIds: ['c1'], season: '24-25', obs: { grade: 10 } }),
        row({ name, careerIds: ['c1'], season: '25-26', obs: { grade: 11 } }),
        row({ name, careerIds: ['c1'], obs: { grade: 12 } }),
      ];
      // A namesake three classes younger, kept apart…
      const before = build([...career, jv(name, { grade: 9 })]);
      expect(before.players).toHaveLength(2);
      const established = before.players.find((p) => p.stints.length === 3) as Player;
      // …until a person says the grade was a mistake.
      const after = build([...career, jv(name)], { previous: before });
      expect(after.players).toHaveLength(1);
      expect(after.players[0].id, name).toBe(established.id);
      expect(after.players[0].formerIds).toHaveLength(1);
    }
  });

  it('a merge undone gives each player back the id she had', () => {
    const apart = [row({ name: 'Sol Reyes', careerIds: ['c1'], obs: { grade: 12 } }), row({ name: 'Sol Reyes', careerIds: ['c2'], obs: { grade: 9 } })];
    const together = [row({ name: 'Sol Reyes', careerIds: ['c1'], obs: { grade: 12 } }), row({ name: 'Sol Reyes', careerIds: ['c2'], obs: { grade: 12 } })];
    const b0 = build(apart);
    const b1 = build(together, { previous: b0 });
    const b2 = build(apart, { previous: b1 });
    const b3 = build(together, { previous: b2 });
    const b4 = build(apart, { previous: b3 });
    const ids = (f: PlayersFile) => Object.fromEntries(f.players.map((p) => [p.identifiers.map(identifierKey).join('+'), [p.id, ...p.formerIds].join(',')]));
    expect(ids(b2)).toEqual(ids(b0));
    expect(ids(b4)).toEqual(ids(b0));
    expect(ids(b3)).toEqual(ids(b1));
  });

  it('an id never passes to another person with the career id', () => {
    const before = build([stat('Nicolas Finuliar', 'c1', { season: '25-26' }, { grade: 11 })]);
    const nicolas = before.players[0].id;
    const after = build([stat('Nicolas Finuliar', 'c1', { season: '25-26' }, { grade: 11 }), row({ name: 'Andrew Duong', careerIds: ['c1'], obs: { grade: 12 } })], { previous: before });
    expect(named(after, 'Nicolas Finuliar')[0].id).toBe(nicolas);
    expect(named(after, 'Andrew Duong')[0]).toMatchObject({ formerIds: [] });
    expect(named(after, 'Andrew Duong')[0].id).not.toBe(nicolas);
    // Even when last year's row is gone from the sources and only the registry remembers it.
    const later = build([row({ name: 'Andrew Duong', careerIds: ['c1'], obs: { grade: 12 } })], { previous: before });
    expect(named(later, 'Andrew Duong')[0].id).not.toBe(nicolas);
    expect(named(later, 'Nicolas Finuliar')[0]).toMatchObject({ id: nicolas, identifiers: [{ kind: 'name', sport: 'field-hockey', team: 'alpha', name: 'nicolasfinuliar' }] });
  });

  describe('a player whose row has a career id nobody had', () => {
    const page: Observation = { src: 'enrichment', kind: 'school-site', url: 'https://school.example/roster', positions: ['Goalkeeper'] };
    /** A MaxPreps row, with the overlay's statement about it where there is one. */
    const entered = (name: string, careerId: string, athleteId: string, grade: number, about: Observation[] = [page]) =>
      row({ name, careerIds: [careerId], observations: [{ src: 'maxpreps-roster', name, athleteId, grade }, ...about] });
    const before = build([entered('Ada Stone', 'c1', 'a1', 11), entered('Uma Hale', 'c2', 'a2', 10)]);
    const [ada, uma] = [named(before, 'Ada Stone')[0].id, named(before, 'Uma Hale')[0].id];
    const idsNow = (rows: Sighting[], over: Parameters<typeof build>[1] = {}) => {
      const after = build([...rows, entered('Uma Hale', 'c2', 'a2', 10)], { previous: before, ...over });
      expect(build([...rows, entered('Uma Hale', 'c2', 'a2', 10)], { ...over, previous: after })).toEqual(after);
      return after.players.map((p) => [p.name, p.id, p.stints.map((s) => s.gone ?? false)]).sort();
    };

    it('keeps her id when the coach entered her again and the overlay’s record about her followed her', () => {
      expect(idsNow([entered('Ada Stone', 'c9', 'a9', 11)])).toEqual([['Ada Stone', ada, [false]], ['Uma Hale', uma, [false]]]);
    });

    it('keeps it when MaxPreps moved the row itself to another career, and takes in the player that career was', () => {
      expect(idsNow([entered('Ada Stone', 'c9', 'a1', 11, [])])).toEqual([['Ada Stone', ada, [false]], ['Uma Hale', uma, [false]]]);
      // The career was hers in another sport: two records of one person.
      const onSoccer = row({ name: 'Ada Stone', careerIds: ['c5'], sport: 'soccer' });
      const two = build([entered('Ada Stone', 'c1', 'a1', 11, []), onSoccer]);
      expect(two.players).toHaveLength(2);
      const one = build([entered('Ada Stone', 'c5', 'a1', 11, []), onSoccer], { previous: two });
      expect(one.players).toHaveLength(1);
      expect([one.players[0].id, ...one.players[0].formerIds].sort()).toEqual(two.players.map((p) => p.id).sort());
    });

    it('never passes it to a teammate the overlay says the same of, nor to a namesake of another class', () => {
      const kept = ['Ada Stone', ada, [true]];
      const [bea, , ...others] = idsNow([entered('Bea Lund', 'c9', 'a9', 11)]);
      expect([bea, ...others]).toEqual([kept, ['Uma Hale', uma, [false]]]);
      const namesakes = idsNow([entered('Ada Stone', 'c9', 'a9', 9)]);
      expect(namesakes).toHaveLength(3);
      expect(namesakes).toContainEqual(kept);
    });

    it('never passes it to a namesake of another class who takes over a list row with no grade', () => {
      const listed = row({ name: 'Ada Stone', observations: [{ src: 'school-roster', name: 'Ada Stone' }] });
      const senior = build([entered('Ada Stone', 'c1', 'a1', 12, []), listed]);
      expect(senior.players).toHaveLength(1);
      const after = build([entered('Ada Stone', 'c9', 'a9', 9, []), listed], { previous: senior });
      const freshman = after.players.find((p) => p.identifiers.some((i) => identifierKey(i) === 'mp:c9')) as Player;
      expect([freshman.id, ...freshman.formerIds]).not.toContain(senior.players[0].id);
    });
  });

  it('a first and last name swapped on the same row keep their id, and leave no second player', () => {
    // MaxPreps had "Decker Alina"; src/domain/names/confirmed-spellings.ts NAME_SPELLINGS swaps the row's names (2026-11-26).
    const before = build([row({ name: 'Decker Alina', careerIds: ['c1'], obs: { grade: 12 } })]);
    const after = build([row({ name: 'Alina Decker', careerIds: ['c1'], obs: { grade: 12 } })], { previous: before });
    expect(after.players).toHaveLength(1);
    expect(after.players[0]).toMatchObject({ id: before.players[0].id, name: 'Alina Decker', formerIds: [] });
    expect(after.players[0].stints.some((st) => st.gone)).toBe(false);
    // One career's rows in two seasons, one with the names each way round, are one player, not a career with two names.
    const both = build([
      row({ name: 'Decker Alina', careerIds: ['c1'], season: '25-26', obs: { grade: 11 } }),
      row({ name: 'Alina Decker', careerIds: ['c1'], obs: { grade: 12 } }),
    ]);
    expect(both.players).toHaveLength(1);
    expect(both.review.filter((r) => r.kind === 'career-two-names')).toEqual([]);
    // And a carried season under the old order stays with the player the fresh row is.
    const carried = build([row({ name: 'Alina Decker', careerIds: ['c1'], obs: { grade: 12 } })], { previous: both, built: [{ sport: 'field-hockey', season: '26-27' }] });
    expect(carried.players).toHaveLength(1);
    expect(carried.players[0].id).toBe(both.players[0].id);
    expect(carried.players[0].stints.map((st) => st.season)).toEqual(['25-26', '26-27']);
    // Other words are another person still: the guard above holds.
    const other = build([row({ name: 'Alina Becker', careerIds: ['c1'], obs: { grade: 12 } })], { previous: before });
    expect(named(other, 'Alina Becker')[0].id).not.toBe(before.players[0].id);
  });
});
