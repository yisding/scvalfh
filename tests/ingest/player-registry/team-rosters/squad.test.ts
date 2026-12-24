/**
 * Who is on a squad (src/ingest/player-registry/team-rosters/squad.ts): which list says so, and who is left off it.
 */

import { describe, expect, it } from 'vitest';

import type { PlayerIdentity } from '../../../../src/ingest/player-registry/registry-schema';
import { NEWS, SCHOOL, publish, record, row, shown, type Files } from '../../../support/team-roster-files';

describe('which list says who is on a squad', () => {
  it('varsity: MaxPreps where it lists anyone, each row a person of the registry', () => {
    const { varsity } = publish({ varsity: [row('Ana Lima', { jersey: '4', grade: 11, positions: ['F'] }), row('Bea Ortiz')] });
    expect(varsity.record).toBe('maxpreps');
    expect(varsity.chosenBy).toBe('rule');
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #4 11 F', 'Bea Ortiz #- - -']);
    for (const l of varsity.players) {
      expect(l.playerId).toMatch(/^p[0-9a-f]{10}$/);
      expect(l.key).toBe(l.playerId);
      expect(l.maxpreps?.athleteIds).toHaveLength(1);
    }
    expect(varsity.players[0].from).toMatchObject({ name: { src: 'maxpreps-roster' }, jersey: { src: 'maxpreps-roster' }, height: null });
    expect(varsity.lists).toEqual([{ source: 'maxpreps', url: 'https://www.maxpreps.com/alpha/varsity/roster/', readAt: '2026-12-05T15:00:00.000Z', status: 'ok', count: 2, unlisted: 0 }]);
  });

  it("varsity: the school's own list where MaxPreps lists nobody, with what the list gives", () => {
    const { varsity } = publish({ listed: [{ firstName: 'Ana', lastName: 'Lima', position: 'GK', jersey: '1', grade: 12, captain: true }, { firstName: 'Bea', lastName: 'Ortiz', position: null }] });
    expect(varsity.record).toBe('school');
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #1 12 GK', 'Bea Ortiz #- - -']);
    expect(varsity.players[0]).toMatchObject({ captain: true, maxpreps: null, firstName: 'Ana', lastName: 'Lima', from: { name: { src: 'school-roster', url: SCHOOL }, grade: { src: 'school-roster', url: SCHOOL } } });
    expect(varsity.players.every((l) => l.playerId !== null)).toBe(true);
    expect(varsity.lists.map((l) => [l.source, l.count, l.status ?? null])).toEqual([['school', 2, null], ['maxpreps', 0, 'empty']]);
  });

  it('varsity: a list put together here is its own source, each name read from the page that places the player and each value from its own', () => {
    const PAST = 'https://www.maxpreps.com/alpha/25-26/roster/';
    const fill = { confidence: 'medium', note: null };
    const { varsity } = publish({
      assembled: true,
      listed: [{ firstName: 'Ana', lastName: 'Lima', position: null, source: NEWS }, { firstName: 'Bea', lastName: 'Ortiz', position: null, source: PAST }],
      listedFills: [
        { firstName: 'Ana', lastName: 'Lima', grade: { value: 12, derived: false, kind: 'news', source: NEWS, ...fill }, positions: { value: ['F'], kind: 'maxpreps-career', source: PAST, ...fill } },
        { firstName: 'Bea', lastName: 'Ortiz', grade: { value: 11, derived: true, kind: 'maxpreps-career', source: PAST, ...fill }, height: { value: '5\'4"', inches: 64, kind: 'news', source: NEWS, ...fill } },
      ],
    });
    expect(varsity.record).toBe('school');
    expect(varsity.lists[0]).toMatchObject({ source: 'school', url: SCHOOL, assembled: true, count: 2 });
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #- 12 F', 'Bea Ortiz #- 11 -']);
    const [ana, bea] = varsity.players;
    expect(ana.from).toEqual({
      name: { src: 'assembled-roster', url: NEWS },
      jersey: null,
      grade: { src: 'enrichment', kind: 'news', url: NEWS },
      positions: { src: 'enrichment', kind: 'maxpreps-career', url: PAST },
      height: null,
    });
    // A grade worked out from last season's roster says so; the page the list links cites nobody.
    expect(bea.from.name).toEqual({ src: 'assembled-roster', url: PAST });
    expect(bea.from.grade).toEqual({ src: 'enrichment', kind: 'maxpreps-career', url: PAST, derived: true });
    expect(bea.from.height).toEqual({ src: 'enrichment', kind: 'news', url: NEWS });
    expect(varsity.players.flatMap((l) => Object.values(l.from)).some((c) => c?.src === 'school-roster' || c?.url === SCHOOL)).toBe(false);
  });

  it('varsity: once MaxPreps lists the team, a name the list put together here spells fuller cites no page of that list', () => {
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Zuri Stclair', official: 'Zuri St. Clair', basis: 'the story spells it so' }] as PlayerIdentity['names'];
    const { varsity } = publish({
      varsity: [row('Zuri Stclair', { jersey: '7' })],
      assembled: true,
      listed: [{ firstName: 'Zuri', lastName: 'St. Clair', position: null, source: NEWS }],
      names,
    });
    expect(varsity.record).toBe('maxpreps');
    expect(varsity.lists[1]).toMatchObject({ source: 'school', assembled: true, unlisted: 0 });
    const [zuri] = varsity.players;
    expect(zuri).toMatchObject({ name: 'Zuri St. Clair', listedAs: 'Zuri Stclair' });
    // A list put together here copies its spelling from another page: off the record it is no page to cite (a
    // school's own list is: the official-name test below), so the name is the registry's own.
    expect(zuri.from.name).toBeNull();
    expect(varsity.players.flatMap((l) => [...Object.values(l.from), ...l.conflicts]).some((c) => c?.src === 'assembled-roster')).toBe(false);
  });

  it('varsity: MaxPreps still decides once it lists the team, and the school list fills its blanks and is counted', () => {
    const { varsity } = publish({
      varsity: [row('Ana Lima', { jersey: '4' }), row('Cy Park')],
      listed: [{ firstName: 'Ana', lastName: 'Lima', position: 'GK', jersey: '14', grade: 12 }, { firstName: 'Dee', lastName: 'Voss', position: null }],
    });
    expect(varsity.record).toBe('maxpreps');
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #4 12 GK', 'Cy Park #- - -']);
    const ana = varsity.players[0];
    expect(ana.from.grade).toEqual({ src: 'school-roster', url: SCHOOL });
    // The two lists give two numbers: MaxPreps' is shown, the school's kept.
    expect(ana.conflicts).toEqual([{ field: 'jersey', kept: '4', other: '14', src: 'school-roster', url: SCHOOL }]);
    // Dee Voss is on the school's list and not on the squad.
    expect(varsity.lists[1]).toMatchObject({ source: 'school', count: 2, unlisted: 1 });
  });

  it('varsity: a person can say the school list is the better one, and MaxPreps then fills and disagrees', () => {
    const files: Files = {
      varsity: [row('Ana Lima', { jersey: '4', grade: 11 }), row('Cy Park')],
      listed: [{ firstName: 'Ana', lastName: 'Lima', position: 'GK', jersey: '14' }, { firstName: 'Dee', lastName: 'Voss', position: null }],
      listOfRecord: { varsity: 'school', basis: 'MaxPreps still lists last season\'s team' },
    };
    const { varsity, warnings } = publish(files);
    expect(warnings).toEqual([]);
    expect(varsity).toMatchObject({ record: 'school', chosenBy: 'curated' });
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #14 11 GK', 'Dee Voss #- - -']);
    const ana = varsity.players[0];
    expect(ana.from.grade?.src).toBe('maxpreps-roster');
    expect(ana.conflicts).toEqual([{ field: 'jersey', kept: '14', other: '4', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/' }]);
    // Her MaxPreps row still backs the line: a stat line joins it.
    expect(ana.maxpreps?.athleteIds).toHaveLength(1);
    expect(varsity.lists.map((l) => [l.source, l.unlisted])).toEqual([['school', 0], ['maxpreps', 1]]);

    // A choice of a list that names nobody is not honoured, and said.
    const empty = publish({ ...files, listed: undefined });
    expect(empty.varsity).toMatchObject({ record: 'maxpreps', chosenBy: 'rule' });
    expect(empty.warnings).toEqual(['alpha: listOfRecord names the school list for varsity, which names nobody: the rule decides']);
  });

  it('JV: the fuller list once the varsity players are taken out, the school\'s on a tie', () => {
    const varsity = [row('Ana Lima')];
    const jv = [row('Ana Lima', { careerProfileId: varsity[0].careerProfileId, careerId: varsity[0].careerId }), row('Bea Ortiz', { jersey: '7', grade: 9 }), row('Cy Park')];
    const fuller = publish({ varsity, jv, schoolJv: [{ name: 'Bea Ortiz' }] });
    expect(fuller.jv).toMatchObject({ record: 'maxpreps', elsewhere: 1 });
    expect(fuller.jv.players.map((l) => l.name)).toEqual(['Bea Ortiz', 'Cy Park']);
    expect(fuller.jv.lists.map((l) => [l.source, l.count])).toEqual([['maxpreps', 2], ['school', 1]]);

    const tie = publish({ varsity, jv, schoolJv: [{ name: 'Cy Park', position: 'Midfield' }, { name: 'Bea Ortiz' }] });
    expect(tie.jv.record).toBe('school');
    // The school's order and names; MaxPreps' number and grade where the school gives none.
    expect(tie.jv.players.map(shown)).toEqual(['Cy Park #- - Midfield', 'Bea Ortiz #7 9 -']);
    expect(tie.jv.players[1].from.jersey).toEqual({ src: 'maxpreps-jv-roster', url: 'https://www.maxpreps.com/alpha/jv/roster/' });
    expect(tie.jv.players[1].lastName).toBe('Ortiz');

    const curated = publish({ varsity, jv, schoolJv: [{ name: 'Cy Park' }, { name: 'Bea Ortiz' }], listOfRecord: { jv: 'maxpreps', basis: 'the school page is last season\'s' } });
    expect(curated.jv).toMatchObject({ record: 'maxpreps', chosenBy: 'curated' });
  });

  it('JV: a list whose every player is on varsity is still the list, with nobody on it', () => {
    const varsity = [row('Ana Lima')];
    const { jv } = publish({ varsity, jv: [row('Ana Lima', { careerProfileId: varsity[0].careerProfileId, careerId: varsity[0].careerId })] });
    expect(jv).toMatchObject({ record: 'maxpreps', players: [], elsewhere: 1 });
    expect(publish({ varsity }).jv).toMatchObject({ record: null, players: [], elsewhere: 0 });
  });

  it('a varsity row a school source says is JV is not a varsity row', () => {
    const rows = [row('Ana Lima'), row('Bea Ortiz')];
    const { varsity, jv } = publish({ varsity: rows, records: [record(rows[1], { level: 'jv' })] });
    expect(varsity.players.map((l) => l.name)).toEqual(['Ana Lima']);
    expect(varsity.elsewhere).toBe(1);
    expect(jv.players).toEqual([]);
  });
});

describe('the freshman squad', () => {
  it('is absent from a build handed neither freshman file', () => {
    expect(publish({ varsity: [row('Ana Lima')] }).freshman).toBeUndefined();
  });

  it("is MaxPreps' freshman page, each row a person filed under the freshman level", () => {
    const { freshman } = publish({ varsity: [row('Ana Lima')], freshman: [row('Fay Chu', { jersey: '3', grade: 9 }), row('Gia Bell', { jersey: '5', grade: 9 })] });
    expect(freshman?.record).toBe('maxpreps');
    expect(freshman?.players.map(shown)).toEqual(['Fay Chu #3 9 -', 'Gia Bell #5 9 -']);
    expect(freshman?.players[0].from.jersey).toEqual({ src: 'maxpreps-freshman-roster' });
    expect(freshman?.players.every((l) => l.playerId !== null && l.maxpreps !== null)).toBe(true);
    expect(freshman?.lists).toEqual([{ source: 'maxpreps', url: 'https://www.maxpreps.com/alpha/freshman/roster/', readAt: '2026-12-05T15:00:00.000Z', status: 'ok', count: 2, unlisted: 0 }]);
  });

  it('leaves off, and counts, the players on the varsity and JV squads (a freshman page that carries the JV)', () => {
    const { freshman, jv } = publish({
      varsity: [row('Ana Lima')],
      jv: [row('Bea Ortiz', { jersey: '7' })],
      freshman: [row('Bea Ortiz', { jersey: '7' }), row('Fay Chu', { jersey: '3' })],
      schoolJv: [],
    });
    expect(jv.players.map((l) => l.name)).toEqual(['Bea Ortiz']);
    expect(freshman?.players.map((l) => l.name)).toEqual(['Fay Chu']);
    expect(freshman?.elsewhere).toBe(1);
  });

  it("leaves off MaxPreps' stand-ins no source names, on the freshman and the JV page (Riordan basketball, 2026-12-15)", () => {
    const { freshman, jv } = publish({
      jv: [row('Player Name', { jersey: '10' }), row('Bea Ortiz', { jersey: '7' })],
      freshman: [row("Player Name B'S", { jersey: '20' }), row('Player #4', { firstName: null, lastName: 'Player #4', jersey: '4' }), row('Fay Chu', { jersey: '3' })],
    });
    expect(jv.players.map((l) => l.name)).toEqual(['Bea Ortiz']);
    expect(freshman?.players.map((l) => l.name)).toEqual(['Fay Chu']);
    expect(freshman?.elsewhere).toBe(0);
    expect(freshman?.lists[0].count).toBe(1);
  });

  it('is a page whose every player is on a squad above: empty, and saying so', () => {
    const { freshman } = publish({ jv: [row('Bea Ortiz')], freshman: [row('Bea Ortiz')] });
    expect(freshman).toMatchObject({ record: 'maxpreps', players: [], elsewhere: 1 });
  });

  it("takes the school's own lists where MaxPreps lists nobody, two teams' lists as one, each line naming its team", () => {
    const { freshman } = publish({
      varsity: [row('Ana Lima')],
      freshman: [],
      schoolFreshman: [
        { squad: 'Freshman A', players: [{ name: 'Fay Chu', jersey: '0', grade: 9 }, { name: 'Gia Bell', jersey: '1', grade: 9 }] },
        { squad: 'Freshman B', players: [{ name: 'Hal Diaz', jersey: '0', grade: 9 }] },
      ],
    });
    expect(freshman?.record).toBe('school');
    expect(freshman?.players.map((l) => [l.name, l.jersey, l.squadName])).toEqual([
      ['Fay Chu', '0', 'Freshman A'],
      ['Gia Bell', '1', 'Freshman A'],
      ['Hal Diaz', '0', 'Freshman B'],
    ]);
    expect(freshman?.players[0].from.name).toEqual({ src: 'school-freshman-roster' });
    expect(freshman?.lists.map((l) => [l.source, l.count, l.readAt])).toEqual([['school', 3, '2026-12-15'], ['maxpreps', 0, '2026-12-05T15:00:00.000Z']]);
  });

  it("names no team on the lines of a school that fields one, and shows the fuller list (the school's on a tie)", () => {
    const one = publish({ freshman: [row('Fay Chu')], schoolFreshman: [{ squad: null, players: [{ name: 'Fay Chu' }, { name: 'Gia Bell' }] }] });
    expect(one.freshman?.record).toBe('school');
    expect(one.freshman?.players.map((l) => [l.name, l.squadName ?? null])).toEqual([['Fay Chu', null], ['Gia Bell', null]]);
    // Fay Chu's MaxPreps row is the same person: its MaxPreps row backs the school list's line.
    expect(one.freshman?.players[0].maxpreps?.athleteIds).toHaveLength(1);
    const tie = publish({ freshman: [row('Fay Chu')], schoolFreshman: [{ squad: null, players: [{ name: 'Fay Chu' }] }] });
    expect(tie.freshman?.record).toBe('school');
    const fuller = publish({ freshman: [row('Fay Chu'), row('Gia Bell')], schoolFreshman: [{ squad: null, players: [{ name: 'Fay Chu' }] }] });
    expect(fuller.freshman?.record).toBe('maxpreps');
  });
});
