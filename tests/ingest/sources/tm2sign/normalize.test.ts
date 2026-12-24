/**
 * src/ingest/sources/tm2sign/: TM2Sign's public API as the NCVA's events use it (DATA-SOURCES §1.18 and §1.17). The
 * addresses are held to the exact strings the roster fetch has sent and data/volleyball/club-rosters.json cites;
 * paging and the JSON reader run against pages and clients built in the test. The captures (tests/fixtures/tm2sign/,
 * its README) are eighteen answers of the source read once on 2026-12-06, trimmed, the officials' slots removed:
 * their envelopes hold the source's own counts, and every key in them is scanned for a person's details. `normalize`
 * runs over the captures and over edited copies of their rows (a fourth and fifth set, a flag turned, an official's
 * slot put back with made-up numbers); the roster reader over a roster made up here, since no capture holds one.
 *
 * No test here touches the network or reads the clock.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseListPage } from '../../../../src/ingest/sources/tm2sign/requests';
import {
  normalize,
  normalizeCourts,
  normalizeDivisions,
  normalizeEvent,
  normalizeGroups,
  normalizeMatches,
  normalizePoolBrackets,
  normalizeRoster,
  normalizeRounds,
  normalizeStandings,
  normalizeTeams,
  teamClubSlots,
} from '../../../../src/ingest/sources/tm2sign/normalize';
import { REPO } from '../../../support/helpers';

const API = 'https://tm2sign.com/api/public';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'tm2sign');
/** A capture's file: its call and ids, then the minute (UTC) it was read. */
const CAPTURE = /^(.+)-\d{4}-\d{2}-\d{2}T\d{4}Z\.json$/;

/** The capture named `stem`, parsed afresh on each call, so a test may edit its copy. */
function capture(stem: string): unknown {
  const files = readdirSync(FIXTURES).filter((f) => CAPTURE.exec(f)?.[1] === stem);
  if (files.length !== 1) throw new Error(`no single capture ${stem}: ${files.join(', ')}`);
  return JSON.parse(readFileSync(path.join(FIXTURES, files[0]), 'utf8')) as unknown;
}

