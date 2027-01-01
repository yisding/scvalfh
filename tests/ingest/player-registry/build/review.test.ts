/**
 * What a person is asked to look at (src/ingest/player-registry/build/review.ts and look-alikes.ts): suggested, never joined.
 */

import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../../src/ingest/player-registry/build/build-registry';
import { NO_IDENTITY, build, jv, named, row, stat } from '../../../support/registry-rows';

describe('the review list', () => {
  it('a nickname or a near spelling is only suggested, never joined', () => {
    const file = build([
      row({ name: 'Gabrielle Moll', careerIds: ['c1'], obs: { grade: 11 } }),
      row({ name: 'Gabby Moll', season: '25-26', observations: [{ src: 'all-league', name: 'Gabby Moll', grade: 10, award: 'firstTeam' }] }),
    ]);
    expect(file.players).toHaveLength(2);
    expect(file.review).toHaveLength(1);
    expect(file.review[0]).toMatchObject({ kind: 'possible-match', names: ['Gabrielle Moll', 'Gabby Moll'], seasons: ['25-26', '26-27'] });
  });

  it('look-alikes are listed whoever they are, unless one list names both', () => {
    const file = build([
      // Last year's career and this year's, the same number: one player, probably.
      stat('Addison Paradiso', 'c1', { season: '25-26' }, { grade: 10, jersey: '24' }),
      row({ name: 'Addy Paradiso', careerIds: ['c2'], obs: { grade: 11, jersey: '24' } }),
      // Sisters on one roster: not a question.
      row({ name: 'Evelyn Williams', careerIds: ['c3'], obs: { grade: 11, jersey: '2' } }),
      row({ name: 'Emma Williams', careerIds: ['c4'], obs: { grade: 10, jersey: '3' } }),
      // Two rows of one roster with one number: a duplicate, probably.
      row({ name: 'Brooklyn Green', careerIds: ['c5'], obs: { jersey: '69' } }),
      row({ name: 'Brooklynn Green', careerIds: ['c6'], obs: { jersey: '69' } }),
      // Two names with no id.
      jv('Kalia Scott'),
      row({ name: 'Kaila Scott', season: '25-26', level: 'jv', observations: [{ src: 'all-league', name: 'Kaila Scott', award: 'firstTeam' }] }),
      // A middle name.
      jv('Shruti Shiv Mishra'),
      row({ name: 'Shruti Mishra', careerIds: ['c7'], level: 'jv' }),
      // The same name in another sport.
      row({ name: 'Lea Kim', careerIds: ['c8'], obs: { grade: 12 } }),
      row({ name: 'Lea Kim', careerIds: ['c9'], sport: 'soccer', obs: { grade: 12 } }),
    ]);
    expect(file.review.map((r) => `${r.kind}: ${[...r.names].sort().join(' / ')}`).sort()).toEqual([
      'possible-match: Addison Paradiso / Addy Paradiso',
      'possible-match: Brooklyn Green / Brooklynn Green',
      'possible-match: Kaila Scott / Kalia Scott',
      'possible-match: Shruti Mishra / Shruti Shiv Mishra',
      'same-name-other-sport: Lea Kim',
    ]);
    expect(file.review.find((r) => r.names.includes('Addy Paradiso'))?.note).toMatch(/both wear #24/);
  });

  it('a name whose row was deleted and entered again is asked about, unless the class years or a person say two people', () => {
    const before = build([row({ name: 'Ann Lee', careerIds: ['c1'], obs: { grade: 9, jersey: '5' } }), row({ name: 'Mia Chavez', careerIds: ['c3'], obs: { jersey: '8' } })]);
    const now = (grade: number) => [row({ name: 'Ann Lee', careerIds: ['c2'], obs: { grade, jersey: '2' } }), row({ name: 'Mia Chaves', careerIds: ['c4'], obs: { jersey: '9' } })];
    const asked = (...args: Parameters<typeof build>) => build(...args).review.map((r) => `${r.kind}: ${r.names.join(' / ')}`);
    expect(asked(now(9), { previous: before })).toEqual(['possible-match: Ann Lee / Ann Lee', 'possible-match: Mia Chaves / Mia Chavez']);
    expect(asked(now(12), { previous: before })).toEqual(['possible-match: Mia Chaves / Mia Chavez']);
    const notSame = [{ sport: 'field-hockey' as const, team: 'alpha', names: ['Ann Lee', 'Ann Lee'] as [string, string], basis: 'namesakes' }];
    expect(asked(now(9), { previous: before, identity: { ...NO_IDENTITY, notSame } })).toEqual(['possible-match: Mia Chaves / Mia Chavez']);
  });

  it('a pair a person has said is two people is no longer listed, in one sport or across two', () => {
    const rows = [
      stat('Audrey Teuben', 'c1', { season: '25-26' }, { grade: 12 }),
      jv('Abigail Teuben'),
      row({ name: 'Lea Kim', careerIds: ['c8'], obs: { grade: 12 } }),
      row({ name: 'Lea Kim', careerIds: ['c9'], sport: 'soccer', obs: { grade: 12 } }),
    ];
    expect(build(rows).review.map((r) => r.kind).sort()).toEqual(['possible-match', 'same-name-other-sport']);
    const settled = build(rows, {
      identity: {
        ...NO_IDENTITY,
        notSame: [
          { sport: 'field-hockey', team: 'alpha', names: ['Abigail Teuben', 'Audrey Teuben'], basis: 'sisters' },
          { sport: 'field-hockey', team: 'alpha', names: ['Lea Kim', 'Lea Kim'], basis: 'namesakes' },
        ],
      },
    });
    expect(settled.review).toEqual([]);
    expect(settled.players).toHaveLength(4);
    // A decision about one sport's team says nothing about the same two names in another sport.
    const elsewhere = build(rows, { identity: { ...NO_IDENTITY, notSame: [{ sport: 'soccer', team: 'alpha', names: ['Abigail Teuben', 'Audrey Teuben'], basis: 'other girls' }] } });
    expect(elsewhere.review.map((r) => r.kind).sort()).toEqual(['possible-match', 'same-name-other-sport']);
    // The answer also clears an item carried forward from a season no build reads any more.
    const before = build(rows);
    const carried = buildRegistry({ previous: before, identity: NO_IDENTITY, built: [], sightings: [], builtBy: 'test' });
    expect(carried.review).toHaveLength(2);
    const answered = buildRegistry({
      previous: before,
      built: [],
      sightings: [],
      builtBy: 'test',
      identity: {
        ...NO_IDENTITY,
        notSame: [
          { sport: 'field-hockey', team: 'alpha', names: ['Audrey Teuben', 'Abigail Teuben'], basis: 'sisters' },
          { sport: 'field-hockey', team: 'alpha', names: ['Lea Kim', 'Lea Kim'], basis: 'namesakes' },
        ],
      },
    });
    expect(answered.review).toEqual([]);
    expect(answered.players).toEqual(before.players);
  });

  it('one name at two schools in different seasons is a possible transfer, settled by sameAs or notSame', () => {
    const rows = [
      stat('Kiley Mags', 'c1', { season: '25-26', team: 'beta', sport: 'volleyball' }, { grade: 11, jersey: '4' }),
      row({ name: 'Kiley Mags', careerIds: ['c2'], sport: 'volleyball', obs: { grade: 12, jersey: '4' } }),
      // At two schools in one season: two people, not a question.
      row({ name: 'Ana Ruiz', careerIds: ['c3'] }),
      row({ name: 'Ana Ruiz', careerIds: ['c4'], team: 'beta' }),
      // Last season's senior has graduated: two people.
      stat('Lia Wu', 'c5', { season: '25-26', team: 'beta' }, { grade: 12 }),
      row({ name: 'Lia Wu', careerIds: ['c6'], obs: { grade: 12 } }),
      // This season's freshman was in eighth grade last season: two people.
      stat('Mo Diaz', 'c7', { season: '25-26', team: 'beta' }, {}),
      row({ name: 'Mo Diaz', careerIds: ['c8'], obs: { grade: 9 } }),
    ];
    const file = build(rows);
    expect(file.review.map((r) => `${r.kind}: ${r.names.join(' / ')} ${r.team}`)).toEqual(['possible-transfer: Kiley Mags beta']);
    expect(file.players).toHaveLength(8);

    const joined = build(rows, {
      identity: { ...NO_IDENTITY, sameAs: [{ sport: 'volleyball', team: 'beta', name: 'Kiley Mags', careerId: 'c2', basis: 'changed schools' }] },
    });
    expect(joined.review).toEqual([]);
    const kiley = named(joined, 'Kiley Mags');
    expect(kiley).toHaveLength(1);
    expect(kiley[0].stints.map((s) => `${s.season} ${s.team}`)).toEqual(['25-26 beta', '26-27 alpha']);

    const apart = build(rows, {
      identity: { ...NO_IDENTITY, notSame: [{ sport: 'volleyball', team: 'beta', otherTeam: 'alpha', names: ['Kiley Mags', 'Kiley Mags'], basis: 'two girls' }] },
    });
    expect(apart.review).toEqual([]);
    expect(named(apart, 'Kiley Mags')).toHaveLength(2);
  });

  it('a possible transfer is found afresh every build: an old one no longer found is not carried, nor one across five seasons', () => {
    const transfer = [
      { ...row({ name: 'Kiley Mags', careerIds: ['c1'], season: '25-26', team: 'beta' }), softLevel: true, observations: [{ src: 'maxpreps-stats' as const, name: 'Kiley Mags', grade: 11 }] },
      row({ name: 'Kiley Mags', careerIds: ['c2'], obs: { grade: 12 } }),
    ];
    const first = build(transfer);
    expect(first.review.map((r) => r.kind)).toEqual(['possible-transfer']);
    // This season's Kiley is a freshman now: a fresh build finds no transfer, and the old item is not carried.
    const next = buildRegistry({ previous: first, identity: NO_IDENTITY, built: [{ sport: 'field-hockey', season: '26-27' }], sightings: [row({ name: 'Kiley Mags', careerIds: ['c2'], obs: { grade: 9 } })], builtBy: 'test' });
    expect(next.review).toEqual([]);
    const far = build([
      { ...row({ name: 'Rae Long', careerIds: ['c3'], season: '21-22', team: 'beta' }), softLevel: true, observations: [{ src: 'maxpreps-stats' as const, name: 'Rae Long' }] },
      row({ name: 'Rae Long', careerIds: ['c4'] }),
    ]);
    expect(far.review).toEqual([]);
  });

  it('review items about seasons a build no longer reads are kept', () => {
    const first = build([row({ name: 'Gabrielle Moll', careerIds: ['c1'], season: '25-26' }), jv('Gabby Moll', {}, { season: '25-26' })]);
    expect(first.review).toHaveLength(1);
    const next = build([row({ name: 'Gabrielle Moll', careerIds: ['c1'] })], { previous: first });
    expect(next.review.map((r) => `${r.kind} ${r.names.join('/')} ${r.players.join('/')}`)).toEqual(first.review.map((r) => `${r.kind} ${r.names.join('/')} ${r.players.join('/')}`));
    // …and one about a season nothing lists any more, between players the build cannot compare again.
    const kept = buildRegistry({ previous: first, identity: NO_IDENTITY, built: [], sightings: [], builtBy: 'test' });
    expect(kept.review).toEqual(first.review);
  });
});
