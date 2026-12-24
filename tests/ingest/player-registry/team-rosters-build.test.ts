/**
 * src/ingest/player-registry/team-rosters-build.ts on made-up rows: which list says who is on a squad, who each row is, what a
 * line shows and what it keeps as a disagreement. Each case goes the whole way a real build does, from the source
 * files' shapes through the registry to the squads, so a rule here is a rule of `pnpm build-players`.
 */
import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../src/ingest/player-registry/build/build-registry';
import type { PlayerIdentity } from '../../../src/ingest/player-registry/registry-schema';
import { currentSeasonSightings } from '../../../src/ingest/player-registry/registry-sources';
import { buildTeamRosters } from '../../../src/ingest/player-registry/team-rosters-build';
import { formatTeamRosters, TeamRostersFileSchema, type RosterLine, type Squad } from '../../../src/domain/players/team-rosters-schema';

const NO_IDENTITY: PlayerIdentity = { notes: [], sameAs: [], rowSplits: [], distinct: [], notSame: [], names: [] };
const SCHOOL = 'https://school.test/roster';
const NEWS = 'https://news.test/story';

let n = 0;
/** A MaxPreps roster row: its own athlete and career ids unless given. */
function row(fullName: string, over: Record<string, unknown> = {}) {
  n += 1;
  const [firstName, ...last] = fullName.split(' ');
  return {
    athleteId: `a${n}`, careerProfileId: `guid-${n}`, careerId: `c${n}`, careerUrl: `https://www.maxpreps.com/athlete/c${n}`,
    firstName, lastName: last.join(' ') || null, fullName, jersey: null as string | null, grade: null as number | null,
    positions: [] as string[], height: null as string | null, isCaptain: false, ...over,
  };
}
type Row = ReturnType<typeof row>;

/** An overlay record for a row: every field blank unless given. */
function record(r: Row, over: Record<string, unknown> = {}) {
  return { athleteId: r.athleteId, fullName: r.fullName, sourceName: null, level: null, grade: null, positions: null, jersey: null, height: null, conflicts: [], ...over };
}

interface Files {
  varsity?: Row[];
  jv?: Row[] | null;
  /** Overlay records for the team's MaxPreps rows. */
  records?: ReturnType<typeof record>[];
  /** The school's own varsity list (otherRosters `listed`). */
  listed?: Array<{ firstName: string; lastName: string; position: string | null; jersey?: string; grade?: number; height?: string; captain?: boolean; source?: string }>;
  /** The list is one this site put together (otherRosters `assembledHere`). */
  assembled?: boolean;
  /** The school's own JV list. */
  schoolJv?: Array<{ name: string; jersey?: string | null; grade?: number | null; position?: string | null; height?: string | null; captain?: boolean }>;
  listOfRecord?: { varsity?: 'maxpreps' | 'school'; jv?: 'maxpreps' | 'school'; basis: string };
  /** Another page's grade for a player of the school's list (the overlay's `listedFills`). */
  listedFills?: Array<{
    firstName: string;
    lastName: string;
    grade?: { value: number; derived: boolean; kind: string; source: string; confidence: string; note: string | null };
    positions?: { value: string[]; kind: string; source: string; confidence: string; note: string | null };
    height?: { value: string; inches: number; kind: string; source: string; confidence: string; note: string | null };
  }>;
  /** The official names a person decided (data/player-identity.json `names`). */
  names?: PlayerIdentity['names'];
  /** MaxPreps' freshman page; absent: the build has no freshman level. */
  freshman?: Row[] | null;
  /** The school's own freshman lists, one per team it fields (`squad` names it where it fields two). */
  schoolFreshman?: Array<{ squad: string | null; players: Array<{ name: string; jersey?: string | null; grade?: number | null }> }>;
}