describe('the captures', () => {
  it('give the page, last page, count and page size the source answered', () => {
    const numbers = (stem: string) => {
      const { page, lastPage, total, perPage } = parseListPage(capture(stem));
      return { page, lastPage, total, perPage };
    };
    expect(numbers('events-11-p2')).toEqual({ page: 2, lastPage: 2, total: 122, perPage: 100 });
    expect(numbers('scheduler-groups-2136-p1')).toEqual({ page: 1, lastPage: 17, total: 322, perPage: 20 });
    expect(numbers('scheduler-pool-brackets-2136-10258-p1')).toEqual({ page: 1, lastPage: 5, total: 100, perPage: 20 });
    expect(numbers('scheduler-matches-2136-p1')).toEqual({ page: 1, lastPage: 89, total: 8896, perPage: 100 });
    expect(numbers('scheduler-matches-2136-date-p5')).toEqual({ page: 5, lastPage: 5, total: 412, perPage: 100 });
    expect(numbers('scheduler-matches-2164-p1')).toEqual({ page: 1, lastPage: 30, total: 2911, perPage: 100 });
    expect(numbers('scheduler-matches-2164-824778')).toEqual({ page: 1, lastPage: 1, total: 1, perPage: 100 });
    expect(numbers('scheduler-courts-2136-p2')).toEqual({ page: 2, lastPage: 12, total: 236, perPage: 20 });
    expect(numbers('scheduler-teams-2136-p1')).toEqual({ page: 1, lastPage: 45, total: 889, perPage: 20 });
    expect(numbers('scheduler-teams-2164-p22')).toEqual({ page: 22, lastPage: 22, total: 427, perPage: 20 });
    // A page past the last answers 200, empty, with the same counts.
    expect(parseListPage(capture('scheduler-matches-2136-date-p6'))).toEqual({ rows: [], page: 6, lastPage: 5, total: 412, perPage: 100 });
  });

  it('read with no page, answer a bare array', () => {
    for (const stem of [
      'event-divisions-2136',
      'scheduler-rounds-10252',
      'scheduler-pool-brackets-2136-10258',
      'scheduler-teams-2136',
      'league-standings-10252',
    ]) {
      const answer = parseListPage(capture(stem));
      expect(answer.page, stem).toBeNull();
      expect(answer.rows.length, stem).toBeGreaterThan(0);
    }
  });

  it('hold the envelope\'s own addresses, which drop the filters: no page address is taken from the source', () => {
    const page = capture('scheduler-matches-2136-p1') as Record<string, unknown>;
    expect(page.next_page_url).toBe(`${API}/scheduler-matches?page=2`);
    expect(page.first_page_url).toBe(`${API}/scheduler-matches?page=1`);
    expect(page.path).toBe(`${API}/scheduler-matches`);
    expect((capture('scheduler-teams-2136-p1') as Record<string, unknown>).next_page_url).toBe(`${API}/scheduler-teams?page=2`);
    expect((capture('scheduler-matches-2136-date-p5') as Record<string, unknown>).next_page_url).toBeNull();
  });

  it('hold the event\'s public flag on and off, and no flag on a row of the events list', () => {
    const flag = (stem: string) =>
      ((capture(stem) as Record<string, unknown>).schedulerEventProfile as Record<string, unknown>).is_result_lookup_public_view_enabled;
    expect(flag('event-2136')).toBe(true);
    expect(flag('event-2585')).toBe(false);
    const listed = parseListPage(capture('events-11-p2')).rows as Array<Record<string, unknown>>;
    expect(listed.map((r) => r.id)).toEqual([2585, 2587]);
    for (const row of listed) expect(Object.keys(row)).not.toContain('schedulerEventProfile');
  });

  it('hold no official, staff member, phone number, user id, e-mail address, person\'s name or account', () => {
    const files = readdirSync(FIXTURES).filter((f) => CAPTURE.test(f));
    // Walked, so the scan cannot pass on an empty directory.
    expect(files.length).toBeGreaterThan(10);
    const keys = new Set<string>();
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        for (const v of value) walk(v);
      } else if (value !== null && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          keys.add(k);
          walk(v);
        }
      }
    };
    for (const f of files) walk(JSON.parse(readFileSync(path.join(FIXTURES, f), 'utf8')));
    // An events row keeps its `stripe_description` and a venue its `stripe_location_id`, which name no account.
    expect([...keys].filter((k) => /official|staff|phone|user_id|email|first_name|last_name|stripe_account/i.test(k))).toEqual([]);
    expect(keys).toContain('position_one_scheduler_team_id');
  });
});

type Row = Record<string, unknown>;

/** A capture's rows (a bare array's, or an envelope's `data`), parsed afresh so a test may edit them. */
const captureRows = (stem: string): Row[] => parseListPage(capture(stem)).rows as Row[];
/** The 2136 matches of the captures: page 1's seven and the day page's two. */
const matches2136 = (): Row[] => [...captureRows('scheduler-matches-2136-p1'), ...captureRows('scheduler-matches-2136-date-p5')];
function matchRow(rows: Row[], matchId: number): Row {
  const row = rows.find((r) => r.id === matchId);
  if (!row) throw new Error(`no match ${matchId} in the captures`);
  return row;
}
/** One match row of 2136, normalized. */
const oneMatch = (row: Row) => normalizeMatches([row], row.event_id as number)[0];

