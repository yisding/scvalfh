/**
 * The volleyball rating's three readers (src/ingest/volleyball-rating/{tm2sign,sportwrench,aes}-results.ts) on small made-up
 * answers in each source's own shape, and `pnpm fetch-volleyball-results` through its fetch seam. No test touches the network.
 */

import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from '../../../scripts/by-hand/fetch-volleyball-results';
import { divisionsUrl, eventUrl, matchesUrl, roundsUrl, teamsUrl } from '../../../src/ingest/sources/tm2sign/requests';
import { readAesResults } from '../../../src/ingest/volleyball-rating/aes-results';
import { VolleyballResultsSchema } from '../../../src/ingest/volleyball-rating/results-schema';
import { readSportWrenchResults } from '../../../src/ingest/volleyball-rating/sportwrench-results';
import { readTm2Results, type Get } from '../../../src/ingest/volleyball-rating/tm2sign-results';

const DAY = '2026-12-24';
/** Answers by address, and every address asked for. */
function source(answers: Record<string, unknown>): { get: Get; asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    get: async (url) => {
      asked.push(url);
      if (!(url in answers)) throw new Error(`no answer for ${url}`);
      return structuredClone(answers[url]);
    },
  };
}

const SETS = ['one', 'two', 'three', 'four', 'five'] as const;
const tm2Match = (division: number, round: number | null, day: string, a: number | null, b: number | null, ...sets: [number, number][]) => ({
  event_division_id: division,
  scheduler_round_id: round,
  start_time: Date.parse(day) / 1000,
  position_one_scheduler_team_id: a,
  position_two_scheduler_team_id: b,
  ...Object.fromEntries(SETS.flatMap((n, i) => [[`position_one_score_${n}`, sets[i]?.[0] ?? null], [`position_two_score_${n}`, sets[i]?.[1] ?? null]])),
});
const decided = <T>(match: T, won: number, lost: number) => ({ ...match, winning_scheduler_team_id: won, losing_scheduler_team_id: lost });
const page = (rows: unknown[]) => ({ data: rows, current_page: 1, last_page: 1, total: rows.length, per_page: 100 });
const tm2 = (isPublic = true) => ({
  [eventUrl(7)]: { id: 7, name: 'Winter  Classic', schedulerEventProfile: { event_id: 7, is_result_lookup_public_view_enabled: isPublic } },
  [divisionsUrl(7)]: [{ id: 1, name: '15 Open' }, { id: 2, name: '16 Boys' }],
  [teamsUrl(7)]: [
    { id: 11, name: 'Alpha 15-1', club_name: 'Alpha VBC', alternate_identifier: 'g15alpha1nc' },
    { id: 12, name: 'Coach Someone', club_name: 'Other VBC', alternate_identifier: 'G15OTHER1SC' },
    { id: 13, name: 'No Code 15', club_name: null, alternate_identifier: null },
    { id: 14, name: 'Boys entered with girls', club_name: 'Alpha VBC', alternate_identifier: 'B15ALPHA1NC' },
  ],
  [roundsUrl(1)]: [{ id: 101, is_result_lookup_public_view_enabled: true }, { id: 102, is_result_lookup_public_view_enabled: false }],
  [roundsUrl(2)]: [],
  [matchesUrl(7, { page: 1 })]: page([
    // 7 in the evening in California is the next day in UTC.
    decided(tm2Match(1, 101, '2026-01-11T03:00:00Z', 11, 12, [25, 20], [23, 25], [15, 10]), 11, 12),
    // Its teams were changed after it was scored: the loser is neither.
    decided(tm2Match(1, 101, '2026-01-10T18:00:00Z', 11, 12, [25, 1]), 11, 13),
    // Won by the team its sets say lost.
    decided(tm2Match(1, 101, '2026-01-10T18:00:00Z', 11, 12, [25, 1]), 12, 11),
    tm2Match(1, 101, '2026-01-10T18:00:00Z', 13, 11, [10, 25], [0, 0]),
    tm2Match(1, 102, '2026-01-10T18:00:00Z', 11, 12, [25, 1]),
    tm2Match(1, 101, '2026-01-10T18:00:00Z', 11, null, [25, 1]),
    tm2Match(1, 101, '2026-01-10T18:00:00Z', 11, 14, [25, 1]),
    tm2Match(1, 101, '2026-01-10T18:00:00Z', 12, 13),
    tm2Match(2, null, '2026-01-10T18:00:00Z', 11, 12, [25, 1]),
  ]),
});

