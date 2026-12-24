/**
 * Each source's rows as sightings (src/ingest/player-registry/registry-sources.ts): who a row names, and which rows are nobody.
 */

import { describe, expect, it } from 'vitest';

import { identifierKey } from '../../../src/ingest/player-registry/registry-schema';
import { NO_IDENTITY, build } from '../../support/registry-rows';
import { currentSeasonSightings, pastSeasonSightings } from '../../../src/ingest/player-registry/registry-sources';

describe('the sources as sightings', () => {
  const rosterRow = (over: Record<string, unknown>) => ({
    athleteId: 'a1', careerProfileId: 'guid-1', careerId: 'c1', firstName: 'Xia', lastName: 'Lam', fullName: 'Xia Lam',
    jersey: '6', grade: null, positions: ['F'], height: null, isCaptain: true, ...over,
  });

  it('a roster row and its overlay record are one sighting, moved to the squad the school names', () => {
    const { season, sightings } = currentSeasonSightings(
      {
        sport: 'field-hockey',
        rosters: { season: '26-27', teams: [{ slug: 'alpha', players: [rosterRow({})] }] },
        jvRosters: null,
        enrichment: {
          season: '26-27',
          teams: [
            {
              slug: 'alpha',
              players: [
                {
                  athleteId: 'a1', fullName: 'Xia Lam', sourceName: 'Alexia Lam', level: 'jv',
                  grade: { value: 10, derived: true, kind: 'maxpreps-career', source: 'https://m.test/c' },
                  positions: null, jersey: null, height: null,
                  conflicts: [{ field: 'jersey', other: '4', kind: 'school-site', source: 'https://s.test/r' }, { field: 'grade', other: 'Jr.', kind: 'news', source: 'https://n.test' }],
                },
              ],
            },
          ],
        },
        playerStats: { season: '26-27', teams: [{ slug: 'alpha', players: [{ careerId: 'c1', fullName: 'Xia Lam', shortName: 'X. Lam', jersey: '6', onRoster: true }, { careerId: null, fullName: 'Z. Nobody', shortName: 'Z. Nobody', jersey: null, onRoster: false }] }] },
        jvSchoolSites: null,
      },
      NO_IDENTITY,
    );
    expect(season).toBe('26-27');
    expect(sightings).toHaveLength(2);
    expect(sightings[0]).toMatchObject({ level: 'jv', careerIds: ['c1'], careerProfileIds: { c1: 'guid-1' }, nameKeys: ['xialam', 'alexialam'] });
    expect(sightings[0].observations).toEqual([
      { src: 'maxpreps-roster', name: 'Xia Lam', jersey: '6', positions: ['F'], captain: true, athleteId: 'a1' },
      { src: 'enrichment', name: 'Alexia Lam' },
      { src: 'enrichment', kind: 'maxpreps-career', url: 'https://m.test/c', grade: 10, derived: true },
      { src: 'enrichment', kind: 'school-site', url: 'https://s.test/r', jersey: '4', rejected: true },
    ]);
    expect(sightings[1]).toMatchObject({ softLevel: true, careerIds: ['c1'], nameKeys: [] });
    const [p] = build(sightings).players;
    expect(p.stints.map((s) => s.level)).toEqual(['jv']);
    expect(p.stints[0]).toMatchObject({ grade: 10, jersey: '6', captain: true });
    expect(p.classOf).toBe(2029);
  });

  it("a school's own varsity list is a sighting per name, whether or not MaxPreps lists the team", () => {
    const listed = {
      status: 'listed',
      source: 'https://school.test/roster',
      players: [
        { firstName: 'Anna', lastName: 'Schwab', position: null },
        { firstName: 'Katelyn', lastName: 'Clark', position: 'GK' },
      ],
    };
    const read = (players: ReturnType<typeof rosterRow>[]) =>
      currentSeasonSightings(
        {
          sport: 'field-hockey',
          rosters: { season: '26-27', teams: [{ slug: 'alpha', players }] },
          jvRosters: null,
          enrichment: { season: '26-27', teams: [{ slug: 'alpha', players: [], otherRosters: listed }] },
          playerStats: null, jvSchoolSites: null,
        },
        NO_IDENTITY,
      ).sightings;
    const sightings = read([]);
    expect(sightings.map((s) => [s.level, s.careerIds, s.nameKeys, s.observations])).toEqual([
      ['varsity', [], ['annaschwab'], [{ src: 'school-roster', url: 'https://school.test/roster', name: 'Anna Schwab' }]],
      ['varsity', [], ['katelynclark'], [{ src: 'school-roster', url: 'https://school.test/roster', name: 'Katelyn Clark', positions: ['GK'] }]],
    ]);
    expect(build(sightings).players.map((p) => p.identifiers.map(identifierKey).join())).toEqual(
      expect.arrayContaining(['name:field-hockey:alpha:annaschwab', 'name:field-hockey:alpha:katelynclark']),
    );
    // Once MaxPreps lists the team its rows are sightings too, and the school's list still is: either can be the
    // team's list of record (src/ingest/player-registry/team-rosters/build-team-rosters.ts), and the other fills its blanks.
    expect(read([rosterRow({})]).map((s) => s.observations[0].src)).toEqual(['maxpreps-roster', 'school-roster', 'school-roster']);
  });

  it("a school's own freshman list is a sighting per name at the freshman level, for each squad", () => {
    const squad = (name: string, squadName: string) => ({
      slug: 'alpha',
      pageUrl: null,
      season: '2026-27',
      checkedOn: '2026-12-15',
      squad: squadName,
      players: [{ name, jersey: '3', grade: 9, position: null, height: null, captain: false }],
    });
    const { sightings, skipped } = currentSeasonSightings(
      {
        sport: 'basketball',
        rosters: { season: '26-27', teams: [{ slug: 'alpha', players: [] }] },
        jvRosters: null,
        enrichment: null,
        playerStats: null,
        jvSchoolSites: null,
        freshmanSchoolSites: { teams: [squad('Ann Lee', 'Freshman A'), squad('Bo Kim', 'Freshman B'), { ...squad('Cy Park', 'Freshman A'), season: '2025-26' }] },
      },
      NO_IDENTITY,
    );
    expect(sightings.map((s) => [s.level, s.nameKeys, s.observations])).toEqual([
      ['freshman', ['annlee'], [{ src: 'school-freshman-roster', name: 'Ann Lee', jersey: '3', grade: 9 }]],
      ['freshman', ['bokim'], [{ src: 'school-freshman-roster', name: 'Bo Kim', jersey: '3', grade: 9 }]],
    ]);
    expect(skipped).toEqual(['basketball freshman-rosters-school-sites alpha is for 2025-26, the rosters for 26-27: left out']);
    expect(build(sightings).players.map((p) => p.stints.map((s) => s.level).join())).toEqual(['freshman', 'freshman']);
  });

  it('a row a person has split from its career is known by its name', () => {
    const { sightings } = currentSeasonSightings(
      {
        sport: 'field-hockey',
        rosters: { season: '26-27', teams: [{ slug: 'alpha', players: [rosterRow({ fullName: 'Adriana Yam', firstName: 'Adriana', lastName: 'Yam' })] }] },
        jvRosters: { season: '26-27', teams: [{ slug: 'alpha', players: [rosterRow({ athleteId: 'a2', fullName: 'Ayva Garcia', firstName: 'Ayva', lastName: 'Garcia' })] }] },
        enrichment: null, playerStats: null, jvSchoolSites: null,
      },
      { ...NO_IDENTITY, rowSplits: [{ sport: 'field-hockey', team: 'alpha', page: 'jv', name: 'Ayva Garcia', careerId: 'c1', basis: 'two names, one id' }] },
    );
    const file = build(sightings);
    expect(file.players.map((p) => `${p.name} ${p.identifiers.map(identifierKey).join(',')}`).sort()).toEqual([
      'Adriana Yam mp:c1',
      'Ayva Garcia name:field-hockey:alpha:ayvagarcia',
    ]);
    expect(file.review).toEqual([]);
  });

  it('a file for another season is left out and named, not refused', () => {
    const { sightings, skipped } = currentSeasonSightings(
      {
        sport: 'soccer',
        rosters: { season: '27-28', teams: [{ slug: 'alpha', players: [rosterRow({})] }] },
        jvRosters: { season: '26-27', teams: [{ slug: 'alpha', players: [rosterRow({ athleteId: 'a2', careerId: 'c2' })] }] },
        enrichment: null, playerStats: null, jvSchoolSites: null,
      },
      NO_IDENTITY,
    );
    expect(sightings.map((s) => s.careerIds)).toEqual([['c1']]);
    expect(skipped).toEqual(['soccer jv-rosters is for season 26-27, the rosters for 27-28: left out']);
  });

  it("MaxPreps' \"Player #N\" stand-ins are nobody: no sighting from a roster row or a stat line (Gilroy volleyball, 2026-10)", () => {
    // Gilroy's #11 and #12 once came out as one registry player under "null Player #12".
    const { sightings } = currentSeasonSightings(
      {
        sport: 'volleyball',
        rosters: {
          season: '26-27',
          teams: [
            {
              slug: 'gilroy',
              players: [
                rosterRow({}),
                rosterRow({ athleteId: 'a11', careerId: 'c11', firstName: null, lastName: 'Player #11', fullName: 'null Player #11', jersey: '11', positions: [], isCaptain: false }),
                rosterRow({ athleteId: 'a12', careerId: 'c12', firstName: null, lastName: 'Player #12', fullName: 'Player #12', jersey: '12', positions: [], isCaptain: false }),
              ],
            },
          ],
        },
        jvRosters: null,
        enrichment: null,
        playerStats: {
          season: '26-27',
          teams: [
            {
              slug: 'gilroy',
              players: [
                { careerId: 'c11', fullName: 'Player #11', shortName: 'Player #11', jersey: '11', onRoster: false },
                { careerId: 'c12', fullName: 'null Player #12', shortName: 'Player #12', jersey: '12', onRoster: true },
              ],
            },
          ],
        },
        jvSchoolSites: null,
      },
      NO_IDENTITY,
    );
    expect(sightings.map((s) => s.careerIds)).toEqual([['c1']]);
  });

  it('a "Player #N" stand-in the overlay names is that player, under the name its source gives', () => {
    const { sightings } = currentSeasonSightings(
      {
        sport: 'volleyball',
        rosters: {
          season: '26-27',
          teams: [{ slug: 'gilroy', players: [rosterRow({ athleteId: 'a12', careerId: 'c12', firstName: null, lastName: 'Player #12', fullName: 'Player #12', jersey: '12', positions: [], isCaptain: false })] }],
        },
        jvRosters: null,
        enrichment: {
          season: '26-27',
          teams: [
            {
              slug: 'gilroy',
              players: [
                {
                  athleteId: 'a12', fullName: 'Player #12', sourceName: null, level: null,
                  name: { value: 'Grace Gnagne', firstName: 'Grace', lastName: 'Gnagne', kind: 'hudl', source: 'https://www.hudl.com/profile/1' },
                  grade: null, positions: null, jersey: null, height: null, conflicts: [],
                },
              ],
            },
          ],
        },
        playerStats: null,
        jvSchoolSites: null,
      },
      NO_IDENTITY,
    );
    expect(sightings).toHaveLength(1);
    expect(sightings[0]).toMatchObject({ careerIds: ['c12'], nameKeys: ['gracegnagne'], firstName: 'Grace', lastName: 'Gnagne' });
    expect(sightings[0].observations).toEqual([
      { src: 'maxpreps-roster', jersey: '12', athleteId: 'a12' },
      { src: 'enrichment', kind: 'hudl', url: 'https://www.hudl.com/profile/1', name: 'Grace Gnagne' },
    ]);
    expect(build(sightings).players.map((p) => p.name)).toEqual(['Grace Gnagne']);
  });

  it('ignores an overlay name on a row MaxPreps already names, as the roster loader does (roster drift, not a failed build)', () => {
    const { sightings } = currentSeasonSightings(
      {
        sport: 'volleyball',
        rosters: { season: '26-27', teams: [{ slug: 'alpha', players: [rosterRow({})] }] },
        jvRosters: null,
        enrichment: {
          season: '26-27',
          teams: [
            {
              slug: 'alpha',
              players: [
                {
                  athleteId: 'a1', fullName: 'Xia Lam', sourceName: null, level: null,
                  name: { value: 'Ann Other', firstName: 'Ann', lastName: 'Other', kind: 'hudl', source: 'https://www.hudl.com/profile/1' },
                  grade: null, positions: null, jersey: null, height: null, conflicts: [],
                },
              ],
            },
          ],
        },
        playerStats: null,
        jvSchoolSites: null,
      },
      NO_IDENTITY,
    );
    expect(sightings).toHaveLength(1);
    expect(sightings[0].observations.some((o) => o.src === 'enrichment')).toBe(false);
    expect(sightings[0].observations[0]).toMatchObject({ src: 'maxpreps-roster', name: 'Xia Lam' });
  });

  it('reads none of an overlay record whose row MaxPreps has since respelled (it may be about someone else now)', () => {
    const { sightings } = currentSeasonSightings(
      {
        sport: 'volleyball',
        rosters: { season: '26-27', teams: [{ slug: 'alpha', players: [rosterRow({})] }] },
        jvRosters: null,
        enrichment: {
          season: '26-27',
          teams: [
            {
              slug: 'alpha',
              players: [
                {
                  athleteId: 'a1', fullName: 'Player #6', sourceName: 'Ann Other', level: null,
                  grade: { value: 11, derived: false, kind: 'hudl', source: 'https://www.hudl.com/profile/1' },
                  positions: null, jersey: null, height: null, conflicts: [],
                },
              ],
            },
          ],
        },
        playerStats: null,
        jvSchoolSites: null,
      },
      NO_IDENTITY,
    );
    expect(sightings).toHaveLength(1);
    expect(sightings[0].observations).toEqual([expect.objectContaining({ src: 'maxpreps-roster' })]);
    expect(sightings[0].nameKeys).toEqual(['xialam']);
  });

  it('a past season is its stat sheets and its all-league lists', () => {
    const sightings = pastSeasonSightings({
      sport: 'field-hockey',
      season: '25-26',
      priorPlayers: {
        season: '25-26', sport: 'field-hockey', sportSeasonId: 's', fetchedAt: 't',
        source: { id: 'maxpreps-api', builtBy: 'b', notes: [] },
        counts: { teams: 1, teamsWithPlayers: 1, teamsWithNone: 0, teamsUnread: 0, players: 2, withGrade: 1, withJersey: 1 },
        teams: [
          {
            slug: 'alpha', teamId: 't1', status: 'ok', error: null,
            players: [
              { careerId: 'c1', careerUrl: 'u', shortName: 'Y. Abe', name: 'Yui Abe', nameFrom: 'career-url', jersey: '3', grade: 12 },
              { careerId: null, careerUrl: null, shortName: 'N. Link', name: 'N. Link', nameFrom: 'short-name', jersey: null, grade: null },
            ],
          },
        ],
      },
      history: {
        season: '2025-26',
        leagues: {
          x: { divisions: [{ awards: { varsity: { firstTeam: [{ player: 'Yui Abe', slug: 'alpha', year: 12, position: 'Midfield' }, { player: 'No Team', slug: null, year: 11 }] }, jv: null } }] },
          y: {},
        },
      },
    });
    expect(sightings).toHaveLength(2);
    const file = build(sightings);
    expect(file.players).toHaveLength(1);
    expect(file.players[0]).toMatchObject({ name: 'Yui Abe', classOf: 2026 });
    expect(file.players[0].stints[0]).toMatchObject({ season: '25-26', level: 'varsity', jersey: '3', positions: ['Midfield'] });
    expect(file.players[0].stints[0].observations.map((o) => o.src)).toEqual(['maxpreps-stats', 'all-league']);
  });
});
