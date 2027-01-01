/**
 * The NCVA league's pages as data (src/domain/club-season; DESIGN §41), on a file built in memory and validated against
 * the event file contract, so every case is one a real file can hold: a pool table counted from its matches, with the
 * finish only where a later seat states it and the pool is complete; a bracket drawn from the tracking labels, with a
 * bye, a match not played, a forfeit recorded as 25-0 sets and a seat from another bracket; a seat's source in words; a
 * team's season across its rows and age groups, ordered by the instant across a DST change and dayed in Pacific time; a
 * hidden round leaving nothing; the addresses and the redirects of a former slug.
 */
import { describe, expect, it } from 'vitest';

import { ordinal } from '../../../src/core/words';
import {
  ageGroupPath,
  ageGroupSlug,
  ageGroupSlugs,
  ageGroupTitle,
  formerSlugRedirects,
  roundSlugs,
  teamPath,
} from '../../../src/domain/club-season/addresses';
import {
  bracketColumns,
  matchNumber,
  LABEL_SHAPE,
  sourceRound,
} from '../../../src/domain/club-season/bracket';
import { compareLabels, leagueOf, resultsShown } from '../../../src/domain/club-season/league-index';
import { fromSide, teamSeason } from '../../../src/domain/club-season/team-season';
import { orderStandings } from '../../../src/domain/club-season/standings-order';
import { orderWords } from '../../../src/site/features/club-season/league/age-group-view';
import {
  placesCover,
  placesStated,
  poolTable,
  readSeatSource,
} from '../../../src/domain/club-season/pool-table';
import {
  setPointsLegible,
  loadNcvaEvent,
  type NcvaEventFile,
  type NcvaMatch,
  type NcvaSeat,
} from '../../../src/domain/club-season/ncva-event-schema';
import {
  startTime,
  pointsWords,
  scoreWords,
  seatSourceWords,
  setsWords,
} from '../../../src/site/features/club-season/league/league-words';

// ---------------------------------------------------------------- a file built in memory

const seat = (team: number | null, poolSeed: number | null, from: string | null, sets: number | null): NcvaSeat => ({
  team,
  seed: poolSeed,
  poolSeed,
  from,
  sets,
});

let nextId = 900;
function match(poolId: number, label: string, start: string, one: NcvaSeat, two: NcvaSeat, points: [number, number][]): NcvaMatch {
  const scored = points.length > 0;
  const a = points.filter(([x, y]) => x > y).length;
  const b = points.length - a;
  const winner = !scored ? null : a > b ? one.team : two.team;
  const loser = !scored ? null : a > b ? two.team : one.team;
  return {
    id: nextId++,
    poolId,
    courtId: 70,
    start,
    label,
    one: { ...one, sets: scored ? a : null },
    two: { ...two, sets: scored ? b : null },
    points,
    winner,
    loser,
    split: false,
    tiebreaker: false,
    workTeam: null,
  };
}