describe('an event of TM2Sign', () => {
  it('is its girls’ scored matches on their Pacific days, with no hidden round, no boys’ team, no set never played and no match its own winner contradicts', async () => {
    const file = await readTm2Results(source(tm2()).get, 7, DAY);
    expect(file).toEqual({
      id: 'tm2sign-7', name: 'Winter Classic', source: 'tm2sign', url: eventUrl(7), season: '2025-26', capturedOn: DAY, partial: true, divisions: ['15 Open'],
      // Another region's team goes by its code and club: its own name, here a coach's, is not kept.
      teams: [['G15ALPHA1NC', 'Alpha 15-1', 'Alpha VBC'], ['G15OTHER1SC', null, 'Other VBC'], [null, 'No Code 15', null]],
      matches: [['2026-01-10', 0, 0, 1, '25-20 23-25 15-10'], ['2026-01-10', 0, 2, 0, '10-25']],
    });
  });

  it('with its results private is not read', async () => {
    const { get, asked } = source(tm2(false));
    await expect(readTm2Results(get, 7, DAY)).rejects.toThrow('keeps its results private');
    expect(asked).toEqual([eventUrl(7)]);
  });
});

const SW = 'https://eventslegacy.ottoevent.ai/api/esw/abc123';
const sportWrench = {
  [SW]: { long_name: 'Desert Rave', days: ['2026-02-14'] },
  [`${SW}/divisions`]: [{ division_id: 1, name: '15 Open', gender: 'female' }, { division_id: 2, name: '16 Boys', gender: 'male' }],
  [`${SW}/divisions/1/standings`]: { gold: { rows: [{ roster_team_id: 11, team_name: 'Alpha 15-1', organization_code: 'G15ALPHA1NC', club_name: 'Alpha VBC' }] }, silver: [{ roster_team_id: '12', team_name: 'Bravo 15', organization_code: 'G15BRAVO1SC' }] },
  [`${SW}/courts_matches/2026-02-14/hour/0/hours/24/0`]: {
    courts: [
      { matches: [
        { match_id: 'm1', division_id: 1, team1_roster_id: 11, team2_roster_id: 12, res_winner: 2, scores: '2-1 (25-20, 23-25, 15-10)' },
        { match_id: 'm2', division_id: 1, team1_roster_id: 12, team2_roster_id: 11, res_winner: 1, scores: '2-0 (25-20, 25-23)' },
        { match_id: 'm4', division_id: 1, team1_roster_id: 11, team2_roster_id: 12, res_winner: 2, scores: '0-1  (8-15)' },
        { match_id: 'm3', division_id: 2, team1_roster_id: 21, team2_roster_id: 22, res_winner: 1, scores: '2-0 (25-20, 25-23)' },
      ] },
    ],
  },
};

describe('an event of SportWrench', () => {
  it('has a match’s sets turned round when the second team won and the winner’s points are printed first, as they are but once', async () => {
    const file = await readSportWrenchResults(source(sportWrench).get, 'abc123', DAY);
    expect(file).toMatchObject({ id: 'sportwrench-abc123', name: 'Desert Rave', season: '2025-26', partial: false, divisions: ['15 Open'] });
    expect(file.teams).toEqual([['G15ALPHA1NC', 'Alpha 15-1', 'Alpha VBC'], ['G15BRAVO1SC', null, null]]);
    expect(file.matches).toEqual([['2026-02-14', 0, 0, 1, '20-25 25-23 10-15'], ['2026-02-14', 0, 0, 1, '8-15'], ['2026-02-14', 0, 1, 0, '25-20 25-23']]);
  });

  it('is partial while a match is not finished, and refuses what is no key', async () => {
    const unfinished = structuredClone(sportWrench) as typeof sportWrench;
    Object.values(unfinished).forEach((v) => {
      if ('courts' in v) (v.courts[0]!.matches[1] as { res_winner: number | null }).res_winner = null;
    });
    const file = await readSportWrenchResults(source(unfinished).get, 'abc123', DAY);
    expect([file.partial, file.matches.length]).toEqual([true, 2]);
    await expect(readSportWrenchResults(source({}).get, '../other', DAY)).rejects.toThrow('no event key');
  });
});

