/**
 * What one name on one team joins (src/ingest/player-registry/build/link-names.ts), and what a person's `sameAs` joins beyond it
 * (link-careers.ts).
 */

import { describe, expect, it } from 'vitest';

import { nameKey } from '../../../../src/domain/names/name-compare';
import { identifierKey, type Player, type PlayerIdentity } from '../../../../src/ingest/player-registry/registry-schema';
import { NO_IDENTITY, build, named, row, stat } from '../../../support/registry-rows';

describe('who is who, by name and by decision', () => {
  it('a row with no id joins the one player of its team with that name', () => {
    const file = build([
      row({ name: "Bea O'Neil", careerIds: ['c1'], obs: { grade: 10 } }),
      row({ name: 'Bea ONeil', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Bea ONeil', grade: 10, jersey: '7' }] }),
    ]);
    expect(file.players).toHaveLength(1);
    expect(file.players[0].names).toEqual(["Bea O'Neil", 'Bea ONeil']);
    expect(file.players[0].identifiers).toEqual([{ kind: 'maxpreps-career', careerId: 'c1', careerProfileId: null }]);
    expect(file.review).toEqual([]);
  });

  it('a name never joins across teams or sports', () => {
    const file = build([
      row({ name: 'Cy Park', careerIds: ['c1'] }),
      row({ name: 'Cy Park', team: 'beta', observations: [{ src: 'school-jv-roster', name: 'Cy Park' }], level: 'jv' }),
      row({ name: 'Cy Park', sport: 'soccer', observations: [{ src: 'school-jv-roster', name: 'Cy Park' }], level: 'jv' }),
    ]);
    expect(file.players).toHaveLength(3);
    expect(file.counts.nameOnly).toBe(2);
  });

  it('a row with no id and no match is a player known by name, and its other rows join it', () => {
    const file = build([
      row({ name: 'Dee Ruiz', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Dee Ruiz', grade: 9 }] }),
      row({ name: 'Dee Ruiz', level: 'jv', observations: [{ src: 'profile', kind: 'hudl', url: 'https://www.hudl.com/profile/1', name: 'Dee Ruiz', classOf: 2030 }] }),
    ]);
    expect(file.players).toHaveLength(1);
    expect(file.players[0].identifiers).toEqual([{ kind: 'name', sport: 'field-hockey', team: 'alpha', name: 'deeruiz' }]);
    expect(file.players[0].classOf).toBe(2030);
    expect(file.players[0].stints[0].observations.map((o) => o.src)).toEqual(['school-jv-roster', 'profile']);
  });

  it('a name whose class year is two or more years off is kept apart and listed', () => {
    const file = build([
      row({ name: 'Eve Lund', careerIds: ['c1'], obs: { grade: 9 } }),
      row({ name: 'Eve Lund', season: '25-26', observations: [{ src: 'all-league', name: 'Eve Lund', grade: 12, award: 'firstTeam' }] }),
    ]);
    expect(file.players).toHaveLength(2);
    expect(file.review.map((r) => r.kind)).toEqual(['name-class-mismatch']);
    expect(file.review[0].players).toHaveLength(2);
  });

  it('a name one class year off joins, and the disagreement is a class-year conflict', () => {
    const file = build([
      row({ name: 'Fay Ito', careerIds: ['c1'], obs: { grade: 11 } }),
      row({ name: 'Fay Ito', season: '25-26', observations: [{ src: 'all-league', name: 'Fay Ito', grade: 11, award: 'secondTeam' }] }),
    ]);
    expect(file.players).toHaveLength(1);
    expect(file.players[0].classOf).toBe(2028);
    expect(file.players[0].classOfConflicts).toEqual([
      { classOf: 2027, season: '25-26', sport: 'field-hockey', team: 'alpha', level: 'varsity', src: 'all-league' },
    ]);
  });

  it('two careers under one name on one team are one player when their class years agree, and listed', () => {
    const file = build([
      row({ name: 'Gia Moss', careerIds: ['c1'], obs: { grade: 11, jersey: '15' } }),
      row({ name: 'Gia Moss', careerIds: ['c2'], obs: { grade: 11 } }),
    ]);
    expect(file.players).toHaveLength(1);
    expect(file.players[0].identifiers.map(identifierKey)).toEqual(['mp:c1', 'mp:c2']);
    expect(file.players[0].stints).toHaveLength(1);
    expect(file.players[0].stints[0].jersey).toBe('15');
    expect(file.review.map((r) => r.kind)).toEqual(['same-name-two-careers']);
  });

  it('two careers under one name stay apart when their class years contradict, or a person says so', () => {
    const rows = [
      row({ name: 'Hana Cho', careerIds: ['c1'], obs: { grade: 12 } }),
      row({ name: 'Hana Cho', careerIds: ['c2'], obs: { grade: 9 } }),
      row({ name: 'Ivy Roe', careerIds: ['c3'], obs: { grade: 10 } }),
      row({ name: 'Ivy Roe', careerIds: ['c4'], obs: { grade: 10 } }),
    ];
    const file = build(rows, {
      identity: { ...NO_IDENTITY, distinct: [{ sport: 'field-hockey', team: 'alpha', careerIds: ['c3', 'c4'], basis: 'twins, as it happens' }] },
    });
    expect(file.players).toHaveLength(4);
    expect(file.review.map((r) => r.kind)).toEqual(['same-name-two-careers']);
    expect(file.review[0].note).toMatch(/kept as two players/);
  });

  it('a bare name that fits two players of the team joins neither', () => {
    const file = build([
      row({ name: 'Hana Cho', careerIds: ['c1'], obs: { grade: 12 } }),
      row({ name: 'Hana Cho', careerIds: ['c2'], obs: { grade: 9 } }),
      row({ name: 'Hana Cho', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Hana Cho' }] }),
      // …but one whose class year fits only one of them joins her.
      row({ name: 'Hana Cho', level: 'jv', observations: [{ src: 'profile', kind: 'ncsa', url: 'https://x.test/1', name: 'Hana Cho', classOf: 2030 }] }),
    ]);
    expect(file.players).toHaveLength(3);
    expect(file.review.map((r) => r.kind).sort()).toEqual(['name-ambiguous', 'same-name-two-careers']);
    const freshman = file.players.find((p) => p.identifiers.some((i) => identifierKey(i) === 'mp:c2')) as Player;
    expect(freshman.stints.flatMap((s) => s.observations.map((o) => o.src))).toContain('profile');
  });

  it('a name with no Latin letter names nobody, and is never a reason to join', () => {
    const file = build([
      row({ name: '李明', careerIds: ['c1'], nameKeys: [nameKey('李明')], obs: { grade: 10 } }),
      row({ name: '王芳', careerIds: ['c2'], nameKeys: [nameKey('王芳')], obs: { grade: 10 } }),
      row({ name: '李明', careerIds: ['c3'], season: '25-26', obs: { grade: 9 } }),
      row({ name: '#12', nameKeys: [''], level: 'jv', observations: [{ src: 'school-jv-roster', name: '#12' }] }),
    ]);
    expect(file.players.map((p) => p.identifiers.map(identifierKey).join(',')).sort()).toEqual(['mp:c1', 'mp:c2', 'mp:c3']);
    expect(nameKey('Đỗ Minh')).toBe(nameKey('Do Minh'));
    expect(nameKey('Søren Łukasz')).toBe('sorenlukasz');
  });

  it('sameAs joins what a person has decided, to a career or to another name', () => {
    const rows = [
      row({ name: 'Gabrielle Moll', careerIds: ['c1'], obs: { grade: 11 } }),
      row({ name: 'Gabby Moll', season: '25-26', observations: [{ src: 'all-league', name: 'Gabby Moll', grade: 10, award: 'firstTeam' }] }),
      row({ name: 'Jo Marsh', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Jo Marsh' }] }),
      row({ name: 'Josephine Marsh', season: '25-26', level: 'jv', observations: [{ src: 'all-league', name: 'Josephine Marsh', award: 'firstTeam' }] }),
    ];
    const file = build(rows, {
      identity: {
        ...NO_IDENTITY,
        sameAs: [
          { sport: 'field-hockey', team: 'alpha', name: 'Gabby Moll', careerId: 'c1', basis: 'the owner says so' },
          { sport: 'field-hockey', team: 'alpha', name: 'Josephine Marsh', isName: 'Jo Marsh', basis: 'the owner says so' },
        ],
      },
    });
    expect(file.players).toHaveLength(2);
    expect(named(file, 'Gabby Moll')[0].names).toEqual(['Gabrielle Moll', 'Gabby Moll']);
    expect(named(file, 'Jo Marsh')[0].stints.map((s) => s.season)).toEqual(['25-26', '26-27']);
    expect(file.review).toEqual([]);
  });

  it('sameAs joins two records that each have a career, and keeps both ids', () => {
    const rows = [
      stat('Addison Paradiso', 'c1', { season: '25-26' }, { grade: 10, jersey: '24' }),
      row({ name: 'Addy Paradiso', careerIds: ['c2'], obs: { grade: 11, jersey: '24' } }),
    ];
    const before = build(rows);
    expect(before.players).toHaveLength(2);
    expect(before.review.map((r) => r.kind)).toEqual(['possible-match']);
    for (const entry of [{ name: 'Addy Paradiso', careerId: 'c1' }, { name: 'Addison Paradiso', isName: 'Addy Paradiso' }]) {
      const after = build(rows, { previous: before, identity: { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'alpha', basis: 'same number, same class', ...entry }] } });
      expect(after.players).toHaveLength(1);
      expect(after.players[0].identifiers.map(identifierKey)).toEqual(['mp:c1', 'mp:c2']);
      expect([after.players[0].id, ...after.players[0].formerIds].sort()).toEqual(before.players.map((p) => p.id).sort());
      expect(after.review).toEqual([]);
    }
  });

  it('sameAs joins a name to a name on another school\'s lists', () => {
    const file = build(
      [
        row({ name: 'Ella Clave', season: '25-26', team: 'beta', observations: [{ src: 'all-league', name: 'Ella Clave', grade: 10, award: 'firstTeam' }] }),
        row({ name: 'Ella Clave', level: 'jv', observations: [{ src: 'school-jv-roster', name: 'Ella Clave', grade: 11 }] }),
      ],
      { identity: { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'beta', name: 'Ella Clave', isName: 'Ella Clave', isTeam: 'alpha', basis: 'changed schools' }] } },
    );
    expect(file.players).toHaveLength(1);
    expect(file.players[0].stints.map((s) => s.team)).toEqual(['beta', 'alpha']);
    expect(file.review).toEqual([]);
  });

  it('a join can be undone before a rollover by deleting its entry, and after one from the registry as it was', () => {
    const rows = [stat('Addison Paradiso', 'c1', { season: '25-26' }, { jersey: '24' }), row({ name: 'Addy Paradiso', careerIds: ['c2'], obs: { jersey: '24' } })];
    const identity: PlayerIdentity = { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'alpha', name: 'Addy Paradiso', careerId: 'c1', basis: 'same number' }] };
    const apart = build(rows);
    const joined = build(rows, { previous: apart, identity });
    expect(joined.players).toHaveLength(1);
    // Before the rollover: delete the entry, rebuild, and each record has its id back.
    expect(build(rows, { previous: joined }).players).toEqual(apart.players);
    // After it, both seasons are only carried forward and the record stays whole…
    const nextYear = [row({ name: 'Zed New', careerIds: ['c9'], season: '27-28' })];
    const rolled = build(nextYear, { previous: joined, identity });
    expect(build(nextYear, { previous: rolled }).players).toHaveLength(2);
    // …unless the build starts again from the registry as it was before the join.
    const recovered = build(nextYear, { previous: apart });
    expect(recovered.players).toHaveLength(3);
    expect(recovered.players.filter((p) => p.name !== 'Zed New')).toEqual(apart.players);
  });
});