/** Two age groups: the 16s (a pool round, a bracket round, a hidden-or-not third round) and 18/17 League (one pool). */
function buildFile(opts: { hideRound3?: boolean; hideRound1?: boolean } = {}): NcvaEventFile {
  nextId = 900;
  const hide = opts.hideRound3 ?? false;
  // Qualifier Round 1 hidden as the fetch hides it: its matches lose their sets, points and winner; League 1's seats
  // keep their teams and their `from` labels, which name Round 1's places and outcomes.
  const hide1 = opts.hideRound1 ?? false;
  const matches: NcvaMatch[] = [
    // Round 1, Pool 1: 11, 12, 13; every team wins one. Saturday March 7, 2026 (PST).
    match(301, '16R1G1P1M1', '2026-03-07T17:00:00Z', seat(11, 1, null, null), seat(12, 2, null, null), [[25, 20], [25, 18]]),
    match(301, '16R1G1P1M2', '2026-03-07T18:00:00Z', seat(12, 2, null, null), seat(13, 3, null, null), [[25, 23], [20, 25], [15, 10]]),
    match(301, '16R1G1P1M3', '2026-03-07T19:00:00Z', seat(11, 1, null, null), seat(13, 3, null, null), [[18, 25], [22, 25]]),
    // Pool 2: 14 alone with 15's row in this age group? No: 14 against nobody yet (a seat not filled), not complete.
    match(302, '16R1G1P2M1', '2026-03-07T20:00:00Z', seat(14, 1, null, null), seat(null, 2, '16R0-2nd', null), []),
    // Round 2, Bracket 1 (three teams: seed 1 has a bye). Sunday March 8, 2026, the first day of PDT.
    match(303, '16R2G1B1M1', '2026-03-08T17:00:00Z', seat(12, 2, '16R1G1P1-2nd', null), seat(13, 3, '16R1G1P1-3rd', null), [[25, 21], [25, 19]]),
    // The final, not played: no result.
    match(303, '16R2G1B1M2', '2026-03-08T18:00:00Z', seat(11, 1, '16R1G1P1-1st', null), seat(12, 2, '16R2G1B1M1*W', null), []),
    // Bracket 2, one match labelled as the bracket: the loser of Bracket 1's first match against 14, a forfeit (25-0).
    match(304, '16R2G1B2', '2026-03-08T19:00:00Z', seat(13, 1, '16R2G1B1M1*L', null), seat(14, 2, '16R1G1P2-1st', null), [[25, 0], [25, 0]]),
    // 18/17 League, Pool 1: the 16s' team 13 is not in it; team 15 (the third team's second row) plays 16, late on
    // Saturday.
    match(306, '1817R1G1P1M1', '2026-03-08T06:30:00Z', seat(15, 1, null, null), seat(16, 2, null, null), [[25, 10], [25, 11]]),
  ];
  if (hide) {
    matches.push(match(305, '16R3G1P1M1', '2026-03-08T21:00:00Z', seat(11, 1, null, null), seat(14, 2, null, null), []));
  } else {
    matches.push(match(305, '16R3G1P1M1', '2026-03-08T21:00:00Z', seat(11, 1, null, null), seat(14, 2, null, null), [[25, 15], [25, 16]]));
  }
  matches.sort((a, b) => a.id - b.id);
  if (hide1) {
    for (const m of matches) {
      if (m.poolId !== 301 && m.poolId !== 302) continue;
      Object.assign(m, { points: [], winner: null, loser: null, one: { ...m.one, sets: null }, two: { ...m.two, sets: null } });
    }
  }
  const file = {
    fetchedAt: '2026-12-12T07:12:51Z',
    key: 'power-league',
    season: '2025-26',
    source: 'https://api.example.invalid/events/1',
    event: { id: 1, name: 'Test League', dates: ['2026-03-07', '2026-03-08'], resultsPublic: true },
    ageGroups: [
      { id: 1, name: '16', abbreviation: '16', ages: [16], dates: ['2026-03-07', '2026-03-08'], order: 3 },
      { id: 2, name: '18/17 League', abbreviation: '1817', ages: [18, 17], dates: ['2026-03-07'], order: 999 },
    ],
    rounds: [
      { id: 10, ageGroupId: 1, name: 'Qualifier Round 1', abbreviation: 'R1', order: 1, resultsPublic: !hide1, standingsRound: false },
      { id: 11, ageGroupId: 1, name: 'League 1', abbreviation: 'R2', order: 2, resultsPublic: true, standingsRound: true },
      { id: 12, ageGroupId: 1, name: 'League 2', abbreviation: 'R3', order: 3, resultsPublic: !hide, standingsRound: true },
      { id: 13, ageGroupId: 2, name: 'Round 1', abbreviation: 'R1', order: 1, resultsPublic: true, standingsRound: false },
    ],
    groups: [
      { id: 20, roundId: 10, name: 'Seeds 1-6', abbreviation: 'G1', order: 1 },
      { id: 21, roundId: 11, name: 'Gold', abbreviation: 'G1', order: 1 },
      { id: 22, roundId: 12, name: 'Gold', abbreviation: 'G1', order: 1 },
      { id: 23, roundId: 13, name: 'Seeds 1-2', abbreviation: 'G1', order: 1 },
    ],
    pools: [
      { id: 301, groupId: 20, kind: 'pool', name: 'Pool 1', abbreviation: 'P1', label: '16R1G1P1', order: 1, teams: 3, complete: true, winnerFinishes: null },
      { id: 302, groupId: 20, kind: 'pool', name: 'Pool 2', abbreviation: 'P2', label: '16R1G1P2', order: 2, teams: 2, complete: false, winnerFinishes: null },
      { id: 303, groupId: 21, kind: 'bracket', name: 'Bracket 1', abbreviation: 'B1', label: '16R2G1B1', order: 1, teams: 3, complete: false, winnerFinishes: 1 },
      { id: 304, groupId: 21, kind: 'bracket', name: 'Bracket 2', abbreviation: 'B2', label: '16R2G1B2', order: 2, teams: 2, complete: false, winnerFinishes: null },
      { id: 305, groupId: 22, kind: 'pool', name: 'Pool 1', abbreviation: 'P1', label: '16R3G1P1', order: 1, teams: 2, complete: !hide, winnerFinishes: null },
      { id: 306, groupId: 23, kind: 'pool', name: 'Pool 1', abbreviation: 'P1', label: '1817R1G1P1', order: 1, teams: 2, complete: true, winnerFinishes: null },
      { id: 307, groupId: 21, kind: 'bracket', name: '7th vs 8th', abbreviation: 'B3', label: '16R2G1B3', order: 3, teams: 2, complete: false, winnerFinishes: 7 },
    ],
    sites: [{ id: 60, name: 'Test Gym' }],
    courts: [{ id: 70, siteId: 60, name: 'Test Gym 1', abbreviation: 'CT 1' }],
    teams: [
      { slug: 'g16aaa1nc', byRow: false, code: 'G16AAA1NC', name: 'Alpha 16', club: 'Alpha VBC', clubSlug: 'alpha', rows: [{ id: 11, ageGroupId: 1, name: 'Alpha 16', club: 'Alpha VBC' }], formerSlugs: ['power-league-11'] },
      { slug: 'g16ccc1nc', byRow: false, code: 'G16CCC1NC', name: 'Gamma 16', club: 'Gamma', clubSlug: 'gamma', rows: [
        { id: 13, ageGroupId: 1, name: 'Gamma 16', club: 'Gamma' },
        { id: 15, ageGroupId: 2, name: 'Gamma 16 League', club: 'Gamma' },
      ] },
      { slug: 'g16ddd1nc', byRow: false, code: 'G16DDD1NC', name: 'Delta 16', club: null, clubSlug: null, rows: [{ id: 14, ageGroupId: 1, name: 'Delta 16', club: null }] },
      { slug: 'g17eee1nc', byRow: false, code: 'G17EEE1NC', name: 'Echo 17', club: 'Echo', clubSlug: 'echo', rows: [{ id: 16, ageGroupId: 2, name: 'Echo 17', club: 'Echo' }] },
      { slug: 'power-league-12', byRow: true, code: null, name: 'Beta 16', club: 'Beta', clubSlug: 'beta', rows: [{ id: 12, ageGroupId: 1, name: 'Beta 16', club: 'Beta' }] },
    ],
    matches,
    standings: hide || hide1
      ? []
      : [
          { ageGroupId: 1, team: 11, place: 1, score: 741.75, rounds: [{ roundId: 10, groupId: 20, finish: 1, score: null }, { roundId: 11, groupId: 21, finish: 1, score: 300 }, { roundId: 12, groupId: 22, finish: 1, score: 441.75 }] },
          { ageGroupId: 1, team: 12, place: 2, score: 600, rounds: [{ roundId: 11, groupId: 21, finish: 2, score: 600 }] },
          { ageGroupId: 1, team: 13, place: 3, score: 0, rounds: [] },
          { ageGroupId: 1, team: 14, place: null, score: null, rounds: [] },
        ],
  };
  return loadNcvaEvent('built in memory', file);
}