describe('normalize', () => {
  it('reads each kind of row into its plain value, and nothing more', () => {
    const event = normalizeEvent(capture('event-2136'));
    expect(event).toEqual({ id: 2136, name: '2026 NCVA Girls Power League', dates: expect.any(Array), resultsPublic: true });
    expect(event.dates).toHaveLength(22);
    expect(event.dates[0]).toBe('2026-01-10');
    expect(Object.keys(event).sort()).toEqual(['dates', 'id', 'name', 'resultsPublic']);

    const [division] = normalizeDivisions(capture('event-divisions-2136'), 2136);
    expect(division).toEqual({
      id: 10251,
      name: '18 Championship',
      abbreviation: '18',
      dates: ['2026-01-10', '2026-01-11', '2026-02-07', '2026-02-21', '2026-03-21', '2026-03-22', '2026-03-28', '2026-03-29'],
      order: 1,
    });
    expect(Object.keys(division).sort()).toEqual(['abbreviation', 'dates', 'id', 'name', 'order']);

    const [round] = normalizeRounds(capture('scheduler-rounds-10252'), 2136);
    expect(round).toEqual({
      id: 20847,
      divisionId: 10252,
      name: 'Qualifier Round 1',
      abbreviation: 'R1',
      order: 1,
      resultsPublic: true,
      isLeagueStandingsRound: false,
    });
    expect(Object.keys(round).sort()).toEqual(['abbreviation', 'divisionId', 'id', 'isLeagueStandingsRound', 'name', 'order', 'resultsPublic']);

    const [group] = normalizeGroups(captureRows('scheduler-groups-2136-p1'), 2136);
    expect(group).toEqual({ id: 32840, roundId: 19969, divisionId: 10258, name: 'Group 1', abbreviation: 'G1', order: 1 });
    expect(Object.keys(group).sort()).toEqual(['abbreviation', 'divisionId', 'id', 'name', 'order', 'roundId']);

    const pools = normalizePoolBrackets(capture('scheduler-pool-brackets-2136-10258'), 2136);
    expect(pools.map((p) => [p.id, p.kind, p.label])).toEqual([
      [176504, 'pool', '11R1G1P1'],
      [176516, 'pool', '11R2G1P1'],
      [178075, 'bracket', '11R1G1B1'],
    ]);
    expect(pools[0]).toEqual({
      id: 176504,
      groupId: 32840,
      roundId: 19969,
      divisionId: 10258,
      kind: 'pool',
      name: 'Pool 1',
      abbreviation: 'P1',
      label: '11R1G1P1',
      order: 1,
      teams: 3,
      complete: true,
      winnerFinishes: null,
    });
    expect(pools[2].complete).toBe(false);
    const finishing = capture('scheduler-pool-brackets-2136-10258') as Row[];
    finishing.find((p) => p.id === 178075)!.winner_finishes_position_number = 7;
    const finished = normalizePoolBrackets(finishing, 2136);
    expect(finished.find((p) => p.id === 178075)!.winnerFinishes).toBe(7);
    expect(finished.find((p) => p.id === 176504)!.winnerFinishes).toBeNull();
    expect(Object.keys(pools[0]).sort()).toEqual([
      'abbreviation', 'complete', 'divisionId', 'groupId', 'id', 'kind', 'label', 'name', 'order', 'roundId', 'teams', 'winnerFinishes',
    ]);

    const courts = normalizeCourts(captureRows('scheduler-courts-2136-p2'), 2136);
    expect(courts[0]).toEqual({ id: 32892, name: 'SMEC 16', abbreviation: 'CT 25', site: { id: 4945, name: 'San Mateo Event Center' } });
    expect(Object.keys(courts[0]).sort()).toEqual(['abbreviation', 'id', 'name', 'site']);
    expect(Object.keys(courts[0].site).sort()).toEqual(['id', 'name']);
    expect(new Set(courts.map((c) => c.site.name)).size).toBe(2);

    const [team] = normalizeTeams(capture('scheduler-teams-2136'), 2136);
    expect(team).toEqual({ id: 246154, divisionId: 10258, name: 'OMNI 11 National', club: 'OMNI', code: 'G11OMNIV1NC', age: 11 });

    const match = oneMatch(matchRow(matches2136(), 801258));
    expect(match).toEqual({
      id: 801258,
      divisionId: 10258,
      roundId: 19969,
      groupId: 32840,
      poolBracketId: 176504,
      kind: 'pool',
      courtId: 32892,
      start: '2026-01-31T16:00:00Z',
      end: '2026-01-31T17:00:00Z',
      label: '11R1G1P1M1',
      sides: [
        { teamId: 249667, seed: 1, poolSeed: 1, trackingLabel: null, setsWon: 2 },
        { teamId: 249332, seed: 19, poolSeed: 3, trackingLabel: null, setsWon: 0 },
      ],
      sets: [
        [25, 10],
        [25, 20],
      ],
      winnerTeamId: 249667,
      loserTeamId: 249332,
      isSplit: false,
      isTiebreaker: false,
      workTeamId: 246154,
    });
    expect(Object.keys(match).sort()).toEqual([
      'courtId', 'divisionId', 'end', 'groupId', 'id', 'isSplit', 'isTiebreaker', 'kind', 'label', 'loserTeamId', 'poolBracketId',
      'roundId', 'sets', 'sides', 'start', 'winnerTeamId', 'workTeamId',
    ]);
    expect(Object.keys(match.sides[0]).sort()).toEqual(['poolSeed', 'seed', 'setsWon', 'teamId', 'trackingLabel']);

    const standings = normalizeStandings(capture('league-standings-10252'), 10252);
    expect(standings.divisionId).toBe(10252);
    expect(Object.keys(standings).sort()).toEqual(['divisionId', 'rows']);
    expect(standings.rows[0].teamId).toBe(246390);
    expect(standings.rows[0].place).toBe(1);
    expect(standings.rows[0].leagueScore).toBe(1341.75);
    expect(standings.rows[0].rounds[0]).toEqual({ roundId: 20847, groupId: 34291, finish: 1, leagueScore: null });
    expect(Object.keys(standings.rows[0]).sort()).toEqual(['leagueScore', 'place', 'rounds', 'teamId']);
    expect(Object.keys(standings.rows[0].rounds[0]).sort()).toEqual(['finish', 'groupId', 'leagueScore', 'roundId']);
  });

  it('writes times as instants', () => {
    const m = oneMatch(matchRow(matches2136(), 801258));
    expect(matchRow(matches2136(), 801258).start_time).toBe(1769875200);
    expect(m.start).toBe('2026-01-31T16:00:00Z');
    expect(m.end).toBe('2026-01-31T17:00:00Z');
  });

  it('reads the flags as they are', () => {
    expect(normalizeEvent(capture('event-2136')).resultsPublic).toBe(true);
    expect(normalizeEvent(capture('event-2585')).resultsPublic).toBe(false);
    const rounds = normalizeRounds(capture('scheduler-rounds-10252'), 2136);
    expect(rounds.filter((r) => r.isLeagueStandingsRound).map((r) => r.id)).toEqual([20924, 21180, 21181]);
    expect(rounds.every((r) => r.resultsPublic)).toBe(true);
    const hidden = capture('scheduler-rounds-10252') as Row[];
    hidden[0].is_result_lookup_public_view_enabled = false;
    expect(normalizeRounds(hidden, 2136)[0].resultsPublic).toBe(false);
    const row = matchRow(matches2136(), 801258);
    expect(oneMatch({ ...row, is_split: true }).isSplit).toBe(true);
    expect(oneMatch({ ...row, is_tiebreaker: true }).isTiebreaker).toBe(true);
  });

  it('reads every set the match holds, as many as it holds', () => {
    const rows2164 = captureRows('scheduler-matches-2164-p1');
    expect(oneMatch(matchRow(matches2136(), 801260)).sets).toHaveLength(2);
    const threeSets = oneMatch(matchRow(rows2164, 817998));
    expect(threeSets.sets).toEqual([
      [22, 25],
      [25, 21],
      [10, 15],
    ]);
    expect(threeSets.sides.map((s) => s.setsWon)).toEqual([1, 2]);
    const [threeNil] = captureRows('scheduler-matches-2164-824778');
    const allPlayed = oneMatch(threeNil);
    expect(allPlayed.sets).toHaveLength(3);
    expect(allPlayed.sides.map((s) => s.setsWon)).toEqual([3, 0]);
    // Its seats carry the placeholder `Unavailable`, which points at nothing: read as no label.
    expect([threeNil.position_one_tracking_label, threeNil.position_two_tracking_label]).toEqual(['Unavailable', 'Unavailable']);
    expect(allPlayed.sides.map((s) => s.trackingLabel)).toEqual([null, null]);
    // No match read holds a fourth set (DATA-SOURCES §1.18): sets four and five on an edited copy.
    const five = oneMatch({
      ...threeNil,
      position_one_score_four: 20,
      position_two_score_four: 25,
      position_one_score_five: 15,
      position_two_score_five: 13,
    });
    expect(five.sets).toEqual([
      [25, 11],
      [25, 12],
      [25, 13],
      [20, 25],
      [15, 13],
    ]);
    const unplayed = oneMatch(matchRow(rows2164, 818038));
    expect(unplayed.sets).toEqual([]);
    expect(unplayed.winnerTeamId).toBeNull();
    expect(unplayed.loserTeamId).toBeNull();
    expect(unplayed.sides.map((s) => s.setsWon)).toEqual([null, null]);
    expect(unplayed.sides.map((s) => s.teamId)).toEqual([246685, 248821]);
    // 0 is a score.
    expect(oneMatch(matchRow(matches2136(), 801295)).sets).toEqual([
      [25, 0],
      [25, 4],
    ]);
  });

  it('refuses a set with one side\'s points, and a set after a missing one', () => {
    const row = matchRow(matches2136(), 801258);
    expect(() => oneMatch({ ...row, position_two_score_two: null })).toThrow('tm2sign: match 801258 has one side\'s points in set 2');
    expect(() => oneMatch({ ...row, position_one_score_two: null, position_two_score_two: null, position_one_score_three: 25, position_two_score_three: 3 })).toThrow(
      'tm2sign: match 801258 has set 3 but not set 2',
    );
  });

  it('keeps the labels a bracket is drawn from, and the work team', () => {
    const rows = matches2136();
    const laterPool = oneMatch(matchRow(rows, 801294));
    expect(laterPool.kind).toBe('pool');
    expect(laterPool.sides.map((s) => s.trackingLabel)).toEqual(['11R1G1B1M2*W', '11R1G1P6-2nd']);
    const bracket = oneMatch(matchRow(rows, 807147));
    expect(bracket.kind).toBe('bracket');
    expect(bracket.sides.map((s) => s.trackingLabel)).toEqual(['11R1G1P1-1st', '11R1G1B1M1*W']);
    expect(bracket.label).toBe('11R1G1B1M2');
    expect(bracket.workTeamId).toBe(248667);
    const firstRound = oneMatch(matchRow(rows, 801259));
    expect(firstRound.sides.map((s) => s.trackingLabel)).toEqual([null, null]);
    // Only the exact placeholder is read as none; a label that merely contains the word is kept.
    const row = matchRow(rows, 801259);
    expect(oneMatch({ ...row, position_one_tracking_label: 'Unavailable', position_two_tracking_label: 'unavailable' }).sides.map((s) => s.trackingLabel)).toEqual([
      null,
      'unavailable',
    ]);
    expect(firstRound.label).toBe('11R1G1P1M2');
    expect(firstRound.workTeamId).toBe(249667);
  });

  it('drops the officials\' slots, is_published and club_team_id', () => {
    const row = matchRow(matches2136(), 801258);
    const withOfficials = {
      ...row,
      officials_position_one_user_id: 990001,
      officials_position_one_id: 990002,
      officials_position_two_user_id: 990003,
      officials_position_two_id: 990004,
      is_published: true,
    };
    const out = oneMatch(withOfficials);
    expect(out).toEqual(oneMatch(row));
    const text = JSON.stringify(out);
    for (const s of ['official', 'is_published', '99000']) expect(text).not.toContain(s);

    const [teamRow] = capture('scheduler-teams-2136') as Row[];
    const team = normalizeTeams([{ ...teamRow, club_team_id: 990005 }], 2136)[0];
    expect(JSON.stringify(team)).not.toContain('club_team_id');
    expect(JSON.stringify(team)).not.toContain('990005');
    // Today's keys. The row's seed, finish, region, state, registration id and notes are not read yet (the module's
    // header, "Not read yet"): this list grows when a pull request reads one. The two checks above never loosen.
    expect(Object.keys(team).sort()).toEqual(['age', 'club', 'code', 'divisionId', 'id', 'name']);
  });

  it('reads a roster\'s players, two names each, and nothing else of it', () => {
    const roster = {
      players: [
        { first_name: ' Ada ', last_name: 'Example', uniform_number: 1 },
        { first_name: '', last_name: ' ', uniform_number: 99 },
        { first_name: null, last_name: 'Solo', uniform_number: 3 },
        { last_name: 'Only' },
      ],
      staff: [{ first_name: 'Head', last_name: 'Coach', position: 'Head Coach', staff_position_sort: 1 }],
    };
    const players = normalizeRoster(roster);
    expect(players).toEqual([
      { firstName: 'Ada', lastName: 'Example', number: 1 },
      { firstName: '', lastName: 'Solo', number: 3 },
      { firstName: '', lastName: 'Only', number: null },
    ]);
    for (const p of players) expect(Object.keys(p).sort()).toEqual(['firstName', 'lastName', 'number']);
    const text = JSON.stringify(players);
    for (const s of ['Coach', 'staff', 'uniform', '99']) expect(text).not.toContain(s);
    expect(normalizeRoster({ players: [{ first_name: 'No', last_name: 'Number', uniform_number: null }] })).toEqual([{ firstName: 'No', lastName: 'Number', number: null }]);
    // An empty team answers `players: []`; an answer with no list of players is not a roster.
    expect(normalizeRoster({ players: [], staff: [] })).toEqual([]);
    for (const bad of [null, [], 'x', {}, { staff: [] }, { players: null }, { message: 'Server Error' }, { players: {} }, { players: [{ first_name: 7 }] }, { players: [{ first_name: 'A', last_name: 'B', uniform_number: '7' }] }, { players: [{ first_name: 'A', last_name: 'B', uniform_number: 1.5 }] }, { players: [{ first_name: 'A', last_name: 'B', uniform_number: 1000 }] }]) {
      expect(() => normalizeRoster(bad), JSON.stringify(bad)).toThrow();
    }
  });

  it('recases a name typed in capitals or with none, by the rule a MaxPreps roster\'s names are read by', () => {
    const read = (first_name: string, last_name: string) => normalizeRoster({ players: [{ first_name, last_name, uniform_number: 1 }] })[0];
    expect(read('MURIEL', 'HARRIS')).toEqual({ firstName: 'Muriel', lastName: 'Harris', number: 1 });
    expect(read('hannah', 'wu')).toEqual({ firstName: 'Hannah', lastName: 'Wu', number: 1 });
    expect(read('KATHERINE', 'VU')).toEqual({ firstName: 'Katherine', lastName: 'Vu', number: 1 });
    expect(read('Jessy', 'DE CASTRO')).toEqual({ firstName: 'Jessy', lastName: 'De Castro', number: 1 });
    expect(read('abigail', 'Johnson')).toEqual({ firstName: 'Abigail', lastName: 'Johnson', number: 1 });
    expect(read('Adalynn', 'Mckinney')).toEqual({ firstName: 'Adalynn', lastName: 'McKinney', number: 1 });
    // A cased name is kept as typed, its particles too.
    expect(read('Anna', 'de la Cruz')).toEqual({ firstName: 'Anna', lastName: 'de la Cruz', number: 1 });
    expect(read('MaKenzie', 'Piazza')).toEqual({ firstName: 'MaKenzie', lastName: 'Piazza', number: 1 });
    expect(read('AJ', 'SMITH')).toEqual({ firstName: 'AJ', lastName: 'Smith', number: 1 });
  });

  it('gives each row\'s club_team_id apart from normalize, for the event file\'s fetch alone', () => {
    const slots = teamClubSlots(capture('scheduler-teams-2136'), 2136);
    expect(slots.get(246343)).toBe(24703);
    expect(slots.get(254773)).toBe(24703);
    expect(slots.get(256808)).toBeNull();
    expect(slots.size).toBe((capture('scheduler-teams-2136') as Row[]).length);
    expect(() => teamClubSlots(capture('scheduler-teams-2136'), 2164)).toThrow(/not 2164/);
  });

  it('reads a team\'s code, or none, and keeps a team in two age groups as two rows', () => {
    const teams = normalizeTeams(capture('scheduler-teams-2136'), 2136);
    const byId = new Map(teams.map((t) => [t.id, t]));
    expect(byId.get(256808)).toMatchObject({ code: null, age: null, divisionId: 10254 });
    expect(byId.get(249665)).toMatchObject({ code: 'G10ACDVP1NC', age: 10, divisionId: 10258 });
    const twice = teams.filter((t) => t.code === 'G17805EL1NC');
    expect(twice.map((t) => [t.id, t.divisionId])).toEqual([
      [246343, 10256],
      [254773, 11649],
    ]);
    const noCode = normalizeTeams(captureRows('scheduler-teams-2164-p22'), 2164);
    expect(noCode.map((t) => [t.id, t.code, t.age])).toEqual([
      [271806, null, null],
      [271807, null, null],
    ]);
    const [row] = capture('scheduler-teams-2136') as Row[];
    expect(normalizeTeams([{ ...row, alternate_identifier: '' }], 2136)[0]).toMatchObject({ code: null, age: null });
  });

  it('reads the standings as given, in place order, a round not played left out', () => {
    const { rows } = normalizeStandings(capture('league-standings-10252'), 10252);
    expect(rows.map((r) => [r.teamId, r.place])).toEqual([
      [246390, 1],
      [248400, 2],
      [246624, 30],
    ]);
    expect(rows[0].rounds.find((r) => r.roundId === 21180)).toEqual({ roundId: 21180, groupId: 34920, finish: 6, leagueScore: 441.75 });
    expect(rows[0].rounds.map((r) => r.roundId)).toEqual([20847, 20848, 20924, 21180, 21181, 21479, 21480, 22098]);
    expect(rows[2].rounds.map((r) => r.roundId)).not.toContain(21480);
    expect(rows[2].rounds).toHaveLength(7);
    const raw = capture('league-standings-10252') as Row[];
    raw[0].rounds = [];
    raw.reverse();
    const edited = normalizeStandings(raw, 10252);
    expect(edited.rows.map((r) => r.teamId)).toEqual([246390, 248400, 246624]);
    expect(edited.rows[0].rounds).toEqual([]);
    const listed = capture('league-standings-10252') as Row[];
    listed[0].rounds = [{ group_id: 34920, finish: 6, league_score: 441.75 }];
    expect(() => normalizeStandings(listed, 10252)).toThrow();
    const placeless = capture('league-standings-10252') as Row[];
    placeless[0].place = null;
    expect(normalizeStandings(placeless, 10252).rows.map((r) => r.teamId)).toEqual([248400, 246624, 246390]);
    const twoPlaceless = capture('league-standings-10252') as Row[];
    twoPlaceless[0].place = null;
    twoPlaceless[1].place = null;
    twoPlaceless.sort((a, b) => (b.team_id as number) - (a.team_id as number));
    expect(normalizeStandings(twoPlaceless, 10252).rows.map((r) => r.teamId)).toEqual([246624, 246390, 248400]);
    const sharedPlace = capture('league-standings-10252') as Row[];
    sharedPlace[1].place = 1;
    sharedPlace.reverse();
    expect(normalizeStandings(sharedPlace, 10252).rows.map((r) => r.teamId)).toEqual([246390, 248400, 246624]);
    const twice = capture('league-standings-10252') as Row[];
    expect(() => normalizeStandings([...twice, twice[0]], 10252)).toThrow('is listed twice');
    const badKey = capture('league-standings-10252') as Row[];
    const keyed = badKey[0].rounds as Record<string, unknown>;
    badKey[0].rounds = { ...keyed, x: keyed['21180'] };
    expect(() => normalizeStandings(badKey, 10252)).toThrow('has a round x, not a round id');
  });

  it('refuses a row of another event, a row listed twice, another time zone and a row missing a field', () => {
    const rows = matches2136();
    const other = rows.map((r) => (r.id === 801259 ? { ...r, event_id: 2164 } : r));
    expect(() => normalizeMatches(other, 2136)).toThrow('tm2sign: match 801259 is of event 2164, not 2136: was the filter read?');
    const teams = capture('scheduler-teams-2136') as Row[];
    expect(() => normalizeTeams(teams, 2164)).toThrow('is of event 2136, not 2164');
    expect(() => normalizeMatches([...rows, rows[0]], 2136)).toThrow(`tm2sign: match ${rows[0].id as number} is listed twice`);
    expect(() => normalizeTeams([...teams, teams[3]], 2136)).toThrow('is listed twice');
    expect(() => normalizeMatches([{ ...rows[0], timezone: 'America/New_York' }], 2136)).toThrow(
      `tm2sign: match ${rows[0].id as number} is in America/New_York, not America/Los_Angeles`,
    );
    const event = capture('event-2136') as Row;
    expect(() => normalizeEvent({ ...event, timezone: 'UTC' })).toThrow('tm2sign: event 2136 is in UTC, not America/Los_Angeles');
    const profile = event.schedulerEventProfile as Row;
    expect(() => normalizeEvent({ ...event, schedulerEventProfile: { ...profile, event_id: 2164 } })).toThrow(
      "tm2sign: event 2136's scheduler profile is of event 2164",
    );
    const noStart: Row = { ...rows[0] };
    delete noStart.start_time;
    expect(() => normalizeMatches([noStart], 2136)).toThrow();
  });

  it('gives the same value whatever the order of the rows', () => {
    const rows = matches2136();
    const asGiven = normalizeMatches(rows, 2136);
    expect(normalizeMatches([...matches2136()].reverse(), 2136)).toEqual(asGiven);
    const ids = asGiven.map((m) => m.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });

  it('reads a whole event into every list', () => {
    const raw = {
      event: capture('event-2136'),
      divisions: capture('event-divisions-2136'),
      rounds: capture('scheduler-rounds-10252'),
      groups: captureRows('scheduler-groups-2136-p1'),
      poolBrackets: capture('scheduler-pool-brackets-2136-10258'),
      courts: captureRows('scheduler-courts-2136-p2'),
      teams: capture('scheduler-teams-2136'),
      matches: matches2136(),
      standings: [{ divisionId: 10252, rows: capture('league-standings-10252') }],
    };
    const all = normalize(raw);
    expect(all.event.resultsPublic).toBe(true);
    expect(all).toEqual({
      event: normalizeEvent(capture('event-2136')),
      divisions: normalizeDivisions(capture('event-divisions-2136'), 2136),
      rounds: normalizeRounds(capture('scheduler-rounds-10252'), 2136),
      groups: normalizeGroups(captureRows('scheduler-groups-2136-p1'), 2136),
      poolBrackets: normalizePoolBrackets(capture('scheduler-pool-brackets-2136-10258'), 2136),
      courts: normalizeCourts(captureRows('scheduler-courts-2136-p2'), 2136),
      teams: normalizeTeams(capture('scheduler-teams-2136'), 2136),
      matches: normalizeMatches(matches2136(), 2136),
      standings: [normalizeStandings(capture('league-standings-10252'), 10252)],
    });
    expect([all.divisions, all.rounds, all.groups, all.poolBrackets, all.courts, all.teams, all.matches].map((l) => l.length)).toEqual([9, 8, 3, 3, 3, 10, 9]);
    expect(() => normalize({ ...raw, standings: [...raw.standings, { divisionId: 10252, rows: [] }] })).toThrow(
      'tm2sign: the standings of division 10252 are given twice',
    );
    // Standings come out by division id, whatever the order they were read in.
    const twoDivisions = normalize({ ...raw, standings: [{ divisionId: 10258, rows: [] }, ...raw.standings] });
    expect(twoDivisions.standings.map((s) => s.divisionId)).toEqual([10252, 10258]);
    // A list read from another event's filter is refused here too.
    expect(() => normalize({ ...raw, teams: captureRows('scheduler-teams-2164-p22') })).toThrow('is of event 2164, not 2136');
  });
});