const AES = 'https://results.advancedeventsystems.com';
const aesTeam = (id: number, code: string | null, division: number, won: number, lost: number, text = '') => ({
  TeamId: id, TeamName: `Team ${id}`, TeamCode: code, TeamText: text, MatchesWon: won, MatchesLost: lost, Club: { Name: `Club ${id}` }, Division: { DivisionId: division, Name: division === 1 ? '15 Open' : division === 2 ? '16 Club' : '17 Club' },
});
const aesMatch = (id: number, a: number, b: number, winner: 1 | 2 | 0, ...sets: [number, number][]) => ({
  MatchId: id, FirstTeamId: a, SecondTeamId: b, FirstTeamWon: winner === 1, SecondTeamWon: winner === 2, HasScores: sets.length > 0, TypeOfOutcome: winner === 0 ? 3 : 1,
  ScheduledStartDateTime: '2026-05-09T08:00:00', Sets: sets.map(([x, y]) => ({ FirstTeamScore: x, SecondTeamScore: y })),
});
const listed = (teams: unknown[], count = teams.length) => ({ '@odata.count': count, value: teams });
const TEAMS = `${AES}/odata/KEY=/standings(dId=null,cId=null,tIds=[])?$orderby=TeamCode&$count=true`;
const aes = {
  [`${AES}/api/event/KEY=`]: { EventId: 9, Name: 'Spring Cup' },
  [TEAMS]: listed([
    // Three of the region's teams in the first division, one of them known by its label; one in the second; none in the third.
    aesTeam(1, 'G15ALPHA1NC', 1, 2, 1), aesTeam(2, 'G15BRAVO1NC', 1, 0, 1), aesTeam(3, null, 1, 0, 0, 'Charlie 15 (NC) (3)'), aesTeam(4, 'G15OTHER1SC', 1, 0, 1), aesTeam(5, 'G15OTHER2SC', 1, 0, 0),
    aesTeam(6, 'G16ALPHA1NC', 2, 1, 0), aesTeam(7, 'G16OTHER1SC', 2, 0, 1),
    aesTeam(8, 'G17OTHER1SC', 3, 1, 0), aesTeam(9, 'G17OTHER2SC', 3, 0, 1),
  ]),
  [`${AES}/api/event/KEY=/division/1/playdays`]: [{ DateTime: '2026-05-09T00:00:00', HasPools: true, HasBrackets: true }],
  [`${AES}/api/event/KEY=/division/1/pools/2026-05-09`]: [{ PlayId: 70, Teams: [{ TeamId: 1 }, { TeamId: 2 }, { TeamId: 3 }] }, { PlayId: 71, Teams: [{ TeamId: 4 }, { TeamId: 5 }] }],
  [`${AES}/api/event/KEY=/poolsheet/70`]: { Matches: [aesMatch(501, 1, 2, 1, [25, 20], [25, 21]), aesMatch(502, 1, 3, 0, [25, 20], [20, 25]), { ...aesMatch(503, 2, 3, 1), ScheduledStartDateTime: '0001-01-01T00:00:00' }] },
  [`${AES}/api/event/KEY=/division/1/brackets/2026-05-09`]: [{ Roots: [{ Match: aesMatch(504, 1, 4, 1, [25, 12], [25, 13]), TopSource: { Match: null, TopSource: null, BottomSource: null }, BottomSource: null }] }],
  // One match of the first team's three is in no pool and no bracket; another is won by the side its sets say lost, and left out.
  [`${AES}/api/event/KEY=/division/1/team/1/schedule/past`]: [{ Match: aesMatch(501, 1, 2, 1, [25, 20], [25, 21]) }, { Match: aesMatch(505, 5, 1, 1, [25, 18], [25, 19]) }, { Match: aesMatch(507, 1, 4, 1, [25, 18], [23, 25], [17, 25]) }],
  [`${AES}/api/event/KEY=/division/2/team/6/schedule/past`]: [{ Match: aesMatch(506, 6, 7, 1, [25, 18], [25, 19]) }],
};