// ---------------------------------------------------------------- tests

describe('the built file', () => {
  it('is a valid event file both ways (so every case below is one a real file can hold)', () => {
    expect(() => buildFile()).not.toThrow();
    expect(() => buildFile({ hideRound3: true })).not.toThrow();
    expect(() => buildFile({ hideRound1: true })).not.toThrow();
  });
});

describe('addresses', () => {
  it('slugs an age group by its name and titles a bare age as its age group', () => {
    expect(ageGroupSlug({ name: '16' })).toBe('16');
    expect(ageGroupSlug({ name: '18 Championship' })).toBe('18-championship');
    expect(ageGroupSlug({ name: '18/17 League' })).toBe('18-17-league');
    expect(ageGroupTitle({ name: '16' })).toBe('16s');
    expect(ageGroupTitle({ name: '18/17 League' })).toBe('18/17 League');
    expect(ageGroupPath('2025-26', 'power-league', { slug: '18-championship' })).toBe('/club-season/2025-26/power-league/18-championship');
  });

  it('gives two age groups whose names slug alike two addresses, the earlier keeping the plain word', () => {
    const slugs = ageGroupSlugs([
      { id: 8, name: '18-17 League', order: 8 },
      { id: 7, name: '18/17 League', order: 7 },
      { id: 1, name: '16', order: 1 },
    ]);
    expect([...slugs.entries()]).toEqual([[8, '18-17-league-8'], [7, '18-17-league'], [1, '16']]);
    // In the index, every page's address word is its own (the params and the links read it).
    const file = buildFile();
    const twin = { ...file.ageGroups[0], id: 999, order: 99 };
    const league = leagueOf({ ...file, ageGroups: [...file.ageGroups, twin] });
    const words = league.ageGroups.map((a) => a.slug);
    expect(new Set(words).size).toBe(words.length);
    expect(words[0]).toBe(ageGroupSlug(file.ageGroups[0]));
  });

  it('slugs rounds by name; of two same-named rounds the first keeps the bare word and the later takes its order', () => {
    const slugs = roundSlugs([
      { id: 1, name: 'League 1', order: 3 },
      { id: 2, name: 'Region Champs - Round I', order: 6 },
      { id: 4, name: 'Round 1', order: 2 },
      { id: 3, name: 'Round 1', order: 1 },
    ]);
    expect([...slugs.entries()]).toEqual([[1, 'league-1'], [2, 'region-champs-round-i'], [4, 'round-1-2'], [3, 'round-1']]);
  });

  it('never gives two rounds one word: a later name that slugs to an earlier suffixed word takes another', () => {
    const slugs = roundSlugs([
      { id: 1, name: 'Round 1', order: 1 },
      { id: 2, name: 'Round 1', order: 2 },
      { id: 3, name: 'Round 1-2', order: 3 },
      { id: 4, name: 'Round 1-2', order: 3 },
    ]);
    expect([...slugs.values()]).toEqual(['round-1', 'round-1-2', 'round-1-2-3', 'round-1-2-3-2']);
    // Adding the later rounds moved no earlier one.
    expect(roundSlugs([{ id: 1, name: 'Round 1', order: 1 }, { id: 2, name: 'Round 1', order: 2 }]).get(2)).toBe('round-1-2');
  });

  it('keeps a published round address when a second round of its name is added mid-season', () => {
    const before = roundSlugs([{ id: 1, name: 'League 1', order: 3 }]);
    const after = roundSlugs([
      { id: 1, name: 'League 1', order: 3 },
      { id: 9, name: 'League 1', order: 7 },
    ]);
    expect(after.get(1)).toBe(before.get(1));
    expect(after.get(9)).toBe('league-1-7');
  });

  it('gives a team whose club slug has a record a page and any other none', () => {
    const isClub = (slug: string) => slug === 'alpha';
    expect(teamPath('2025-26', { slug: 'g16aaa1nc', clubSlug: 'alpha' }, isClub)).toBe('/clubs/alpha/2025-26/g16aaa1nc');
    expect(teamPath('2025-26', { slug: 'g16ddd1nc', clubSlug: null }, isClub)).toBeNull();
    // A slug with no record (a stale one) is no page.
    expect(teamPath('2025-26', { slug: 'g16eee1nc', clubSlug: 'gone' }, isClub)).toBeNull();
  });

  it('forwards a former slug to the team page, only for a team with a page', () => {
    const file = buildFile();
    expect(formerSlugRedirects([{ season: '2025-26', file }], () => true)).toEqual([
      { source: '/clubs/alpha/2025-26/power-league-11', destination: '/clubs/alpha/2025-26/g16aaa1nc', permanent: true },
    ]);
    const noClub = { ...file, teams: file.teams.map((t) => (t.slug === 'g16aaa1nc' ? { ...t, clubSlug: null } : t)) };
    expect(formerSlugRedirects([{ season: '2025-26', file: noClub }], () => true)).toEqual([]);
    expect(formerSlugRedirects([{ season: '2025-26', file }], (slug) => slug !== 'alpha')).toEqual([]);
  });
});

