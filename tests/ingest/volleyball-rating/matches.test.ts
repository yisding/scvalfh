/** The volleyball rating's match list (src/ingest/volleyball-rating/matches.ts): what counts as a match, and which printed teams are one. */

import { describe, expect, it } from 'vitest';

import { clubSeasonOf, seasonBefore } from '../../../src/ingest/volleyball-rating/club-season';
import { rateableMatches, readSet } from '../../../src/ingest/volleyball-rating/matches';
import { VolleyballResultsSchema, type VolleyballResults } from '../../../src/ingest/volleyball-rating/results-schema';
import { readCode, tidyCode } from '../../../src/ingest/volleyball-rating/team-code';

type Team = VolleyballResults['teams'][number];
type Match = VolleyballResults['matches'][number];

const event = (id: string, teams: Team[], matches: Match[], divisions = ['15 Open']): VolleyballResults =>
  VolleyballResultsSchema.parse({
    id, name: id, source: 'aes', url: 'https://example.org/', season: clubSeasonOf(matches[0]![0]), capturedOn: '2026-12-24', partial: false, divisions, teams, matches,
  });

const ONE: Team = ['G15ALPHA1NC', 'Alpha 15-1', 'Alpha Volleyball Club'];
const TWO: Team = ['G15BRAVO1NC', 'Bravo 15 Red', 'Bravo VBC'];

describe('a team code', () => {
  it('gives the age, the club with its region, and the number', () => {
    expect(readCode('G16RROCK2NC')).toEqual({ age: 16, club: 'RROCK-NC', number: 2, region: 'NC' });
    expect(readCode('G16RROCKNC').number).toBeNull();
    expect(readCode('G174150012SC')).toEqual({ age: 17, club: '41500-SC', number: 12, region: 'SC' });
  });

  it('is read past its case and spaces, and is none when it is a boys’ or no code at all', () => {
    expect(tidyCode(' g16rrock2nc ')).toBe('G16RROCK2NC');
    for (const text of ['B16RROCK2NC', 'TBD', '', null, undefined]) expect(tidyCode(text)).toBeNull();
  });
});

describe('a club season', () => {
  it('runs from August to July', () => {
    expect([clubSeasonOf('2025-08-01'), clubSeasonOf('2026-07-31'), clubSeasonOf('2099-12-01')]).toEqual(['2025-26', '2025-26', '2099-00']);
    expect(seasonBefore('2025-26')).toBe('2024-25');
  });
});

describe('a set', () => {
  it('is as printed when it can have ended so', () => {
    for (const set of [[25, 20], [15, 25], [27, 25], [30, 28], [15, 13]] as [number, number][]) expect(readSet(set, false)).toEqual(set);
  });

  it('mistyped, stops where a set ends: at 25, at 15 in a deciding set, or two points clear', () => {
    expect(readSet([19, 252], false)).toEqual([19, 25]);
    expect(readSet([24, 262], false)).toEqual([24, 26]);
    expect(readSet([155, 12], true)).toEqual([15, 12]);
  });
});

