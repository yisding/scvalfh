/**
 * The volleyball club people (src/ingest/player-registry/club-people.ts): every player of a club's league roster on no school's list,
 * as a person of the registry; what is known of them beyond their rows (data/volleyball/club-people.json,
 * src/ingest/player-registry/club-people-schema.ts); and what a club team's page finds of them (src/store/clubs/club-player-index.ts).
 * That the committed registry and index are what `pnpm build-players` writes is tests/ingest/player-registry/players-registry.test.ts's.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, describe, expect, it, vi } from 'vitest';

import { buildClubPeople, citedRows, classesOfDivision, registrySeason, type ClubPeopleInput } from '../../../src/ingest/player-registry/club-people';
import { CLUB_PEOPLE_FILE, ClubPeopleFileSchema, ClubPlayerRecordSchema, type ClubPlayerRecord } from '../../../src/ingest/player-registry/club-people-schema';
import { buildClubPlayerIndex } from '../../../src/ingest/player-registry/club-player-index-build';
import { readClubPlayerIndex } from '../../../src/store/clubs/club-player-index';
import {
  CLUB_PLAYER_INDEX_PATH,
  ClubPlayerIndexFileSchema,
  indexClubPlayers,
} from '../../../src/domain/clubs/club-player-index';
import { buildRegistry } from '../../../src/ingest/player-registry/build/build-registry';
import { withoutClubPeople } from '../../../src/ingest/player-registry/build/previous-registry';
import { buildSettledRegistry, clubPersonJoins, readAccountsFile, readBuildInput, readPlayersFile, withPreviousClubPeople } from '../../../src/ingest/player-registry/registry-file';
import { PlayersFileSchema, countPlayers, type PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import { settleClubPersonRecords } from '../../../src/ingest/player-registry/rekey-club-people';
import { REPO } from '../../support/helpers';

const roster = (id: number) => `https://tm2sign.com/api/public/scheduler-teams/${id}/roster`;
const copy = (teams: ClubPeopleInput['copy']['teams']): ClubPeopleInput['copy'] => ({
  leagues: [
    { id: 'ncva-power-2026', clubSeason: '2025-26' },
    { id: 'ncva-power-2027', clubSeason: '2026-27' },
  ],
  clubSlugs: { 'tm2-Alpha VBC': 'alpha', 'tm2-Beta VBC': 'beta' },
  teams,
});
const team = (league: string, division: string, id: number, club: string, players: Array<[string, string, number?]>) => ({
  league,
  division,
  url: roster(id),
  clubId: club,
  players: players.map(([firstName, lastName, number]) => ({ firstName, lastName, ...(number !== undefined ? { number } : {}) })),
});
const input = (over: Partial<ClubPeopleInput>): ClubPeopleInput => ({
  sport: 'volleyball',
  copy: copy([]),
  ties: [],
  joins: [],
  accounts: [],
  previous: null,
  taken: new Set(),
  ...over,
});
const registryOf = (players: PlayersFile['players']): PlayersFile => ({ ...readPlayersFile(REPO)!, players, review: [], counts: countPlayers(players, 0) });

describe('the rules', () => {
  it('reads a club season as the registry\'s, and an age group as the classes it admits', () => {
    expect(registrySeason('2025-26')).toBe('25-26');
    expect(registrySeason('2025')).toBeNull();
    // 16s of 2025-26: the classes of 2027 and 2028, and two younger playing up.
    expect(classesOfDivision('2025-26', '16s')).toEqual({ first: 2027, last: 2030 });
    expect(classesOfDivision('2026-27', '18s')).toEqual({ first: 2026, last: 2029 });
    expect(classesOfDivision('2025-26', 'Open')).toBeNull();
  });

  it('finds the rows a school player\'s club tie cites, by the roster and the name it lists her under', () => {
    const cited = citedRows([
      { playerId: 'p0000000001', name: 'Ann Lee', sources: [{ kind: 'league-roster', url: roster(1), rosterName: 'Annie Lee' }, { kind: 'hudl', url: 'https://www.hudl.com/profile/1' }] },
      { playerId: 'p0000000002', name: 'Bo Park', sources: [{ kind: 'league-roster', url: roster(1) }] },
    ]);
    expect([...cited]).toEqual([
      [`${roster(1)}\nannielee`, 'p0000000001'],
      [`${roster(1)}\nbopark`, 'p0000000002'],
    ]);
    // Two players' ties citing one row: still cited, but nobody's; one player's two ties citing it: hers.
    const twice = citedRows([
      { playerId: 'p0000000001', name: 'Ann Lee', sources: [{ kind: 'league-roster', url: roster(1) }] },
      { playerId: 'p0000000001', name: 'Ann Lee', sources: [{ kind: 'league-roster', url: roster(1) }] },
      { playerId: 'p0000000002', name: 'Bo Park', sources: [{ kind: 'league-roster', url: roster(1) }] },
      { playerId: 'p0000000003', name: 'Bo Park', sources: [{ kind: 'league-roster', url: roster(1) }] },
    ]);
    expect([...twice]).toEqual([
      [`${roster(1)}\nannlee`, 'p0000000001'],
      [`${roster(1)}\nbopark`, null],
    ]);
  });
});

describe('buildClubPeople', () => {
  it('makes a person of each uncited row, one across the club seasons of one club and name', () => {
    const { people } = buildClubPeople(
      input({
        copy: copy([
          team('ncva-power-2026', '15s', 1, 'Alpha VBC', [['Ann', 'Lee', 7], ['Bo', 'Park', 3]]),
          team('ncva-power-2027', '16s', 2, 'Alpha VBC', [['Ann', 'Lee', 9]]),
          team('ncva-power-2026', '15s', 3, 'Gamma VBC', [['Cy', 'Diaz']]), // a club with no record: nobody
        ]),
        ties: [{ playerId: 'p0000000009', name: 'Bo Park', sources: [{ kind: 'league-roster', url: roster(1) }] }],
      }),
    );
    expect(people.map((p) => p.name)).toEqual(['Ann Lee']);
    const [ann] = people;
    expect(ann.id).toMatch(/^p[0-9a-f]{10}$/);
    expect(ann.identifiers).toEqual([{ kind: 'club-roster', sport: 'volleyball', club: 'alpha', name: 'annlee' }]);
    expect(ann.stints.map((s) => [s.season, s.team, s.level, s.jersey, s.observations[0].url])).toEqual([
      ['25-26', 'alpha', 'club', '7', roster(1)],
      ['26-27', 'alpha', 'club', '9', roster(2)],
    ]);
    expect(ann.classOf).toBeNull(); // a roster gives no class
    // Valid as the registry's own: the people are appended to it.
    const parsed = PlayersFileSchema.safeParse(registryOf(people));
    expect(parsed.error?.issues ?? []).toEqual([]);
  });

  it('keeps two teams of one season, or two age groups no class can play in, as two people', () => {
    const { people } = buildClubPeople(
      input({
        copy: copy([
          team('ncva-power-2026', '14s', 1, 'Alpha VBC', [['Mia', 'Chen']]),
          team('ncva-power-2026', '17s', 2, 'Alpha VBC', [['Mia', 'Chen']]),
          team('ncva-power-2026', '16s', 3, 'Beta VBC', [['Mia', 'Chen']]), // another club: another person
        ]),
      }),
    );
    expect(people).toHaveLength(3);
    expect(people.flatMap((p) => p.identifiers.map((i) => (i.kind === 'club-roster' ? `${i.club} ${i.roster ?? ''}` : ''))).sort()).toEqual([
      `alpha ${roster(1)}`,
      `alpha ${roster(2)}`,
      'beta ',
    ]);
  });

  it('keeps her id from build to build, joins the rows a person says are hers, and hands her id on to a school player who takes her rows', () => {
    const first = buildClubPeople(
      input({
        copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2026', '16s', 2, 'Beta VBC', [['Ann', 'Lee'], ['Zoe', 'Ray']])]),
      }),
    );
    const [alpha, beta] = ['alpha', 'beta'].map((club) => first.people.find((p) => p.name === 'Ann Lee' && p.stints[0].team === club)!);
    const zoe = first.people.find((p) => p.name === 'Zoe Ray')!;
    const previous = registryOf(first.people);
    // Rebuilt as it was: the same ids.
    const again = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2026', '16s', 2, 'Beta VBC', [['Ann', 'Lee'], ['Zoe', 'Ray']])]), previous }));
    expect(again.people.map((p) => p.id).sort()).toEqual(first.people.map((p) => p.id).sort());
    // A page names both clubs: one person, the smaller id kept and the other a former id.
    const joined = buildClubPeople(
      input({
        copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2026', '16s', 2, 'Beta VBC', [['Ann', 'Lee'], ['Zoe', 'Ray']])]),
        previous,
        joins: [{ playerId: alpha.id, rows: [{ url: roster(2), name: 'Ann Lee' }] }],
      }),
    );
    const ann = joined.people.filter((p) => p.name === 'Ann Lee');
    expect(ann).toHaveLength(1);
    expect([ann[0].id, ...ann[0].formerIds].sort()).toEqual([alpha.id, beta.id].sort());
    expect(ann[0].stints.map((s) => s.team)).toEqual(['alpha', 'beta']);
    // A school player's tie now cites Zoe's row: her id is his former id; and a row no roster lists keeps its person, gone.
    const later = buildClubPeople(
      input({
        copy: copy([team('ncva-power-2026', '16s', 2, 'Beta VBC', [['Ann', 'Lee'], ['Zoe', 'Ray']])]),
        previous,
        ties: [{ playerId: 'p0000000001', name: 'Zoe Ray', sources: [{ kind: 'league-roster', url: roster(2) }] }],
      }),
    );
    expect([...later.absorbed]).toEqual([[zoe.id, 'p0000000001']]);
    expect(later.people.find((p) => p.id === zoe.id)).toBeUndefined();
    expect(later.people.find((p) => p.id === alpha.id)?.stints.every((s) => s.gone)).toBe(true);
    // Two school players' ties cite Zoe's row: neither takes her id, whichever is read first; she keeps it, gone.
    for (const order of [[1, 2], [2, 1]]) {
      const ties = order.map((n) => ({ playerId: `p000000000${n}`, name: 'Zoe Ray', sources: [{ kind: 'league-roster', url: roster(2) }] }));
      const both = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 2, 'Beta VBC', [['Ann', 'Lee'], ['Zoe', 'Ray']])]), previous, ties }));
      expect(both.absorbed.size).toBe(0);
      expect(both.people.find((p) => p.id === zoe.id)?.stints.every((s) => s.gone)).toBe(true);
    }
  });

  it('keeps her id when a second player of her name on another team of her club splits her, and when the split ends', () => {
    const one = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']])]) }));
    const [ann] = one.people;
    expect(ann.identifiers.map((i) => 'roster' in i)).toEqual([false]);
    const two = buildClubPeople(
      input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2026', '17s', 3, 'Alpha VBC', [['Ann', 'Lee']])]), previous: registryOf(one.people) }),
    );
    const onHerRoster = two.people.find((p) => p.stints[0].observations[0].url === roster(1))!;
    const other = two.people.find((p) => p.stints[0].observations[0].url === roster(3))!;
    expect(onHerRoster.id).toBe(ann.id);
    expect(other.id).not.toBe(ann.id);
    expect(two.people.filter((p) => p.stints.every((s) => s.gone))).toEqual([]);
    // The other team drops its Ann Lee: one identifier of club and name again, and her id with it.
    const back = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']])]), previous: registryOf(two.people) }));
    expect(back.people.find((p) => !p.stints.every((s) => s.gone))?.id).toBe(ann.id);
    // A school player's tie cites her row as a namesake appears on another team: she is his, the namesake new.
    const taken = buildClubPeople(
      input({
        copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2026', '17s', 3, 'Alpha VBC', [['Ann', 'Lee']])]),
        previous: registryOf(one.people),
        ties: [{ playerId: 'p0000000009', name: 'Ann Lee', sources: [{ kind: 'league-roster', url: roster(1) }] }],
      }),
    );
    expect([...taken.absorbed]).toEqual([[ann.id, 'p0000000009']]);
    expect(taken.people.map((p) => p.id)).not.toContain(ann.id);
  });

  it('keeps a curated join when a second player of her name splits her, and a club season no row lists any more, gone, unless a tie cites it', () => {
    const rows = [team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2027', '17s', 2, 'Beta VBC', [['Ann', 'Lee']])];
    const first = buildClubPeople(input({ copy: copy(rows) }));
    const alpha = first.people.find((p) => p.stints[0].team === 'alpha')!;
    const joins = [{ playerId: alpha.id, rows: [{ url: roster(2), name: 'Ann Lee' }] }];
    const joined = buildClubPeople(input({ copy: copy(rows), previous: registryOf(first.people), joins }));
    const [ann] = joined.people;
    expect(joined.people).toHaveLength(1);
    // Alpha's 16s gains a second Ann Lee on its 15s: hers is still the 16s row, joined to Beta's.
    const split = buildClubPeople(
      input({ copy: copy([...rows, team('ncva-power-2026', '15s', 3, 'Alpha VBC', [['Ann', 'Lee']])]), previous: registryOf(joined.people), joins: [{ playerId: ann.id, rows: joins[0].rows }] }),
    );
    const hers = split.people.find((p) => p.id === ann.id)!;
    expect(hers.stints.map((s) => s.team)).toEqual(['alpha', 'beta']);
    expect(hers.stints.flatMap((s) => s.observations.map((o) => o.url))).toEqual([roster(1), roster(2)]);
    // The 2025-26 copy loses her Alpha row; her Beta row still makes her: the Alpha season is kept, gone.
    const later = buildClubPeople(input({ copy: copy([rows[1]]), previous: registryOf(joined.people), joins: [{ playerId: ann.id, rows: joins[0].rows }] }));
    const still = later.people.find((p) => p.id === ann.id)!;
    expect(still.stints.map((s) => [s.team, s.gone ?? false])).toEqual([['alpha', true], ['beta', false]]);
    // A school player's tie still cites the Alpha row the copy no longer lists: that season is his, not carried as hers.
    const stale = buildClubPeople(
      input({
        copy: copy([rows[1]]),
        previous: registryOf(joined.people),
        joins: [{ playerId: ann.id, rows: joins[0].rows }],
        ties: [{ playerId: 'p0000000007', name: 'Ann Lee', sources: [{ kind: 'league-roster', url: roster(1) }] }],
      }),
    );
    expect(stale.people.find((p) => p.id === ann.id)?.stints.map((s) => [s.team, s.gone ?? false])).toEqual([['beta', false]]);
  });

  it('keeps a join a set-aside record held: the next build still makes her one person', () => {
    const rows = [team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']]), team('ncva-power-2027', '17s', 2, 'Beta VBC', [['Ann', 'Lee']])];
    const first = buildClubPeople(input({ copy: copy(rows) }));
    const alpha = first.people.find((p) => p.stints[0].team === 'alpha')!;
    const join = [{ url: roster(2), name: 'Ann Lee' }];
    const joined = buildClubPeople(input({ copy: copy(rows), previous: registryOf(first.people), joins: [{ playerId: alpha.id, rows: join }] }));
    const [ann] = joined.people;
    const registry = registryOf(joined.people);
    const school = (name: string) => ({ name, city: 'San Jose', state: 'CA', team: null });
    const source = { url: 'https://a.test', kind: 'hudl' as const, quote: 'q', statedSchool: null, statedClassYear: 2028, statedClub: 'Alpha VBC' };
    const record = (name: string): ClubPlayerRecord => ({ playerId: ann.id, name: 'Ann Lee', school: school(name), commitment: null, confidence: 'high', sources: [source], basis: 'b' });
    // The second record, the only one holding her join, disagrees on her school: it is set aside, its join is not.
    const settled = settleClubPersonRecords([record('Lincoln High School'), { ...record('Gunn High School'), alsoOn: join }], [], registry);
    expect(settled.toMove.map((r) => r.school?.name)).toEqual(['Gunn High School']);
    const rebuilt = buildClubPeople(input({ copy: copy(rows), previous: registry, joins: clubPersonJoins(settled.players) }));
    expect(rebuilt.people.map((p) => p.id)).toEqual([ann.id]);
    expect(rebuilt.people[0].stints.map((s) => s.team)).toEqual(['alpha', 'beta']);
    // Had the join gone with it, her rows would be two people again.
    expect(buildClubPeople(input({ copy: copy(rows), previous: registry, joins: clubPersonJoins([record('Lincoln High School')]) })).people).toHaveLength(2);
  });

  it('never mints a school player\'s id, and takes a class year from her own pages', () => {
    const plain = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']])]) }));
    const id = plain.people[0].id;
    const dodged = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']])]), taken: new Set([id]) }));
    expect(dodged.people[0].id).not.toBe(id);
    const paged = buildClubPeople(
      input({
        copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee']])]),
        accounts: [{ playerId: id, accounts: [{ platform: 'hudl', url: 'https://www.hudl.com/profile/1', classOf: 2028 }] }],
      }),
    );
    expect(paged.people[0].classOf).toBe(2028);
    expect(paged.people[0].stints[0].observations.map((o) => o.src)).toEqual(['club-roster', 'profile']);
  });

  it('gives a namesake on a team of another age a new id once her rows are gone, and keeps her pages hers', () => {
    // Ann Lee of the 2025-26 18s, class of 2026 by her page.
    const accounts = (id: string) => [{ playerId: id, accounts: [{ platform: 'hudl' as const, url: 'https://www.hudl.com/profile/1', classOf: 2026 }] }];
    const first = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '18s', 1, 'Alpha VBC', [['Ann', 'Lee']])]) }));
    const ann = first.people[0];
    const paged = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '18s', 1, 'Alpha VBC', [['Ann', 'Lee']])]), accounts: accounts(ann.id) }));
    expect(paged.people[0].classOf).toBe(2026);
    // Her row is gone; an Ann Lee appears on the club's 2026-27 14s, which has no place for the class of 2026.
    const later = buildClubPeople(
      input({ copy: copy([team('ncva-power-2027', '14s', 2, 'Alpha VBC', [['Ann', 'Lee']])]), previous: registryOf(paged.people), accounts: accounts(ann.id) }),
    );
    const her = later.people.find((p) => p.id === ann.id)!;
    expect(her.stints.every((s) => s.gone)).toBe(true);
    expect(her.stints.flatMap((s) => s.observations.map((o) => o.url))).toContain('https://www.hudl.com/profile/1');
    const namesake = later.people.find((p) => p.id !== ann.id)!;
    expect(namesake.stints.flatMap((s) => s.observations.map((o) => o.src))).toEqual(['club-roster']);
    // Built again on that, each keeps her id.
    const again = buildClubPeople(
      input({ copy: copy([team('ncva-power-2027', '14s', 2, 'Alpha VBC', [['Ann', 'Lee']])]), previous: registryOf(later.people), accounts: accounts(ann.id) }),
    );
    expect(again.people.map((p) => p.id).sort()).toEqual(later.people.map((p) => p.id).sort());
    // On the 2026-27 18s, which has a place for her class, she is the same Ann Lee: her id.
    const older = buildClubPeople(
      input({ copy: copy([team('ncva-power-2027', '18s', 3, 'Alpha VBC', [['Ann', 'Lee']])]), previous: registryOf(paged.people), accounts: accounts(ann.id) }),
    );
    expect(older.people.map((p) => p.id)).toEqual([ann.id]);
  });
});

describe('a settling pass of the registry build', () => {
  // `buildSettledRegistry` builds again on its own school registry when a build moved a person to another row. That
  // registry has no club people; their pages are filed under them all the same, and must not read as nobody's.
  it('builds on the school registry with the club people it had before, and files their pages under none of its rows', { timeout: 60_000 }, () => {
    const previous = readPlayersFile(REPO)!;
    const { previous: school, clubIds } = withoutClubPeople(previous);
    expect(clubIds.size).toBeGreaterThan(0);
    const clubPaged = readAccountsFile(REPO)!.players.filter((p) => clubIds.has(p.playerId));
    expect(clubPaged.length).toBeGreaterThan(0);
    expect(() => buildRegistry(readBuildInput(REPO, 'test', {}, school!))).toThrow(/no player of the registry/);
    const onto = withPreviousClubPeople(school!, previous);
    expect(withoutClubPeople(onto).clubIds).toEqual(clubIds);
    expect(buildRegistry(readBuildInput(REPO, 'test', {}, onto)).players.map((p) => p.id)).toEqual(school!.players.map((p) => p.id));
  });
});

describe('a club person a new club tie takes', () => {
  // A school player's new tie cites Amelia Matthews' only row: she is his now, her id a former id of his, and her
  // page filed under her (data/player-accounts.json) speaks for him in the same build, not only in the next.
  it('is the school player\'s, with her pages, in one build', { timeout: 120_000 }, () => {
    const clubs = JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/clubs.json'), 'utf8')) as { memberships: Array<Record<string, unknown>> };
    const tie = {
      playerId: 'p8825904bad',
      name: 'Kaylin McCulloch',
      club: 'absolute-volleyball-club',
      clubTeam: null,
      status: 'unknown',
      asOf: null,
      confidence: 'medium',
      sources: [{ url: roster(245874), kind: 'league-roster', quote: 'Absolute | Matthews, Amelia', statedSchool: null, statedClassYear: null, sourceDate: '2025-26', rosterName: 'Amelia Matthews' }],
      basis: 'A test tie.',
    };
    const { registry } = buildSettledRegistry(REPO, 'test', { 'data/volleyball/clubs.json': { ...clubs, memberships: [...clubs.memberships, tie] } });
    const him = registry.players.find((p) => p.id === 'p8825904bad')!;
    expect(him.formerIds).toContain('p0007d05478');
    expect(registry.players.find((p) => p.id === 'p0007d05478')).toBeUndefined();
    expect(him.stints.flatMap((s) => s.observations.map((o) => o.url))).toContain('https://www.hudl.com/profile/21542123');
  });
});

describe('data/volleyball/club-people.json', () => {
  const file = ClubPeopleFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, CLUB_PEOPLE_FILE), 'utf8')));
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('validates, and names only schools of the volleyball build', async () => {
    vi.stubEnv('SCVAL_SPORT', 'volleyball');
    vi.resetModules();
    const { TEAMS } = await import('../../../src/catalog/teams/teams');
    const schools = new Set(TEAMS.map((t) => t.slug));
    expect(schools.has('mitty')).toBe(true);
    for (const p of file.players) if (p.school?.team) expect(schools.has(p.school.team), `${p.name}: ${p.school.team}`).toBe(true);
  });

  it('takes a record only with a page behind what it says, and never a middle school or a placeholder', () => {
    const record = {
      playerId: 'p0000000001',
      name: 'Ann Lee',
      school: { name: 'Lincoln High School', city: 'San Jose', state: 'CA', team: null },
      commitment: null,
      confidence: 'high',
      sources: [{ url: 'https://www.hudl.com/profile/1', kind: 'hudl', quote: 'Girls Varsity Volleyball, Lincoln High School', statedSchool: 'Lincoln High School', statedClassYear: 2028, statedClub: 'Alpha VBC' }],
      basis: 'Her Hudl profile lists her club team and her school\'s varsity team.',
    };
    expect(ClubPlayerRecordSchema.safeParse(record).success).toBe(true);
    expect(ClubPlayerRecordSchema.safeParse({ ...record, school: null }).success).toBe(false); // says nothing
    expect(ClubPlayerRecordSchema.safeParse({ ...record, sources: [] }).success).toBe(false);
    expect(ClubPlayerRecordSchema.safeParse({ ...record, school: { ...record.school, name: 'Bernal Middle School' } }).success).toBe(false);
    expect(ClubPlayerRecordSchema.safeParse({ ...record, commitment: { college: 'UC Davis', url: 'https://my.sportsrecruits.com/athlete/ann_lee' } }).success).toBe(false); // not a source
    expect(ClubPlayerRecordSchema.safeParse({ ...record, school: { ...record.school, name: 'TBD' } }).success).toBe(false); // a placeholder
    expect(ClubPlayerRecordSchema.safeParse({ ...record, sources: [{ ...record.sources[0], statedSchool: null }] }).success).toBe(false); // no page names it
    // Her career page on her school's MaxPreps roster (a graduated senior's, owner decision 2026-12-14), and only a career page.
    const career = 'https://www.maxpreps.com/ca/san-francisco/lowell-cardinals/athletes/isabel-qiu/?careerid=0bb00mlqvk1qa';
    expect(ClubPlayerRecordSchema.safeParse({ ...record, sources: [{ ...record.sources[0], kind: 'maxpreps', url: career }] }).success).toBe(true);
    expect(ClubPlayerRecordSchema.safeParse({ ...record, sources: [{ ...record.sources[0], kind: 'maxpreps', url: 'https://www.maxpreps.com/ca/san-francisco/lowell-cardinals/volleyball/roster/' }] }).success).toBe(false);
  });

  it('gives a club person the class her school\'s MaxPreps roster gives her', () => {
    const registry = readPlayersFile(REPO)!;
    const byId = new Map(registry.players.map((p) => [p.id, p]));
    const said = file.players.flatMap((r) => r.sources.filter((x) => x.kind === 'maxpreps' && x.statedClassYear !== null).map((x) => ({ r, year: x.statedClassYear })));
    for (const { r, year } of said) expect(byId.get(r.playerId)?.classOf, r.name).toBe(year);
  });
});

describe('the club people\'s index', () => {
  const registry = readPlayersFile(REPO)!;
  const club = registry.players.filter((p) => p.stints.some((s) => s.level === 'club'));
  const index = readClubPlayerIndex(REPO);
  const file = ClubPlayerIndexFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, CLUB_PLAYER_INDEX_PATH), 'utf8')));

  it('the registry holds the club people, each on club stints alone', () => {
    expect(club.length).toBeGreaterThan(1000);
    for (const p of club) {
      expect(p.stints.every((s) => s.level === 'club'), p.name).toBe(true);
      expect(p.identifiers.every((i) => i.kind === 'club-roster'), p.name).toBe(true);
    }
    expect(registry.counts.clubOnly).toBe(club.length);
  });

  it('finds a person by her roster and name, and shows only what something of hers says', () => {
    for (const [url, names] of Object.entries(file.rows)) {
      for (const [key, id] of Object.entries(names)) {
        const p = club.find((x) => x.id === id);
        expect(p, `${url} ${key}`).toBeDefined();
        const name = p!.stints.flatMap((s) => s.observations).find((o) => o.url === url && o.name)?.name;
        expect(index.of(url, name!)?.playerId).toBe(id);
      }
    }
    for (const v of Object.values(file.people)) expect(v.school !== null || v.commitment !== null || v.accounts.length > 0).toBe(true);
    expect(index.of(roster(1), 'Nobody Here')).toBeNull();
  });

  it('builds from a registry and the files filed under its people', () => {
    const { people } = buildClubPeople(input({ copy: copy([team('ncva-power-2026', '16s', 1, 'Alpha VBC', [['Ann', 'Lee'], ['Bo', 'Park']])]) }));
    const ann = people.find((p) => p.name === 'Ann Lee')!;
    const built = buildClubPlayerIndex(
      registryOf(people),
      'volleyball',
      'test',
      { ...readAccountsFile(REPO)!, players: [{ playerId: ann.id, name: 'Ann Lee', accounts: [{ platform: 'hudl', url: 'https://www.hudl.com/profile/1', sports: ['volleyball'], linkedBy: [{ build: 'volleyball', list: 'club' }], classOf: 2028, note: null }] }] },
      {
        builtBy: 'test',
        capturedAt: '2026-12-14',
        notes: [],
        players: [
          {
            playerId: ann.id,
            name: 'Ann Lee',
            school: { name: 'Lincoln High School', city: 'San Jose', state: 'CA', team: null },
            commitment: null,
            confidence: 'high',
            sources: [{ url: 'https://www.hudl.com/profile/1', kind: 'hudl', quote: 'Lincoln High School', statedSchool: 'Lincoln High School', statedClassYear: 2028, statedClub: null }],
            basis: 'x',
          },
        ],
      },
    );
    const view = indexClubPlayers(built);
    expect(view.of(roster(1), 'Ann Lee')).toEqual({
      playerId: ann.id,
      school: { name: 'Lincoln High School', city: 'San Jose', state: 'CA', team: null },
      commitment: null,
      // Her class is the registry's (data/players.json `classOf`), which this registry was built without her pages for.
      classOf: null,
      accounts: [{ platform: 'hudl', url: 'https://www.hudl.com/profile/1' }],
    });
    // Bo has nothing to show: not in the file, and her row is her name and number alone.
    expect(view.of(roster(1), 'Bo Park')).toBeNull();
    expect(Object.keys(built.people)).toEqual([ann.id]);
  });
});