describe('public flags', () => {
  it('shows a round only when the event and the round are both public', () => {
    expect(resultsShown({ event: { resultsPublic: true } as never }, { resultsPublic: true })).toBe(true);
    expect(resultsShown({ event: { resultsPublic: true } as never }, { resultsPublic: false })).toBe(false);
    expect(resultsShown({ event: { resultsPublic: false } as never }, { resultsPublic: true })).toBe(false);
  });

  it('indexes a hidden round as not shown, with no standings for its age group', () => {
    const league = leagueOf(buildFile({ hideRound3: true }));
    const sixteens = league.ageGroups.find((a) => a.slug === '16')!;
    expect(sixteens.rounds.map((r) => [r.slug, r.shown])).toEqual([
      ['qualifier-round-1', true],
      ['league-1', true],
      ['league-2', false],
    ]);
    expect(sixteens.standings).toEqual([]);
  });
});

describe('tracking labels', () => {
  it('reads a place, a winner, a loser, and anything else as given', () => {
    expect(readSeatSource('16R1G1P1-2nd')).toEqual({ kind: 'place', label: '16R1G1P1', place: 2 });
    expect(readSeatSource('16R3G1B1M1*W')).toEqual({ kind: 'match', label: '16R3G1B1M1', outcome: 'winner' });
    expect(readSeatSource('1817R4G9B6*L')).toEqual({ kind: 'match', label: '1817R4G9B6', outcome: 'loser' });
    expect(readSeatSource('Seed 4')).toEqual({ kind: 'other', text: 'Seed 4' });
  });

  it('orders labels as read: M2 before M10', () => {
    expect(['16R1M10', '16R1M2', '16R1M1'].sort(compareLabels)).toEqual(['16R1M1', '16R1M2', '16R1M10']);
  });

  it('numbers a bracket match, and a one-match bracket labelled as the bracket has no number', () => {
    expect(matchNumber({ label: '16R2G1B1M2' }, { label: '16R2G1B1' })).toBe(2);
    expect(matchNumber({ label: '16R2G1B2' }, { label: '16R2G1B2' })).toBeNull();
  });

  it('words ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(
      ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th'],
    );
  });

  it('says where a seat comes from, from the page of the pool or bracket it is in', () => {
    const league = leagueOf(buildFile());
    const b1 = league.pool.get(303)!;
    const b2 = league.pool.get(304)!;
    expect(seatSourceWords(league, '16R2G1B1M1*W', b1)).toBe('Winner of match 1');
    expect(seatSourceWords(league, '16R2G1B1M1*L', b2)).toBe('Loser of Bracket 1, match 1');
    expect(seatSourceWords(league, '16R1G1P1-2nd', b1)).toBe('2nd in Qualifier Round 1, Seeds 1-6, Pool 1');
    expect(seatSourceWords(league, '16R1G1P2-1st', league.pool.get(301)!)).toBe('1st in Pool 2');
    // A one-match bracket's winner, and a bracket with no match posted (7th vs 8th): its name, no number.
    expect(seatSourceWords(league, '16R2G1B2*W', b1)).toBe('Winner of Bracket 2');
    expect(seatSourceWords(league, '16R2G1B3*L', b1)).toBe('Loser of 7th vs 8th');
    // A label that names nothing prints as given.
    expect(seatSourceWords(league, '16R0-2nd', b1)).toBe('16R0-2nd');
  });

  it('names only the round of a source whose round’s results are hidden: no place, no outcome', () => {
    const league = leagueOf(buildFile({ hideRound1: true }));
    const b1 = league.pool.get(303)!;
    const b2 = league.pool.get(304)!;
    // Places and outcomes of the hidden Qualifier Round 1, from the public League 1.
    expect(seatSourceWords(league, '16R1G1P1-2nd', b1)).toBe('From Qualifier Round 1');
    expect(seatSourceWords(league, '16R1G1P2-1st', b2)).toBe('From Qualifier Round 1');
    expect(seatSourceWords(league, '16R1G1P1M1*W', b1)).toBe('From Qualifier Round 1');
    expect(seatSourceWords(league, '16R1G1P1M1*L', b1)).toBe('From Qualifier Round 1');
    // A label of the hidden round that names nothing in the file: told by its round's prefix, never printed.
    expect(seatSourceWords(league, '16R1G9P9-1st', b1)).toBe('From Qualifier Round 1');
    expect(sourceRound(league, '16R1G9P9M3')?.id).toBe(10);
    // The public round's own sources still read in full.
    expect(seatSourceWords(league, '16R2G1B1M1*W', b1)).toBe('Winner of match 1');
    expect(seatSourceWords(league, '16R2G1B1M1*L', b2)).toBe('Loser of Bracket 1, match 1');
    // Every seat of every public round: no place or outcome of the hidden round.
    for (const m of league.file.matches) {
      const pool = league.pool.get(m.poolId)!;
      if (!resultsShown(league.file, league.round.get(league.group.get(pool.groupId)!.roundId)!)) continue;
      for (const seat of [m.one, m.two]) {
        if (seat.from === null) continue;
        const words = seatSourceWords(league, seat.from, pool);
        expect(words, seat.from).not.toMatch(/\b\d+(st|nd|rd|th) in Qualifier Round 1|(Winner|Loser) of Qualifier Round 1/);
      }
    }
  });

  it('knows every label’s shape', () => {
    const whole = new RegExp(`^${LABEL_SHAPE.source}$`);
    for (const l of ['16R1G1P1M1', '16R2G1B1', '13R1G3X1M1', '1817R4G1BA', '1817R4G1BAM2', '18R2G1F1A', '1817R3G1FIA', '16R1G1C1']) {
      expect(whole.test(l), l).toBe(true);
    }
    // Not from inside a longer number.
    expect([...'a12345R1G1P1M1"'.matchAll(LABEL_SHAPE)].map((m) => m[0])).toEqual([]);
    expect([...'"16R1G1P1M1"'.matchAll(LABEL_SHAPE)].map((m) => m[0])).toEqual(['16R1G1P1M1']);
  });
});

