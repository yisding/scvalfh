/**
 * One line of a squad (src/ingest/player-registry/team-rosters/line.ts): who a row is, what the line shows and what it
 * keeps as a disagreement.
 */

import { describe, expect, it } from 'vitest';

import type { PlayerIdentity } from '../../../../src/ingest/player-registry/registry-schema';
import { NEWS, SCHOOL, cite, publish, record, row, shown, type Files } from '../../../support/team-roster-files';

describe('who a row is', () => {
  it('two rows of one list that are one person are one line, with what either row gives', () => {
    const first = row('Ana Lima', { jersey: '4' });
    const again = row('Ana Lima', { careerId: first.careerId, careerProfileId: first.careerProfileId, grade: 11, isCaptain: true });
    const { varsity } = publish({ varsity: [first, row('Bea Ortiz'), again] });
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #4 11 -', 'Bea Ortiz #- - -']);
    expect(varsity.players[0]).toMatchObject({ captain: true, maxpreps: { athleteIds: [first.athleteId, again.athleteId] } });
    expect(varsity.lists[0].count).toBe(2);
    expect(varsity.players[0].conflicts).toEqual([]);
  });

  it('what the second of two such rows says differently is kept as a disagreement of the list with itself', () => {
    // Milpitas basketball's MaxPreps roster has one player as #12 and, on another row, as #20.
    const first = row('Ana Lima', { jersey: '12', positions: ['M'] });
    const again = row('Ana Lima', { careerId: first.careerId, careerProfileId: first.careerProfileId, jersey: '20', grade: 12, positions: ['M'] });
    const { varsity } = publish({ varsity: [first, again] });
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #12 12 M']);
    expect(varsity.players[0].conflicts).toEqual([{ field: 'jersey', kept: '12', other: '20', src: 'maxpreps-roster', url: varsity.lists[0].url }]);
  });

  it("MaxPreps' numbered stand-in is a line of its own until a source names it", () => {
    const stand = row('Player #11', { firstName: null, lastName: 'Player #11', jersey: '11', careerId: null, careerProfileId: null });
    const unnamed = publish({ varsity: [stand] }).varsity.players[0];
    expect(unnamed).toMatchObject({ playerId: null, key: `row:maxpreps:varsity:${stand.athleteId}`, name: 'Player #11', jersey: '11', from: { name: null } });

    const named = publish({ varsity: [stand], records: [record(stand, { name: cite({ value: 'Ana Lima', firstName: 'Ana', lastName: 'Lima' }) })] }).varsity.players[0];
    expect(named).toMatchObject({ name: 'Ana Lima', firstName: 'Ana', lastName: 'Lima', jersey: '11', from: { name: { src: 'enrichment', kind: 'news', url: NEWS } } });
    expect(named.playerId).not.toBeNull();

    // A name is for the stand-in only: a row MaxPreps names keeps its name, and the build says the record's was left out.
    const real = row('Ana Lima');
    const renamed = publish({ varsity: [real], records: [record(real, { name: cite({ value: 'Ann Other', firstName: 'Ann', lastName: 'Other' }) })] });
    expect(renamed.varsity.players[0]).toMatchObject({ name: 'Ana Lima', from: { name: { src: 'maxpreps-roster' } } });
    expect(renamed.unplaced).toEqual(['Ana Lima: name would overwrite a MaxPreps name']);
  });

  it('a name two rows of a school list share under two numbers names neither of them', () => {
    const { jv } = publish({ varsity: [row('Zed Quay')], schoolJv: [{ name: 'Ana Lima', jersey: '3' }, { name: 'Ana Lima', jersey: '9' }, { name: 'Bea Ortiz' }] });
    expect(jv.players.map((l) => [l.name, l.jersey, l.key])).toEqual([
      ['Ana Lima', '3', 'row:school:jv:0'],
      ['Ana Lima', '9', 'row:school:jv:1'],
      ['Bea Ortiz', null, jv.players[2].playerId],
    ]);
  });
});

