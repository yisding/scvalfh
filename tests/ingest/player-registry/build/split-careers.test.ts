/**
 * One MaxPreps career id is one player, unless it is carrying two people (src/ingest/player-registry/build/split-careers.ts).
 */

import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../../src/ingest/player-registry/build/build-registry';
import { identifierKey, type PlayerIdentity } from '../../../../src/ingest/player-registry/registry-schema';
import type { RosterDrift } from '../../../../src/domain/players/roster-drift';
import { NO_IDENTITY, build, jv, named, row } from '../../../support/registry-rows';

describe('one career id, one player', () => {
  it('one career id is one player across seasons, schools, levels and sports', () => {
    const file = build([
      row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 11, jersey: '9' } }),
      row({ name: 'Ada Stone', careerIds: ['c1'], level: 'jv', obs: { grade: 11, jersey: '10' } }),
      row({ name: 'Ada Stone', careerIds: ['c1'], season: '25-26', team: 'beta', obs: { grade: 10, jersey: '4' } }),
      row({ name: 'Ada Stone', careerIds: ['c1'], sport: 'soccer', obs: { grade: 11 } }),
    ]);
    expect(file.players).toHaveLength(1);
    const [p] = file.players;
    expect(p.stints).toHaveLength(4);
    expect(p.classOf).toBe(2028);
    expect(p.classOfConflicts).toEqual([]);
    expect(file.counts).toMatchObject({ players: 1, multiSeason: 1, multiSport: 1, withCareer: 1 });
    // A varsity 9 and a JV 10 are two stints, not a disagreement.
    expect(p.stints.flatMap((s) => s.conflicts)).toEqual([]);
    expect(p.stints.map((s) => `${s.season} ${s.sport} ${s.team} ${s.level} ${s.jersey}`)).toEqual([
      '25-26 field-hockey beta varsity 4',
      '26-27 field-hockey alpha varsity 9',
      '26-27 field-hockey alpha jv 10',
      '26-27 soccer alpha varsity null',
    ]);
  });

  it('one career under two unrelated names is two players, and the id stays with the latest', () => {
    const file = build([
      // The same season: the varsity roster's row keeps the id.
      row({ name: 'Adriana Yam', careerIds: ['c1'] }),
      row({ name: 'Ayva Garcia', careerIds: ['c1'], level: 'jv' }),
      // A nickname is one person.
      row({ name: 'Cameron Pearce', careerIds: ['c2'] }),
      row({ name: 'Cammie Pearce', careerIds: ['c2'], level: 'jv' }),
      // A coach retyped this year's players over last year's rows: each id carries two people, and
      // the player who moved from one id to the other is found again by his name.
      row({ name: 'Andrew Duong', careerIds: ['c3'], obs: { grade: 12, jersey: '21' } }),
      row({ name: 'Nicolas Finuliar', careerIds: ['c4'], obs: { grade: 12, jersey: '24' } }),
      { ...row({ name: 'Nicolas Finuliar', careerIds: ['c3'], season: '25-26' }), softLevel: true, observations: [{ src: 'maxpreps-stats', name: 'Nicolas Finuliar', grade: 11, jersey: '21' }] },
      { ...row({ name: 'Bodi Anderson', careerIds: ['c4'], season: '25-26' }), softLevel: true, observations: [{ src: 'maxpreps-stats', name: 'Bodi Anderson', grade: 11, jersey: '24' }] },
      // This season's stat line, an initial and a last name, goes with this season's row.
      { ...row({ name: 'A. Duong', careerIds: ['c3'] }), softLevel: true, nameKeys: [], observations: [{ src: 'maxpreps-stats', name: 'A. Duong', jersey: '21' }] },
    ]);
    const who = (name: string) => {
      const [p, ...rest] = named(file, name);
      expect(rest, name).toEqual([]);
      return `${p.identifiers.map(identifierKey).join(',')} | ${p.stints.map((s) => `${s.season} ${s.level} ${s.jersey}`).join('; ')}`;
    };
    expect(file.players).toHaveLength(6);
    expect(who('Adriana Yam')).toBe('mp:c1 | 26-27 varsity null');
    expect(who('Ayva Garcia')).toBe('name:field-hockey:alpha:ayvagarcia | 26-27 jv null');
    expect(who('Cameron Pearce')).toBe('mp:c2 | 26-27 varsity null; 26-27 jv null');
    expect(who('Andrew Duong')).toBe('mp:c3 | 26-27 varsity 21');
    expect(who('Nicolas Finuliar')).toBe('mp:c4 | 25-26 varsity 21; 26-27 varsity 24');
    expect(who('Bodi Anderson')).toBe('name:field-hockey:alpha:bodianderson | 25-26 varsity 24');
    expect(file.review.map((r) => `${r.kind} ${r.names.join('/')}`)).toEqual([
      'career-two-names Adriana Yam/Ayva Garcia',
      'career-two-names Andrew Duong/Nicolas Finuliar',
      'career-two-names Nicolas Finuliar/Bodi Anderson',
    ]);
    // Carried forward whole by a build that reads none of these seasons, nobody moves.
    expect(build([], { previous: file, built: [] }).players).toEqual(file.players);
  });

  it('a last name cut to its initial never makes one player of two the career carries', () => {
    // One career id: last season's Piper Miller, and this season's Piper MacMahon on JV and "Piper M" on varsity.
    const file = build([
      { ...row({ name: 'Piper Miller', careerIds: ['c1'], season: '25-26' }), softLevel: true, observations: [{ src: 'maxpreps-stats', name: 'Piper Miller', grade: 11, jersey: '9' }] },
      row({ name: 'Piper MacMahon', careerIds: ['c1'], level: 'jv' }),
      row({ name: 'Piper M', careerIds: ['c1'] }),
    ]);
    const [miller] = named(file, 'Piper Miller');
    const [macmahon] = named(file, 'Piper MacMahon');
    expect(miller.id).not.toBe(macmahon.id);
    expect(file.review.filter((r) => r.kind === 'career-two-names').map((r) => r.names.length)).toEqual([3]);
    // With no Piper Miller, the initial goes with the one name it could be.
    const one = build([row({ name: 'Piper MacMahon', careerIds: ['c1'], level: 'jv' }), row({ name: 'Piper M', careerIds: ['c1'] })]);
    expect(one.players).toHaveLength(1);
    expect(one.review.filter((r) => r.kind === 'career-two-names')).toEqual([]);
  });

  it('what a person decided is not undone by the career guard', () => {
    const identity: PlayerIdentity = { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'alpha', name: 'Liz Smyth', careerId: 'c1', basis: 'the owner says so' }] };
    for (const season of ['26-27', '25-26']) {
      const file = build([row({ name: 'Elizabeth Smith', careerIds: ['c1'], season }), jv('Liz Smyth')], { identity });
      expect(file.players).toHaveLength(1);
      expect(file.players[0].identifiers.map(identifierKey)).toEqual(['mp:c1']);
      expect(file.players[0].names).toContain('Liz Smyth');
      expect(file.review).toEqual([]);
    }
    // A name tied to another name joins it whatever the class years say.
    const tied = build([row({ name: 'Elizabeth Smith', careerIds: ['c1'], obs: { grade: 12 } }), jv('Liz Smyth', { grade: 9 })], {
      identity: { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'alpha', name: 'Liz Smyth', isName: 'Elizabeth Smith', basis: 'the owner says so' }] },
    });
    expect(tied.players).toHaveLength(1);
    // A career nobody lists makes no player: the tie is left out and reported as curation drift (a roster refresh
    // dropped the career, or the entry is mistyped: scripts/checks/roster-drift.ts fails a change that made it).
    const drift: RosterDrift[] = [];
    const alone = buildRegistry(
      { previous: null, identity, built: [{ sport: 'field-hockey', season: '26-27' }], sightings: [jv('Liz Smyth')], builtBy: 'test' },
      { onDrift: (d) => drift.push(d) },
    );
    expect(drift).toEqual([
      { file: 'player-identity', teamSlug: 'alpha', who: 'Liz Smyth', key: 'sameAs field-hockey lizsmyth', what: 'sameAs ties this name to MaxPreps career c1, which no source lists', leftOut: 'record' },
    ]);
    expect(alone.players).toHaveLength(1);
    expect(alone.players[0].identifiers.map(identifierKey)).not.toContain('mp:c1');
  });

  it('a row split off two careers at once leaves both', () => {
    const before = build([row({ name: 'Old Person', careerIds: ['c1'], season: '25-26', obs: { grade: 12 } }), row({ name: 'Old Person', careerIds: ['c2'], season: '25-26', obs: { grade: 12 } })]);
    expect(before.players).toHaveLength(1);
    const after = build([row({ name: 'Xavier Yu', careerIds: ['c1'] }), row({ name: 'Zane Wolfe', careerIds: ['c2'] })], { previous: before });
    expect(after.players.map((p) => `${p.name}: ${p.identifiers.map(identifierKey).join(',')}`).sort()).toEqual([
      'Old Person: name:field-hockey:alpha:oldperson',
      'Xavier Yu: mp:c1',
      'Zane Wolfe: mp:c2',
    ]);
    expect(named(after, 'Old Person')[0].id).toBe(before.players[0].id);
  });
});