describe('a pool table, counted from the matches', () => {
  it('counts matches and sets won and lost, in pool seed order', () => {
    const file = buildFile();
    const league = leagueOf(file);
    const p1 = file.matches.filter((m) => m.poolId === 301);
    const rows = poolTable(p1, league.places.get(301), true, 3);
    expect(rows.map((r) => [r.row, r.seed, r.won, r.lost, r.setsWon, r.setsLost, r.played])).toEqual([
      [11, 1, 1, 1, 2, 2, 2],
      [12, 2, 1, 1, 2, 3, 2],
      [13, 3, 1, 1, 3, 2, 2],
    ]);
  });

  it('prints a finish only where a later seat states it, and only once the pool is complete', () => {
    const file = buildFile();
    const league = leagueOf(file);
    const p1 = file.matches.filter((m) => m.poolId === 301);
    expect(poolTable(p1, league.places.get(301), true, 3).map((r) => r.finish)).toEqual([1, 2, 3]);
    expect(poolTable(p1, league.places.get(301), false, 3).map((r) => r.finish)).toEqual([null, null, null]);
    // Pool 2: one place stated ('16R1G1P2-1st' seats 14), and the pool is not complete.
    const p2 = file.matches.filter((m) => m.poolId === 302);
    expect(poolTable(p2, league.places.get(302), false, 2).map((r) => [r.row, r.finish, r.played])).toEqual([[14, null, 0]]);
  });

  it('credits each match to its winner: unequal records, seeds from the team’s own seat', () => {
    // A pool of three whose seats do not follow the seeds: seed 3 sits first, seed 1 second.
    // 31 (seed 3) beats 32 (seed 1) 2-1; 31 beats 33 (seed 2) 2-0; 33 beats 32 2-1. Records 2-0, 1-1, 0-2.
    const ms = [
      match(401, 'X1', '2026-03-07T17:00:00Z', seat(31, 3, null, null), seat(32, 1, null, null), [[25, 20], [20, 25], [15, 9]]),
      match(401, 'X2', '2026-03-07T18:00:00Z', seat(33, 2, null, null), seat(31, 3, null, null), [[18, 25], [21, 25]]),
      match(401, 'X3', '2026-03-07T19:00:00Z', seat(32, 1, null, null), seat(33, 2, null, null), [[25, 21], [19, 25], [10, 15]]),
    ];
    expect(poolTable(ms, undefined, true, 3).map((r) => [r.row, r.seed, r.won, r.lost, r.setsWon, r.setsLost, r.played])).toEqual([
      [32, 1, 0, 2, 2, 4, 2],
      [33, 2, 1, 1, 2, 3, 2],
      [31, 3, 2, 0, 4, 1, 2],
    ]);
  });

  it('prints a finish only where the stated places are a whole order of the pool’s teams', () => {
    expect(placesCover(new Map([[1, 11], [2, 12], [3, 13]]), [11, 12, 13])).toBe(true);
    // A place naming a team outside the pool (the source's crossed labels), a place missing, a place out of range.
    expect(placesCover(new Map([[1, 11], [2, 12], [3, 99]]), [11, 12, 13])).toBe(false);
    expect(placesCover(new Map([[1, 11], [2, 12]]), [11, 12, 13])).toBe(false);
    expect(placesCover(new Map([[1, 11], [2, 12], [4, 13]]), [11, 12, 13])).toBe(false);
    expect(placesCover(new Map([[1, 11], [2, 11], [3, 13]]), [11, 12, 13])).toBe(false);
    const file = buildFile();
    const p1 = file.matches.filter((m) => m.poolId === 301);
    const crossed = new Map([[1, 11], [2, 12], [3, 99]]);
    expect(poolTable(p1, crossed, true, 3).map((r) => r.finish)).toEqual([null, null, null]);
    expect(poolTable(p1, new Map([[1, 11], [2, 12]]), true, 3).map((r) => r.finish)).toEqual([null, null, null]);
    // A complete pool that declares more teams than its matches seat: its places cover the seated two, still no finish.
    const two = p1.filter((m) => m.one.team !== 13 && m.two.team !== 13);
    expect(poolTable(two, new Map([[1, 11], [2, 12]]), true, 2).map((r) => r.finish)).toEqual([1, 2]);
    expect(poolTable(two, new Map([[1, 11], [2, 12]]), true, 3).map((r) => r.finish)).toEqual([null, null]);
  });

  it('drops a place two seats give to two different teams', () => {
    const file = buildFile();
    const a = { ...file.matches[4], one: { ...file.matches[4].one, from: '16R1G1P1-2nd', team: 12 } };
    const b = { ...file.matches[5], one: { ...file.matches[5].one, from: '16R1G1P1-2nd', team: 11 } };
    const places = placesStated([a, b], leagueOf(file).poolByLabel);
    expect(places.get(301)?.has(2)).toBe(false);
  });

  it('counts a split match for neither side, its sets for both', () => {
    const m: Pick<NcvaMatch, 'one' | 'two' | 'winner' | 'split'> = { one: seat(1, 1, null, 1), two: seat(2, 2, null, 1), winner: null, split: true };
    expect(poolTable([m], undefined, true, 2).map((r) => [r.won, r.lost, r.setsWon, r.setsLost, r.played])).toEqual([
      [0, 0, 1, 1, 1],
      [0, 0, 1, 1, 1],
    ]);
    expect(setsWords(fromSide({ ...(m as NcvaMatch), points: [[25, 20], [20, 25]] }, 1))).toBe('1-1');
  });
});