describe('what a line shows', () => {
  it('the list of record first, then what a person recorded from another page', () => {
    const r = row('Ana Lima', { jersey: '4' });
    const { varsity } = publish({
      varsity: [r],
      records: [record(r, { sourceName: 'Anna Lima', grade: cite({ value: 10, derived: true }), positions: cite({ value: ['M'] }), height: cite({ value: '5\'6"', inches: 66 }) })],
    });
    const ana = varsity.players[0];
    // The fuller spelling a person recorded is her official name; the list's own is what it files her under.
    expect(shown(ana)).toBe('Anna Lima #4 10 M');
    expect(ana).toMatchObject({ firstName: 'Anna', lastName: 'Lima', listedAs: 'Ana Lima', alsoSpelled: null, height: '5\'6"' });
    expect(ana.from).toMatchObject({
      name: null,
      jersey: { src: 'maxpreps-roster' },
      grade: { src: 'enrichment', kind: 'news', url: NEWS, derived: true },
      positions: { src: 'enrichment', kind: 'news', url: NEWS },
    });
  });

  it("a grade a person recorded from another page for a player of the school's list fills its blank, and only its blank", () => {
    const HUDL = 'https://fan.hudl.com/alpha/roster?ss=2025';
    const fill = (value: number) => ({ value, derived: true, kind: 'hudl', source: HUDL, confidence: 'medium', note: 'class of 2028 on the 2025-26 roster' });
    const files: Files = {
      listed: [{ firstName: 'Ana', lastName: 'Lima', position: null }, { firstName: 'Bea', lastName: 'Ortiz', position: null, grade: 12 }, { firstName: 'Cy', lastName: 'Park', position: null }],
      listedFills: [{ firstName: 'Ana', lastName: 'Lima', grade: fill(11) }, { firstName: 'Bea', lastName: 'Ortiz', grade: fill(11) }],
    };
    const { varsity } = publish(files);
    expect(varsity.record).toBe('school');
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #- 11 -', 'Bea Ortiz #- 12 -', 'Cy Park #- - -']);
    const [ana, bea] = varsity.players;
    expect(ana.from.grade).toEqual({ src: 'enrichment', kind: 'hudl', url: HUDL, derived: true });
    expect(ana.conflicts).toEqual([]);
    // The list states Bea's grade: it is shown, and the other page's is kept as the disagreement.
    expect(bea.from.grade).toEqual({ src: 'school-roster', url: SCHOOL });
    expect(bea.conflicts).toMatchObject([{ field: 'grade', kept: '12', other: '11', src: 'enrichment', kind: 'hudl', url: HUDL }]);

    // Once MaxPreps lists the team the recorded grade still fills the player's blank there.
    const listedToo = publish({ ...files, varsity: [row('Ana Lima', { jersey: '4' })] });
    expect(listedToo.varsity.record).toBe('maxpreps');
    expect(listedToo.varsity.players.map(shown)).toEqual(['Ana Lima #4 11 -']);
  });

  it("the official name, wherever the list spells the player otherwise; the list's spelling is listedAs", () => {
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Jing Yi Wang', official: 'Jingyi Wang', basis: 'the school spells it so' }] as PlayerIdentity['names'];
    const { varsity } = publish({ varsity: [row('Jing Yi Wang', { jersey: '1' }), row('Bea Ortiz')], names });
    const [wang, bea] = varsity.players;
    expect(wang).toMatchObject({ name: 'Jingyi Wang', firstName: 'Jingyi', lastName: 'Wang', listedAs: 'Jing Yi Wang', alsoSpelled: null, jersey: '1' });
    // No page of the season spells it so: a person decided it, and the registry holds the decision.
    expect(wang.from.name).toBeNull();
    expect(wang.from.jersey).toEqual({ src: 'maxpreps-roster' });
    expect(bea).toMatchObject({ name: 'Bea Ortiz', listedAs: null, from: { name: { src: 'maxpreps-roster' } } });
  });

  it("another spelling a person recorded stays alsoSpelled where the list's own is the official name", () => {
    const r = row('Ana Lima', { jersey: '4' });
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Anna Lima', official: 'Ana Lima', basis: 'her school spells it so' }] as PlayerIdentity['names'];
    const { varsity } = publish({ varsity: [r], records: [record(r, { sourceName: 'Anna Lima' })], names });
    expect(varsity.players[0]).toMatchObject({ name: 'Ana Lima', listedAs: null, alsoSpelled: 'Anna Lima', from: { name: { src: 'maxpreps-roster' } } });
  });

  it("the official name read from the other list where it spells it so, and a last name of two words kept whole", () => {
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Zuri Stclair', official: 'Zuri St. Clair', basis: 'the player says so' }] as PlayerIdentity['names'];
    const { varsity } = publish({
      varsity: [row('Zuri Stclair', { jersey: '7' }), row('Cy Park')],
      listed: [{ firstName: 'Zuri', lastName: 'St. Clair', position: null }, { firstName: 'Cy', lastName: 'Park', position: null }],
      names,
    });
    expect(varsity.record).toBe('maxpreps');
    const zuri = varsity.players[0];
    expect(zuri).toMatchObject({ name: 'Zuri St. Clair', firstName: 'Zuri', lastName: 'St. Clair', listedAs: 'Zuri Stclair' });
    expect(zuri.from.name).toEqual({ src: 'school-roster', url: SCHOOL });
  });

  it("the official name read from the varsity page of a row the overlay moved to JV, the school's JV list spelling it otherwise", () => {
    const r = row('Ana Lima', { jersey: '4' });
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Anna Lima', official: 'Ana Lima', basis: 'her varsity page spells it so' }] as PlayerIdentity['names'];
    const { jv } = publish({ varsity: [r, row('Bea Ortiz')], records: [record(r, { level: 'jv', sourceName: 'Anna Lima' })], schoolJv: [{ name: 'Anna Lima', jersey: '4' }], names });
    expect(jv.record).toBe('school');
    const ana = jv.players.find((l) => l.name === 'Ana Lima');
    expect(ana).toMatchObject({ listedAs: 'Anna Lima', from: { name: { src: 'maxpreps-roster' } } });
  });

  it("MaxPreps' own spelling is listedAs where the school's list, which is the list of record, spells the name as shown", () => {
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Zuri Stclair', official: 'Zuri St. Clair', basis: 'the player says so' }] as PlayerIdentity['names'];
    const { jv } = publish({
      varsity: [row('Zed Quay')],
      jv: [row('Zuri Stclair', { jersey: '4' }), row('Bea Ortiz', { jersey: '5' })],
      schoolJv: [{ name: 'Zuri St. Clair' }, { name: 'Bea Ortiz' }, { name: 'Cy Park' }],
      names,
    });
    expect(jv.record).toBe('school');
    expect(jv.players.map((l) => [l.name, l.listedAs])).toEqual([['Zuri St. Clair', 'Zuri Stclair'], ['Bea Ortiz', null], ['Cy Park', null]]);
  });

  it("the official name read from the season's JV page where the varsity list cuts the last name to its initial (Wilcox, PR #313 review)", () => {
    const v = row('Piper M', { jersey: '6' });
    const { varsity } = publish({ varsity: [v, row('Bea Ortiz')], jv: [row('Piper MacMahon', { careerId: v.careerId, jersey: '6' }), row('Cy Park')] });
    const piper = varsity.players.find((l) => l.listedAs === 'Piper M');
    expect(piper).toMatchObject({ name: 'Piper MacMahon', firstName: 'Piper', lastName: 'MacMahon', from: { name: { src: 'maxpreps-jv-roster' } } });
  });

  it('a recorded disagreement is kept beside the value shown, and is gone once the list agrees', () => {
    const r = row('Ana Lima', { jersey: '4', grade: 11 });
    const conflict = (other: string) => record(r, { conflicts: [cite({ field: 'jersey', other })] });
    expect(publish({ varsity: [r], records: [conflict('14')] }).varsity.players[0].conflicts).toEqual([{ field: 'jersey', kept: '4', other: '14', src: 'enrichment', kind: 'news', url: NEWS }]);
    expect(publish({ varsity: [r], records: [conflict('4')] }).varsity.players[0].conflicts).toEqual([]);
  });

  it("a grade a page shows the list is behind on is the grade shown, and the list's own becomes the disagreement", () => {
    const r = row('Ana Lima', { grade: 11 });
    const behind = (over: Record<string, unknown> = {}) => record(r, { conflicts: [cite({ field: 'grade', other: '12', rosterBehind: true, ...over })] });
    const line = publish({ varsity: [r], records: [behind()] }).varsity.players[0];
    expect(line.grade).toBe(12);
    expect(line.from.grade).toEqual({ src: 'enrichment', kind: 'news', url: NEWS, preferred: true });
    expect(line.conflicts).toEqual([{ field: 'grade', kept: '12', other: '11', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listBehind: true }]);

    // The list caught up: settled.
    const caughtUp = row('Ana Lima', { grade: 12 });
    const settled = publish({ varsity: [caughtUp], records: [{ ...behind(), athleteId: caughtUp.athleteId }] }).varsity.players[0];
    expect(settled).toMatchObject({ grade: 12, from: { grade: { src: 'maxpreps-roster' } }, conflicts: [] });

    // The list moved anywhere else: the page no longer explains it, so the list's grade stands and the page's is kept.
    const elsewhere = row('Ana Lima', { grade: 9 });
    const plain = publish({ varsity: [elsewhere], records: [{ ...behind(), athleteId: elsewhere.athleteId }] }).varsity.players[0];
    expect(plain.grade).toBe(9);
    expect(plain.conflicts).toEqual([{ field: 'grade', kept: '9', other: '12', src: 'enrichment', kind: 'news', url: NEWS }]);

    // A grade the list does not show is not last season's grade: the marker is left out, and the build says so.
    const blank = row('Ana Lima');
    const unmarked = publish({ varsity: [blank], records: [{ ...behind(), athleteId: blank.athleteId }] });
    expect(unmarked.unplaced).toEqual(["Ana Lima: rosterBehind says MaxPreps shows last season's grade, but MaxPreps shows no grade"]);
  });

  it("a school's list of record with no grades: the grade MaxPreps fills may be the one a page shows is behind (Scotts Valley, 2026-12-16)", () => {
    const r = row('Ana Lima', { jersey: '4', grade: 10 });
    const behind = record(r, { conflicts: [cite({ field: 'grade', other: '11', rosterBehind: true })] });
    const { varsity } = publish({
      varsity: [r, row('Cy Park')],
      listed: [{ firstName: 'Ana', lastName: 'Lima', position: null }, { firstName: 'Cy', lastName: 'Park', position: null }],
      listOfRecord: { varsity: 'school', basis: 'the school lists this season\'s team' },
      records: [behind],
    });
    expect(varsity.record).toBe('school');
    const ana = varsity.players[0];
    expect(ana.grade).toBe(11);
    expect(ana.from.grade).toEqual({ src: 'enrichment', kind: 'news', url: NEWS, preferred: true });
    // MaxPreps' grade is the one disagreement, once, and names MaxPreps' roster, not the school's list.
    expect(ana.conflicts.filter((c) => c.field === 'grade')).toEqual([{ field: 'grade', kept: '11', other: '10', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listBehind: true }]);
  });

  it("a value a person marked as right is shown in place of the list's, which becomes the disagreement, while the list shows what it was marked against", () => {
    const r = row('Ana Lima', { jersey: '4', positions: ['F'], grade: 11 });
    const prefer = (over: Record<string, unknown> = {}) =>
      record(r, { conflicts: [cite({ field: 'jersey', kept: '4', other: '14', note: 'The team\'s own page shows her new number.', preferred: true, ...over })] });
    const built = publish({ varsity: [r], records: [prefer()] });
    const line = built.varsity.players[0];
    expect(shown(line)).toBe('Ana Lima #14 11 F');
    expect(line.from.jersey).toEqual({ src: 'enrichment', kind: 'news', url: NEWS, preferred: true });
    // The other fields are still the list's.
    expect(line.from).toMatchObject({ grade: { src: 'maxpreps-roster' }, positions: { src: 'maxpreps-roster' } });
    expect(line.conflicts).toEqual([{ field: 'jersey', kept: '14', other: '4', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listOverruled: true }]);
    expect(built.unplaced).toEqual([]);

    // A position, in the list's own codes.
    const position = publish({ varsity: [r], records: [record(r, { conflicts: [cite({ field: 'position', kept: 'F', other: 'M, D', note: 'why', preferred: true })] })] }).varsity.players[0];
    expect([position.positions, position.conflicts]).toEqual([['M', 'D'], [{ field: 'positions', kept: 'M, D', other: 'F', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listOverruled: true }]]);

    // The list caught up: settled, nothing to say.
    const caughtUp = row('Ana Lima', { jersey: '14' });
    const settled = publish({ varsity: [caughtUp], records: [{ ...prefer(), athleteId: caughtUp.athleteId }] });
    expect(settled.varsity.players[0]).toMatchObject({ jersey: '14', from: { jersey: { src: 'maxpreps-roster' } }, conflicts: [] });
    expect(settled.unplaced).toEqual([]);

    // The list moved to a third value: the mark was against "4", so the list's number stands, the page's is an ordinary
    // disagreement, and the build says a person should read it again.
    const moved = row('Ana Lima', { jersey: '5' });
    const stale = publish({ varsity: [moved], records: [{ ...prefer(), athleteId: moved.athleteId }] });
    expect(stale.varsity.players[0].jersey).toBe('5');
    expect(stale.varsity.players[0].conflicts).toEqual([{ field: 'jersey', kept: '5', other: '14', src: 'enrichment', kind: 'news', url: NEWS }]);
    expect(stale.unplaced).toEqual(["Ana Lima: preferred was recorded against MaxPreps' jersey 4, and MaxPreps shows 5"]);
  });

  it('two lists that word one position two ways do not disagree', () => {
    const { jv } = publish({
      varsity: [row('Zed Quay')],
      jv: [row('Ana Lima', { positions: ['M'] }), row('Bea Ortiz', { positions: ['D'] })],
      schoolJv: [{ name: 'Ana Lima', position: 'Midfield' }, { name: 'Bea Ortiz', position: 'Forward' }],
    });
    expect(jv.record).toBe('school');
    expect(jv.players.map((l) => [l.positions, l.conflicts.map((c) => `${c.kept}|${c.other}`)])).toEqual([[['Midfield'], []], [['Forward'], ['Forward|D']]]);
  });

  it('a captain is a captain where either list marks one', () => {
    const { jv } = publish({ varsity: [row('Zed Quay')], jv: [row('Ana Lima', { isCaptain: true })], schoolJv: [{ name: 'Ana Lima' }] });
    expect(jv.record).toBe('school');
    expect(jv.players[0].captain).toBe(true);
  });
});