describe('the rated matches', () => {
  it('leave out a forfeit, in which one side never scored', () => {
    const { matches } = rateableMatches([event('a', [ONE, TWO], [['2026-01-10', 0, 0, 1, '25-0 25-0'], ['2026-01-10', 0, 0, 1, '25-3 25-0']])]);
    expect(matches.map((m) => m.sets)).toEqual([[[25, 3], [25, 0]]]);
  });

  it('count a match two events both hold once, and one an event holds twice twice', () => {
    const played: Match = ['2026-01-10', 0, 0, 1, '25-20 25-21'];
    const turned: Match = ['2026-01-10', 0, 0, 1, '20-25 21-25'];
    const { matches } = rateableMatches([event('a', [ONE, TWO], [played, played]), event('b', [TWO, ONE], [turned])]);
    expect(matches.map((m) => m.event)).toEqual(['a', 'a']);
  });

  it('give a team with no code the code its name has elsewhere that season', () => {
    const { teams } = rateableMatches([
      event('a', [ONE, TWO], [['2026-01-10', 0, 0, 1, '25-20']]),
      event('b', [[null, 'ALPHA 15 1', null], TWO], [['2026-02-10', 0, 0, 1, '25-20']]),
    ]);
    expect([...teams.keys()].sort()).toEqual(['2025-26|G15ALPHA1NC', '2025-26|G15BRAVO1NC']);
  });

  it('but not when two teams share the name, nor from another season', () => {
    const second: Team = ['G15ALPHA2NC', 'Alpha 15-1', 'Alpha Volleyball Club'];
    const none: Team = [null, 'Alpha 15-1', 'Alpha Volleyball Club'];
    const { teams } = rateableMatches([
      event('a', [ONE, second], [['2026-01-10', 0, 0, 1, '25-20']]),
      event('b', [none, TWO], [['2026-02-10', 0, 0, 1, '25-20']]),
      event('c', [none, TWO], [['2026-03-10', 0, 0, 1, '25-20']]),
      event('d', [none, ['G15BRAVO1NC', 'Bravo', null]], [['2027-01-10', 0, 0, 1, '25-20']]),
    ]);
    // Its club, age and name make it one team over the season's events, and another the next season.
    expect([...teams.values()].filter((t) => t.code === null).map((t) => [t.key, t.club, t.age, t.home])).toEqual([
      ['2025-26|ALPHA-NC|15|alpha 15 1', 'ALPHA-NC', 15, true],
      ['2026-27|ALPHA-NC|15|alpha 15 1', 'ALPHA-NC', 15, true],
    ]);
  });

  it('keep a team of no known club to its event, its age its name’s or its division’s', () => {
    const unknown: Team = [null, 'Zephyr', null];
    const { teams } = rateableMatches([event('a', [ONE, unknown], [['2026-01-10', 0, 0, 1, '25-20']]), event('b', [ONE, unknown], [['2026-02-10', 0, 0, 1, '25-20']], ['U14'])]);
    expect([...teams.values()].filter((t) => t.club === null).map((t) => [t.key, t.age])).toEqual([['2025-26|a#1', 15], ['2025-26|b#1', 14]]);
  });

  it('are in order of day, whatever the events’ order', () => {
    const later = event('a', [ONE, TWO], [['2026-03-10', 0, 0, 1, '25-20']]);
    const earlier = event('b', [ONE, TWO], [['2026-01-10', 0, 1, 0, '25-20']]);
    expect(rateableMatches([later, earlier]).matches.map((m) => m.date)).toEqual(['2026-01-10', '2026-03-10']);
  });

  it('name a club as its latest season prints it most', () => {
    const named = (id: string, day: string, club: string) => event(id, [['G15ALPHA1NC', 'Alpha', club], TWO], [[day, 0, 0, 1, '25-20']]);
    const { clubNames } = rateableMatches([named('a', '2025-01-10', 'Old Alpha'), named('b', '2025-02-10', 'Old Alpha'), named('c', '2026-01-10', 'Alpha VBC')]);
    expect(clubNames.get('ALPHA-NC')).toBe('Alpha VBC');
  });
});

describe('the contract', () => {
  it('refuses a match outside its season, a team against itself, a team never listed and a team with neither code nor name', () => {
    const file = event('a', [ONE, TWO], [['2026-01-10', 0, 0, 1, '25-20']]);
    const problems = (change: Partial<VolleyballResults>) => VolleyballResultsSchema.safeParse({ ...file, ...change }).error?.issues.map((i) => i.message);
    expect(problems({ season: '2024-25' })).toEqual(['2026-01-10 is not in 2024-25']);
    expect(problems({ matches: [['2026-01-10', 0, 1, 1, '25-20']] })).toEqual(['a team against itself']);
    expect(problems({ matches: [['2026-01-10', 1, 0, 2, '25-20']] })).toEqual(['no division 1', 'no such team']);
    expect(problems({ teams: [ONE, [null, null, 'Bravo VBC']] })).toEqual(['a team needs a code or a name']);
  });
});