describe('a bracket, drawn from the labels', () => {
  it('puts a match fed by another match of the bracket one column right of it (a bye waits a column)', () => {
    const file = buildFile();
    const b1 = file.matches.filter((m) => m.poolId === 303);
    expect(bracketColumns(b1).map((c) => c.map((m) => m.label))).toEqual([['16R2G1B1M1'], ['16R2G1B1M2']]);
  });

  it('takes a seat from another bracket as an entry: the match is first in its own bracket', () => {
    const file = buildFile();
    const b2 = file.matches.filter((m) => m.poolId === 304);
    expect(bracketColumns(b2).map((c) => c.map((m) => m.label))).toEqual([['16R2G1B2']]);
  });

  it('gives an empty bracket no columns, and a cycle in the labels does not loop', () => {
    expect(bracketColumns([])).toEqual([]);
    const file = buildFile();
    const [m1, m2] = file.matches.filter((m) => m.poolId === 303);
    const loop = [
      { ...m1, one: { ...m1.one, from: '16R2G1B1M2*W' } },
      { ...m2 },
    ];
    expect(bracketColumns(loop).flat()).toHaveLength(2);
  });

  it('draws an eight-team bracket with its consolation side in three columns', () => {
    const pool = 1;
    const m = (n: number, one: string | null, two: string | null): NcvaMatch =>
      match(pool, `X${n === 0 ? '' : `M${n}`}`, `2026-03-29T${String(15 + n).padStart(2, '0')}:00:00Z`, seat(n * 2, 1, one, null), seat(n * 2 + 1, 2, two, null), []);
    const ms = [
      m(1, 'A-1st', 'B-2nd'), m(2, 'C-1st', 'D-2nd'), m(3, 'B-1st', 'A-2nd'), m(4, 'D-1st', 'C-2nd'),
      m(5, 'XM1*W', 'XM2*W'), m(6, 'XM3*W', 'XM4*W'), m(7, 'XM5*W', 'XM6*W'),
      m(8, 'XM1*L', 'XM2*L'), m(9, 'XM3*L', 'XM4*L'), m(10, 'XM8*W', 'XM9*W'),
    ];
    expect(bracketColumns(ms).map((c) => c.map((x) => x.label))).toEqual([
      ['XM1', 'XM2', 'XM3', 'XM4'],
      ['XM5', 'XM6', 'XM8', 'XM9'],
      ['XM7', 'XM10'],
    ]);
  });

  it('shows a forfeit as the source records it: 25-0 sets, the winner the side that won them', () => {
    const file = buildFile();
    const forfeit = file.matches.find((m) => m.label === '16R2G1B2')!;
    expect(forfeit.winner).toBe(13);
    const side = fromSide(forfeit, 14);
    expect(side.result).toBe('lost');
    expect(setsWords(side)).toBe('0-2');
    expect(pointsWords(side.points)).toBe('0-25, 0-25');
  });

  it('prints a mistyped set as words in its place, its result, sets and other sets as stated', () => {
    const file = buildFile();
    const match = file.matches.find((m) => m.label === '16R2G1B2')!;
    match.points = [[26, 24], [23, 252], [15, 13]];
    const side = fromSide(match, 14);
    expect(setPointsLegible([99, 97])).toBe(true);
    expect(setPointsLegible([23, 252])).toBe(false);
    expect(setPointsLegible([151, 2])).toBe(false);
    expect(side.points).toEqual([[24, 26], [252, 23], [13, 15]]);
    expect(pointsWords(side.points)).toBe('24-26, score mistyped at the source, 13-15');
    expect(pointsWords(fromSide(match, 13).points)).toBe('26-24, score mistyped at the source, 15-13');
    expect(side.result).toBe('lost');
    expect(pointsWords([[25, 22], [21, 25]])).toBe('25-22, 21-25');
  });

  it('leaves a match not played without a result or sets', () => {
    const file = buildFile();
    const final = file.matches.find((m) => m.label === '16R2G1B1M2')!;
    const side = fromSide(final, 11);
    expect(side.result).toBeNull();
    expect(setsWords(side)).toBeNull();
    expect(side.points).toEqual([]);
  });
});