/** One team ("alpha", field hockey, 26-27) built from the files given, and what the build warned of. */
function build(files: Files): { varsity: Squad; jv: Squad; freshman?: Squad; warnings: string[]; unplaced: string[] } {
  const capture = (players: Row[], level: string) => ({
    season: '26-27', fetchedAt: '2026-12-05T15:00:00.000Z',
    teams: [{ slug: 'alpha', status: players.length ? ('ok' as const) : ('empty' as const), rosterUrl: `https://www.maxpreps.com/alpha/${level}/roster/`, fetchedAt: '2026-12-05T15:00:00.000Z', players }],
  });
  const rosters = capture(files.varsity ?? [], 'varsity');
  const jvRosters = files.jv === null || files.jv === undefined ? null : capture(files.jv, 'jv');
  const overlay = {
    season: '26-27', capturedAt: '2026-12-05',
    teams: [{
      slug: 'alpha',
      players: files.records ?? [],
      ...(files.listed ? { otherRosters: { status: 'listed', checkedOn: '2026-11-26', source: SCHOOL, summary: 'the list', ...(files.assembled ? { assembledHere: true as const } : {}), players: files.listed } } : {}),
      ...(files.listOfRecord ? { listOfRecord: files.listOfRecord } : {}),
      ...(files.listedFills ? { listedFills: files.listedFills } : {}),
    }],
  };
  const schoolJvLists = files.schoolJv
    ? { teams: [{ slug: 'alpha', pageUrl: `${SCHOOL}/jv`, season: '2026-27', checkedOn: '2026-11-20', players: files.schoolJv.map((p) => ({ jersey: null, grade: null, position: null, height: null, captain: false, ...p })) }] }
    : null;
  const freshmanRosters = files.freshman === null || files.freshman === undefined ? null : capture(files.freshman, 'freshman');
  const schoolFreshmanLists = files.schoolFreshman
    ? {
        teams: files.schoolFreshman.map((t) => ({
          slug: 'alpha', squad: t.squad, pageUrl: null, season: '2026-27', checkedOn: '2026-12-15',
          players: t.players.map((p) => ({ jersey: null, grade: null, position: null, height: null, captain: false, ...p })),
        })),
      }
    : null;
  const identity: PlayerIdentity = { ...NO_IDENTITY, names: files.names ?? [] };
  const { sightings } = currentSeasonSightings(
    { sport: 'field-hockey', rosters, jvRosters, freshmanRosters, enrichment: overlay, playerStats: null, jvSchoolSites: schoolJvLists, freshmanSchoolSites: schoolFreshmanLists },
    identity,
  );
  const registry = buildRegistry({ previous: null, identity, built: [{ sport: 'field-hockey', season: '26-27' }], sightings, builtBy: 'test' });
  const warnings: string[] = [];
  const file = buildTeamRosters(
    { sport: 'field-hockey', builtBy: 'test', registry, rosters, jvRosters, overlay, schoolJvLists, freshmanRosters, schoolFreshmanLists },
    { onWarning: (w) => warnings.push(w) },
  );
  expect(TeamRostersFileSchema.parse(JSON.parse(formatTeamRosters(file)))).toEqual(file);
  return { ...file.teams[0], warnings, unplaced: file.unplaced.map((u) => `${u.name}: ${u.what}`) };
}

const shown = (l: RosterLine) => `${l.name} #${l.jersey ?? '-'} ${l.grade ?? '-'} ${l.positions.join('/') || '-'}`;
const cite = (overrides: Record<string, unknown>) => ({ kind: 'news', source: NEWS, ...overrides });