describe('an event of Advanced Event Systems', () => {
  it('is read for the region: by pools and brackets where it has many teams, by their schedules where few, and not at all where none', async () => {
    const { get, asked } = source(aes);
    const file = await readAesResults(get, 'KEY=', DAY);
    expect(file).toMatchObject({ id: 'aes-9', name: 'Spring Cup', season: '2025-26', partial: true, divisions: ['15 Open', '16 Club'] });
    expect(file.teams.map((t) => t[0])).toEqual(['G15ALPHA1NC', 'G15BRAVO1NC', 'G15OTHER1SC', 'G15OTHER2SC', 'G16ALPHA1NC', 'G16OTHER1SC', null]);
    expect(file.matches).toEqual([
      ['2026-05-09', 0, 0, 1, '25-20 25-21'],
      ['2026-05-09', 0, 0, 2, '25-12 25-13'],
      // Level in sets, and kept.
      ['2026-05-09', 0, 0, 6, '25-20 20-25'],
      ['2026-05-09', 0, 3, 0, '25-18 25-19'],
      ['2026-05-09', 1, 4, 5, '25-18 25-19'],
    ]);
    // The pool with none of the region's teams and the third division are not asked for.
    expect(asked.filter((u) => /poolsheet\/71|division\/3/.test(u))).toEqual([]);
  });

  it('keeps a match level in sets of a team with no win and no loss, in a division with few of the region’s teams', async () => {
    const teams = [aesTeam(6, 'G16ALPHA1NC', 2, 0, 0), aesTeam(7, 'G16OTHER1SC', 2, 0, 0)];
    const schedule = `${AES}/api/event/KEY=/division/2/team/6/schedule/past`;
    const { get } = source({ ...aes, [TEAMS]: listed(teams), [schedule]: [{ Match: aesMatch(508, 6, 7, 0, [25, 18], [19, 25]) }] });
    expect((await readAesResults(get, 'KEY=', DAY)).matches).toEqual([['2026-05-09', 0, 0, 1, '25-18 19-25']]);
  });

  it('with a team list cut short is not read', async () => {
    const { get } = source({ ...aes, [TEAMS]: listed([aesTeam(1, 'G15ALPHA1NC', 1, 2, 1)], 9) });
    await expect(readAesResults(get, 'KEY=', DAY)).rejects.toThrow('lists 1 of 9 teams');
    await expect(readAesResults(get, '../KEY', DAY)).rejects.toThrow('no event key');
  });
});

describe('fetch-volleyball-results', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'volleyball-results-'));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });
  const written = () => VolleyballResultsSchema.parse(JSON.parse(readFileSync(path.join(dir, 'aes-9.json'), 'utf8')));
  /** Answers at once: the pause between requests is the run's own, a second each. */
  const fetchImpl = vi.fn(async (url: string | URL | Request) => new Response(JSON.stringify((aes as Record<string, unknown>)[String(url)]), { headers: { 'content-type': 'application/json' } }));

  it('writes the event’s file, and writes it again from its own capture with no request', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date', 'performance'] });
    try {
      const run = main(['--aes', 'KEY=', '--captured-on', DAY, '--capture', path.join(dir, 'answers.txt')], { fetchImpl: fetchImpl as unknown as typeof fetch, outDir: dir });
      await vi.runAllTimersAsync();
      expect(await run).toBe(0);
    } finally {
      vi.useRealTimers();
    }
    const first = written();
    expect(first.matches).toHaveLength(5);
    rmSync(path.join(dir, 'aes-9.json'));
    fetchImpl.mockClear();
    expect(await main(['--aes', 'KEY=', '--captured-on', DAY, '--replay', path.join(dir, 'answers.txt')], { fetchImpl: fetchImpl as unknown as typeof fetch, outDir: dir })).toBe(0);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(written()).toEqual(first);
  });

  it('takes one event, and with --dry-run writes nothing', async () => {
    await expect(main([], { outDir: dir })).rejects.toThrow('name one event');
    await expect(main(['--aes', 'A', '--tm2sign', '7'], { outDir: dir })).rejects.toThrow('name one event');
    await expect(main(['--tm2sign', '7', '--whole'], { outDir: dir })).rejects.toThrow('--whole goes with --aes');
    expect(readdirSync(dir)).toEqual([]);
  });
});