describe('a team’s season', () => {
  it('gathers every row’s matches, ordered by the instant, dayed in Pacific time across a DST change', () => {
    const file = buildFile();
    const league = leagueOf(file);
    const gamma = file.teams.find((t) => t.slug === 'g16ccc1nc')!;
    const s = teamSeason(league, gamma);
    expect(s.days.map((d) => [d.day, d.matches.map((m) => m.match.label)])).toEqual([
      // 06:30Z on March 8 is 10:30 PM on Saturday March 7, PST.
      ['2026-03-07', ['16R1G1P1M2', '16R1G1P1M3', '1817R1G1P1M1']],
      ['2026-03-08', ['16R2G1B1M1', '16R2G1B2']],
    ]);
    expect(s.days[0].matches.map((m) => m.row)).toEqual([13, 13, 15]);
    expect(s.days[0].matches.map((m) => startTime(m.match.start))).toEqual(['10:00 AM PT', '11:00 AM PT', '10:30 PM PT']);
    // Sunday, after the change to PDT: 17:00Z is 10:00 AM.
    expect(startTime(s.days[1].matches[0].match.start)).toBe('10:00 AM PT');
    expect(s.rows.map((r) => [r.row.id, r.ageGroup.name, r.standing?.place ?? null])).toEqual([
      [13, '16', 3],
      [15, '18/17 League', null],
    ]);
    expect(s.hiddenRounds).toEqual([]);
  });

  it('reads each match from the team’s side', () => {
    const file = buildFile();
    const gamma = file.teams.find((t) => t.slug === 'g16ccc1nc')!;
    const s = teamSeason(leagueOf(file), gamma);
    const m2 = s.days[0].matches[0];
    expect([m2.side.result, setsWords(m2.side), pointsWords(m2.side.points), m2.opponent]).toEqual(['lost', '1-2', '23-25, 25-20, 10-15', 12]);
  });

  it('leaves out a hidden round’s matches and names the round', () => {
    const file = buildFile({ hideRound3: true });
    const alpha = file.teams.find((t) => t.slug === 'g16aaa1nc')!;
    const s = teamSeason(leagueOf(file), alpha);
    expect(s.days.flatMap((d) => d.matches.map((m) => m.match.label))).not.toContain('16R3G1P1M1');
    expect(s.hiddenRounds.map((r) => r.name)).toEqual(['League 2']);
  });
});