describe('which list says who is on a squad', () => {
  it('varsity: MaxPreps where it lists anyone, each row a person of the registry', () => {
    const { varsity } = build({ varsity: [row('Ana Lima', { jersey: '4', grade: 11, positions: ['F'] }), row('Bea Ortiz')] });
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
    const { varsity } = build({ listed: [{ firstName: 'Ana', lastName: 'Lima', position: 'GK', jersey: '1', grade: 12, captain: true }, { firstName: 'Bea', lastName: 'Ortiz', position: null }] });
    expect(varsity.record).toBe('school');
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #1 12 GK', 'Bea Ortiz #- - -']);
    expect(varsity.players[0]).toMatchObject({ captain: true, maxpreps: null, firstName: 'Ana', lastName: 'Lima', from: { name: { src: 'school-roster', url: SCHOOL }, grade: { src: 'school-roster', url: SCHOOL } } });
    expect(varsity.players.every((l) => l.playerId !== null)).toBe(true);
    expect(varsity.lists.map((l) => [l.source, l.count, l.status ?? null])).toEqual([['school', 2, null], ['maxpreps', 0, 'empty']]);
  });

  it('varsity: a list put together here is its own source, each name read from the page that places the player and each value from its own', () => {
    const PAST = 'https://www.maxpreps.com/alpha/25-26/roster/';
    const fill = { confidence: 'medium', note: null };
    const { varsity } = build({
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
    const { varsity } = build({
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
    const { varsity } = build({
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
    const { varsity, warnings } = build(files);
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
    const empty = build({ ...files, listed: undefined });
    expect(empty.varsity).toMatchObject({ record: 'maxpreps', chosenBy: 'rule' });
    expect(empty.warnings).toEqual(['alpha: listOfRecord names the school list for varsity, which names nobody: the rule decides']);
  });

  it('JV: the fuller list once the varsity players are taken out, the school\'s on a tie', () => {
    const varsity = [row('Ana Lima')];
    const jv = [row('Ana Lima', { careerProfileId: varsity[0].careerProfileId, careerId: varsity[0].careerId }), row('Bea Ortiz', { jersey: '7', grade: 9 }), row('Cy Park')];
    const fuller = build({ varsity, jv, schoolJv: [{ name: 'Bea Ortiz' }] });
    expect(fuller.jv).toMatchObject({ record: 'maxpreps', elsewhere: 1 });
    expect(fuller.jv.players.map((l) => l.name)).toEqual(['Bea Ortiz', 'Cy Park']);
    expect(fuller.jv.lists.map((l) => [l.source, l.count])).toEqual([['maxpreps', 2], ['school', 1]]);

    const tie = build({ varsity, jv, schoolJv: [{ name: 'Cy Park', position: 'Midfield' }, { name: 'Bea Ortiz' }] });
    expect(tie.jv.record).toBe('school');
    // The school's order and names; MaxPreps' number and grade where the school gives none.
    expect(tie.jv.players.map(shown)).toEqual(['Cy Park #- - Midfield', 'Bea Ortiz #7 9 -']);
    expect(tie.jv.players[1].from.jersey).toEqual({ src: 'maxpreps-jv-roster', url: 'https://www.maxpreps.com/alpha/jv/roster/' });
    expect(tie.jv.players[1].lastName).toBe('Ortiz');

    const curated = build({ varsity, jv, schoolJv: [{ name: 'Cy Park' }, { name: 'Bea Ortiz' }], listOfRecord: { jv: 'maxpreps', basis: 'the school page is last season\'s' } });
    expect(curated.jv).toMatchObject({ record: 'maxpreps', chosenBy: 'curated' });
  });

  it('JV: a list whose every player is on varsity is still the list, with nobody on it', () => {
    const varsity = [row('Ana Lima')];
    const { jv } = build({ varsity, jv: [row('Ana Lima', { careerProfileId: varsity[0].careerProfileId, careerId: varsity[0].careerId })] });
    expect(jv).toMatchObject({ record: 'maxpreps', players: [], elsewhere: 1 });
    expect(build({ varsity }).jv).toMatchObject({ record: null, players: [], elsewhere: 0 });
  });

  it('a varsity row a school source says is JV is not a varsity row', () => {
    const rows = [row('Ana Lima'), row('Bea Ortiz')];
    const { varsity, jv } = build({ varsity: rows, records: [record(rows[1], { level: 'jv' })] });
    expect(varsity.players.map((l) => l.name)).toEqual(['Ana Lima']);
    expect(varsity.elsewhere).toBe(1);
    expect(jv.players).toEqual([]);
  });
});

describe('who a row is', () => {
  it('two rows of one list that are one person are one line, with what either row gives', () => {
    const first = row('Ana Lima', { jersey: '4' });
    const again = row('Ana Lima', { careerId: first.careerId, careerProfileId: first.careerProfileId, grade: 11, isCaptain: true });
    const { varsity } = build({ varsity: [first, row('Bea Ortiz'), again] });
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #4 11 -', 'Bea Ortiz #- - -']);
    expect(varsity.players[0]).toMatchObject({ captain: true, maxpreps: { athleteIds: [first.athleteId, again.athleteId] } });
    expect(varsity.lists[0].count).toBe(2);
    expect(varsity.players[0].conflicts).toEqual([]);
  });

  it('what the second of two such rows says differently is kept as a disagreement of the list with itself', () => {
    // Milpitas basketball's MaxPreps roster has one player as #12 and, on another row, as #20.
    const first = row('Ana Lima', { jersey: '12', positions: ['M'] });
    const again = row('Ana Lima', { careerId: first.careerId, careerProfileId: first.careerProfileId, jersey: '20', grade: 12, positions: ['M'] });
    const { varsity } = build({ varsity: [first, again] });
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #12 12 M']);
    expect(varsity.players[0].conflicts).toEqual([{ field: 'jersey', kept: '12', other: '20', src: 'maxpreps-roster', url: varsity.lists[0].url }]);
  });

  it("MaxPreps' numbered stand-in is a line of its own until a source names it", () => {
    const stand = row('Player #11', { firstName: null, lastName: 'Player #11', jersey: '11', careerId: null, careerProfileId: null });
    const unnamed = build({ varsity: [stand] }).varsity.players[0];
    expect(unnamed).toMatchObject({ playerId: null, key: `row:maxpreps:varsity:${stand.athleteId}`, name: 'Player #11', jersey: '11', from: { name: null } });

    const named = build({ varsity: [stand], records: [record(stand, { name: cite({ value: 'Ana Lima', firstName: 'Ana', lastName: 'Lima' }) })] }).varsity.players[0];
    expect(named).toMatchObject({ name: 'Ana Lima', firstName: 'Ana', lastName: 'Lima', jersey: '11', from: { name: { src: 'enrichment', kind: 'news', url: NEWS } } });
    expect(named.playerId).not.toBeNull();

    // A name is for the stand-in only: a row MaxPreps names keeps its name, and the build says the record's was left out.
    const real = row('Ana Lima');
    const renamed = build({ varsity: [real], records: [record(real, { name: cite({ value: 'Ann Other', firstName: 'Ann', lastName: 'Other' }) })] });
    expect(renamed.varsity.players[0]).toMatchObject({ name: 'Ana Lima', from: { name: { src: 'maxpreps-roster' } } });
    expect(renamed.unplaced).toEqual(['Ana Lima: name would overwrite a MaxPreps name']);
  });

  it('a name two rows of a school list share under two numbers names neither of them', () => {
    const { jv } = build({ varsity: [row('Zed Quay')], schoolJv: [{ name: 'Ana Lima', jersey: '3' }, { name: 'Ana Lima', jersey: '9' }, { name: 'Bea Ortiz' }] });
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
    const { varsity } = build({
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
    const { varsity } = build(files);
    expect(varsity.record).toBe('school');
    expect(varsity.players.map(shown)).toEqual(['Ana Lima #- 11 -', 'Bea Ortiz #- 12 -', 'Cy Park #- - -']);
    const [ana, bea] = varsity.players;
    expect(ana.from.grade).toEqual({ src: 'enrichment', kind: 'hudl', url: HUDL, derived: true });
    expect(ana.conflicts).toEqual([]);
    // The list states Bea's grade: it is shown, and the other page's is kept as the disagreement.
    expect(bea.from.grade).toEqual({ src: 'school-roster', url: SCHOOL });
    expect(bea.conflicts).toMatchObject([{ field: 'grade', kept: '12', other: '11', src: 'enrichment', kind: 'hudl', url: HUDL }]);

    // Once MaxPreps lists the team the recorded grade still fills the player's blank there.
    const listedToo = build({ ...files, varsity: [row('Ana Lima', { jersey: '4' })] });
    expect(listedToo.varsity.record).toBe('maxpreps');
    expect(listedToo.varsity.players.map(shown)).toEqual(['Ana Lima #4 11 -']);
  });

  it("the official name, wherever the list spells the player otherwise; the list's spelling is listedAs", () => {
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Jing Yi Wang', official: 'Jingyi Wang', basis: 'the school spells it so' }] as PlayerIdentity['names'];
    const { varsity } = build({ varsity: [row('Jing Yi Wang', { jersey: '1' }), row('Bea Ortiz')], names });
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
    const { varsity } = build({ varsity: [r], records: [record(r, { sourceName: 'Anna Lima' })], names });
    expect(varsity.players[0]).toMatchObject({ name: 'Ana Lima', listedAs: null, alsoSpelled: 'Anna Lima', from: { name: { src: 'maxpreps-roster' } } });
  });

  it("the official name read from the other list where it spells it so, and a last name of two words kept whole", () => {
    const names = [{ sport: 'field-hockey', team: 'alpha', name: 'Zuri Stclair', official: 'Zuri St. Clair', basis: 'the player says so' }] as PlayerIdentity['names'];
    const { varsity } = build({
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
    const { jv } = build({ varsity: [r, row('Bea Ortiz')], records: [record(r, { level: 'jv', sourceName: 'Anna Lima' })], schoolJv: [{ name: 'Anna Lima', jersey: '4' }], names });
    expect(jv.record).toBe('school');
    const ana = jv.players.find((l) => l.name === 'Ana Lima');
    expect(ana).toMatchObject({ listedAs: 'Anna Lima', from: { name: { src: 'maxpreps-roster' } } });
  });

  it("the official name read from the season's JV page where the varsity list cuts the last name to its initial (Wilcox, PR #313 review)", () => {
    const v = row('Piper M', { jersey: '6' });
    const { varsity } = build({ varsity: [v, row('Bea Ortiz')], jv: [row('Piper MacMahon', { careerId: v.careerId, jersey: '6' }), row('Cy Park')] });
    const piper = varsity.players.find((l) => l.listedAs === 'Piper M');
    expect(piper).toMatchObject({ name: 'Piper MacMahon', firstName: 'Piper', lastName: 'MacMahon', from: { name: { src: 'maxpreps-jv-roster' } } });
  });

  it('a recorded disagreement is kept beside the value shown, and is gone once the list agrees', () => {
    const r = row('Ana Lima', { jersey: '4', grade: 11 });
    const conflict = (other: string) => record(r, { conflicts: [cite({ field: 'jersey', other })] });
    expect(build({ varsity: [r], records: [conflict('14')] }).varsity.players[0].conflicts).toEqual([{ field: 'jersey', kept: '4', other: '14', src: 'enrichment', kind: 'news', url: NEWS }]);
    expect(build({ varsity: [r], records: [conflict('4')] }).varsity.players[0].conflicts).toEqual([]);
  });

  it("a grade a page shows the list is behind on is the grade shown, and the list's own becomes the disagreement", () => {
    const r = row('Ana Lima', { grade: 11 });
    const behind = (over: Record<string, unknown> = {}) => record(r, { conflicts: [cite({ field: 'grade', other: '12', rosterBehind: true, ...over })] });
    const line = build({ varsity: [r], records: [behind()] }).varsity.players[0];
    expect(line.grade).toBe(12);
    expect(line.from.grade).toEqual({ src: 'enrichment', kind: 'news', url: NEWS, preferred: true });
    expect(line.conflicts).toEqual([{ field: 'grade', kept: '12', other: '11', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listBehind: true }]);

    // The list caught up: settled.
    const caughtUp = row('Ana Lima', { grade: 12 });
    const settled = build({ varsity: [caughtUp], records: [{ ...behind(), athleteId: caughtUp.athleteId }] }).varsity.players[0];
    expect(settled).toMatchObject({ grade: 12, from: { grade: { src: 'maxpreps-roster' } }, conflicts: [] });

    // The list moved anywhere else: the page no longer explains it, so the list's grade stands and the page's is kept.
    const elsewhere = row('Ana Lima', { grade: 9 });
    const plain = build({ varsity: [elsewhere], records: [{ ...behind(), athleteId: elsewhere.athleteId }] }).varsity.players[0];
    expect(plain.grade).toBe(9);
    expect(plain.conflicts).toEqual([{ field: 'grade', kept: '9', other: '12', src: 'enrichment', kind: 'news', url: NEWS }]);

    // A grade the list does not show is not last season's grade: the marker is left out, and the build says so.
    const blank = row('Ana Lima');
    const unmarked = build({ varsity: [blank], records: [{ ...behind(), athleteId: blank.athleteId }] });
    expect(unmarked.unplaced).toEqual(["Ana Lima: rosterBehind says MaxPreps shows last season's grade, but MaxPreps shows no grade"]);
  });

  it("a school's list of record with no grades: the grade MaxPreps fills may be the one a page shows is behind (Scotts Valley, 2026-12-16)", () => {
    const r = row('Ana Lima', { jersey: '4', grade: 10 });
    const behind = record(r, { conflicts: [cite({ field: 'grade', other: '11', rosterBehind: true })] });
    const { varsity } = build({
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
    const built = build({ varsity: [r], records: [prefer()] });
    const line = built.varsity.players[0];
    expect(shown(line)).toBe('Ana Lima #14 11 F');
    expect(line.from.jersey).toEqual({ src: 'enrichment', kind: 'news', url: NEWS, preferred: true });
    // The other fields are still the list's.
    expect(line.from).toMatchObject({ grade: { src: 'maxpreps-roster' }, positions: { src: 'maxpreps-roster' } });
    expect(line.conflicts).toEqual([{ field: 'jersey', kept: '14', other: '4', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listOverruled: true }]);
    expect(built.unplaced).toEqual([]);

    // A position, in the list's own codes.
    const position = build({ varsity: [r], records: [record(r, { conflicts: [cite({ field: 'position', kept: 'F', other: 'M, D', note: 'why', preferred: true })] })] }).varsity.players[0];
    expect([position.positions, position.conflicts]).toEqual([['M', 'D'], [{ field: 'positions', kept: 'M, D', other: 'F', src: 'maxpreps-roster', url: 'https://www.maxpreps.com/alpha/varsity/roster/', listOverruled: true }]]);

    // The list caught up: settled, nothing to say.
    const caughtUp = row('Ana Lima', { jersey: '14' });
    const settled = build({ varsity: [caughtUp], records: [{ ...prefer(), athleteId: caughtUp.athleteId }] });
    expect(settled.varsity.players[0]).toMatchObject({ jersey: '14', from: { jersey: { src: 'maxpreps-roster' } }, conflicts: [] });
    expect(settled.unplaced).toEqual([]);

    // The list moved to a third value: the mark was against "4", so the list's number stands, the page's is an ordinary
    // disagreement, and the build says a person should read it again.
    const moved = row('Ana Lima', { jersey: '5' });
    const stale = build({ varsity: [moved], records: [{ ...prefer(), athleteId: moved.athleteId }] });
    expect(stale.varsity.players[0].jersey).toBe('5');
    expect(stale.varsity.players[0].conflicts).toEqual([{ field: 'jersey', kept: '5', other: '14', src: 'enrichment', kind: 'news', url: NEWS }]);
    expect(stale.unplaced).toEqual(["Ana Lima: preferred was recorded against MaxPreps' jersey 4, and MaxPreps shows 5"]);
  });

  it('two lists that word one position two ways do not disagree', () => {
    const { jv } = build({
      varsity: [row('Zed Quay')],
      jv: [row('Ana Lima', { positions: ['M'] }), row('Bea Ortiz', { positions: ['D'] })],
      schoolJv: [{ name: 'Ana Lima', position: 'Midfield' }, { name: 'Bea Ortiz', position: 'Forward' }],
    });
    expect(jv.record).toBe('school');
    expect(jv.players.map((l) => [l.positions, l.conflicts.map((c) => `${c.kept}|${c.other}`)])).toEqual([[['Midfield'], []], [['Forward'], ['Forward|D']]]);
  });

  it('a captain is a captain where either list marks one', () => {
    const { jv } = build({ varsity: [row('Zed Quay')], jv: [row('Ana Lima', { isCaptain: true })], schoolJv: [{ name: 'Ana Lima' }] });
    expect(jv.record).toBe('school');
    expect(jv.players[0].captain).toBe(true);
  });
});

describe('the file', () => {
  it('leaves out a file for another season, as the registry build does, and says so', () => {
    const rosters = { season: '27-28', fetchedAt: '2027-11-01T00:00:00.000Z', teams: [{ slug: 'alpha', status: 'ok' as const, rosterUrl: null, fetchedAt: null, players: [row('Ana Lima')] }] };
    const jvRosters = { ...rosters, season: '26-27' };
    const warnings: string[] = [];
    const file = buildTeamRosters({ sport: 'soccer', builtBy: 'test', registry: null, rosters, jvRosters, overlay: null, schoolJvLists: null }, { onWarning: (w) => warnings.push(w) });
    expect(warnings).toEqual(['soccer jv-rosters is for season 26-27, the rosters for 27-28: left out']);
    expect(file.teams[0].jv.record).toBeNull();
    // Without a registry a row is nobody's, and still a line.
    expect(file.teams[0].varsity.players[0]).toMatchObject({ playerId: null, name: 'Ana Lima' });
  });
});

describe('the freshman squad', () => {
  it('is absent from a build handed neither freshman file', () => {
    expect(build({ varsity: [row('Ana Lima')] }).freshman).toBeUndefined();
  });

  it("is MaxPreps' freshman page, each row a person filed under the freshman level", () => {
    const { freshman } = build({ varsity: [row('Ana Lima')], freshman: [row('Fay Chu', { jersey: '3', grade: 9 }), row('Gia Bell', { jersey: '5', grade: 9 })] });
    expect(freshman?.record).toBe('maxpreps');
    expect(freshman?.players.map(shown)).toEqual(['Fay Chu #3 9 -', 'Gia Bell #5 9 -']);
    expect(freshman?.players[0].from.jersey).toEqual({ src: 'maxpreps-freshman-roster' });
    expect(freshman?.players.every((l) => l.playerId !== null && l.maxpreps !== null)).toBe(true);
    expect(freshman?.lists).toEqual([{ source: 'maxpreps', url: 'https://www.maxpreps.com/alpha/freshman/roster/', readAt: '2026-12-05T15:00:00.000Z', status: 'ok', count: 2, unlisted: 0 }]);
  });

  it('leaves off, and counts, the players on the varsity and JV squads (a freshman page that carries the JV)', () => {
    const { freshman, jv } = build({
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
    const { freshman, jv } = build({
      jv: [row('Player Name', { jersey: '10' }), row('Bea Ortiz', { jersey: '7' })],
      freshman: [row("Player Name B'S", { jersey: '20' }), row('Player #4', { firstName: null, lastName: 'Player #4', jersey: '4' }), row('Fay Chu', { jersey: '3' })],
    });
    expect(jv.players.map((l) => l.name)).toEqual(['Bea Ortiz']);
    expect(freshman?.players.map((l) => l.name)).toEqual(['Fay Chu']);
    expect(freshman?.elsewhere).toBe(0);
    expect(freshman?.lists[0].count).toBe(1);
  });

  it('is a page whose every player is on a squad above: empty, and saying so', () => {
    const { freshman } = build({ jv: [row('Bea Ortiz')], freshman: [row('Bea Ortiz')] });
    expect(freshman).toMatchObject({ record: 'maxpreps', players: [], elsewhere: 1 });
  });

  it("takes the school's own lists where MaxPreps lists nobody, two teams' lists as one, each line naming its team", () => {
    const { freshman } = build({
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
    const one = build({ freshman: [row('Fay Chu')], schoolFreshman: [{ squad: null, players: [{ name: 'Fay Chu' }, { name: 'Gia Bell' }] }] });
    expect(one.freshman?.record).toBe('school');
    expect(one.freshman?.players.map((l) => [l.name, l.squadName ?? null])).toEqual([['Fay Chu', null], ['Gia Bell', null]]);
    // Fay Chu's MaxPreps row is the same person: its MaxPreps row backs the school list's line.
    expect(one.freshman?.players[0].maxpreps?.athleteIds).toHaveLength(1);
    const tie = build({ freshman: [row('Fay Chu')], schoolFreshman: [{ squad: null, players: [{ name: 'Fay Chu' }] }] });
    expect(tie.freshman?.record).toBe('school');
    const fuller = build({ freshman: [row('Fay Chu'), row('Gia Bell')], schoolFreshman: [{ squad: null, players: [{ name: 'Fay Chu' }] }] });
    expect(fuller.freshman?.record).toBe('maxpreps');
  });
});