describe('scores and points as given', () => {
  it('prints a league score as given, fractions too', () => {
    expect(scoreWords(441.75)).toBe('441.75');
    expect(scoreWords(300)).toBe('300');
  });
});

describe('the order of an age group’s standings', () => {
  const round = (id: number, order: number) => ({ id, ageGroupId: 1, name: `Round ${order}`, abbreviation: `R${order}`, order, resultsPublic: true, standingsRound: false });
  const rounds = [round(10, 1), round(11, 2), round(12, 3)];
  const line = (team: number, place: number | null, finishes: (number | null)[], score: number | null = 0) => ({
    ageGroupId: 1,
    team,
    place,
    score,
    rounds: finishes.flatMap((finish, i) => (finish === undefined ? [] : [{ roundId: 10 + i, groupId: 20 + i, finish, score: null }])),
  });

  it('keeps the NCVA’s order and places where any line carries a league point', () => {
    const lines = [line(1, 1, [3, 2], 600), line(2, 2, [1, 1], 300)];
    expect(orderStandings(lines, rounds)).toEqual({ standings: lines, order: { kind: 'points' } });
  });

  it('orders by the last finish where no line has a point, the later round first on a tie, a line with no finish last', () => {
    const lines = [
      // The NCVA's pool order: places that rank no one.
      line(1, 1, [1, 1, 4]),
      line(2, 2, [24, 24, 24]),
      line(3, 3, [2, 7, 1]),
      line(4, 4, [5]), // Round 1 only: its 5th there
      line(5, 5, [6, 9, 5]), // 5th in Round 3: ahead of the team whose 5th is in Round 1
      line(6, 6, []),
      line(7, 7, [9, 8, 2]),
    ];
    const { standings, order } = orderStandings(lines, rounds);
    expect(standings.map((s) => [s.team, s.place])).toEqual([[3, 1], [7, 2], [1, 3], [5, 4], [4, 5], [2, 6], [6, null]]);
    expect(order).toEqual({ kind: 'last-finish', round: rounds[2], pointsFrom: null });
    // The lines are kept, each but its place as given.
    expect(standings.find((s) => s.team === 2)).toEqual({ ...lines[1], place: 6 });
  });

  it('gives a tie, to the last of its finishes, one place, in the file’s order', () => {
    const lines = [line(1, 1, [3, 2]), line(2, 2, [1, 2]), line(3, 3, [1, 1]), line(4, 4, [1, 2])];
    expect(orderStandings(lines, rounds).standings.map((s) => [s.team, s.place])).toEqual([[3, 1], [2, 2], [4, 2], [1, 4]]);
  });

  it('names no round when no line has a finish', () => {
    expect(orderStandings([line(1, 1, [null])], rounds)).toEqual({ standings: [line(1, null, [null])], order: { kind: 'last-finish', round: null, pointsFrom: null } });
    expect(orderStandings([], rounds)).toEqual({ standings: [], order: { kind: 'last-finish', round: null, pointsFrom: null } });
  });

  it('says the points are still to start, and with which round, while an age group with league rounds has none', () => {
    const league = [round(10, 1), { ...round(11, 2), name: 'League 1', standingsRound: true }, { ...round(12, 3), standingsRound: true }];
    const lines = [line(1, 1, [2]), line(2, 2, [1])];
    const { standings, order } = orderStandings(lines, league);
    expect(order).toMatchObject({ kind: 'last-finish', pointsFrom: { name: 'League 1' } });
    const words = orderWords({ order, standings }, '16s', false).orderNote;
    expect(words).toContain('The NCVA has given no league points yet (they start with League 1), so until then this order is the site’s');
    expect(words).not.toContain('gives no league points in this age group');
  });
});
