/** Which rows of the captured events are one team (src/ingest/volleyball-rating/same-team.ts), on the kinds of row the events print. */

import { describe, expect, it } from 'vitest';

import { sameTeams, wordsOf, type TeamRow } from '../../../src/ingest/volleyball-rating/same-team';

/** A row of its own event and its own day, unless told otherwise. */
let next = 0;
const row = (
  code: string | null,
  name: string | null,
  { event = `event ${++next}`, days = [`day of ${event}`], place = event, club = null }: { event?: string; days?: string[]; place?: string; club?: string | null } = {},
): TeamRow => ({ code, name, club, event, days: new Set(days), place });
/** The rows' teams as letters: `AAB` for two rows of one team and one of another. */
const teams = (...rows: TeamRow[]) => sameTeams(rows).map((t) => String.fromCharCode(65 + t)).join('');

describe('a name', () => {
  it('is its words, however it is spaced, ordered or cased, without those that say nothing', () => {
    for (const name of ['Pulse 17 Black', 'PULSE 17Black', 'Pulse VBC 17-Black', 'Black Pulse 17s', 'Pulse Volleyball Club U17 Black']) expect(wordsOf(name), name).toEqual(['17', 'black', 'pulse']);
    expect(wordsOf(null)).toEqual([]);
  });
});

describe('two rows are one team', () => {
  it('with one name and an age in it, whatever their codes: Academy’s first 13s have each other’s at half their events', () => {
    const [west, north] = ['Academy West 13 National', 'Academy North 13 National'];
    expect(teams(row('G13ACDVP1NC', west), row('G13ACDVP2NC', north), row('G13ACDVP2NC', west), row('G13ACDVP1NC', north))).toBe('ABAB');
  });

  it('with one name, an age in it and no code', () => {
    expect(teams(row('G15ALPHA1NC', 'Alpha 15-1'), row(null, 'ALPHA 15 1'), row(null, 'Tahoe 14'), row(null, 'Tahoe 14'))).toBe('AABB');
  });

  it('of one code whose names differ by words one of them lacks', () => {
    expect(teams(row('G17ENCOE1NC', 'Encore 17 Navy'), row('G17ENCOE1NC', 'Encore 17 Navy Wolfpack'), row('G17ENCOE1NC', null))).toBe('AAA');
  });

  it('of one code renamed, when nothing shows them to be two', () => {
    expect(teams(row('G14ALPHA1NC', 'Alpha 14 Jo'), row('G14ALPHA1NC', 'Alpha 14 Sam'))).toBe('AA');
    // An event that prints no code says nothing against it: no code is not another code.
    expect(teams(row('G18SPARK1NC', 'Spark 18-1 Jo'), row(null, 'Spark 18-1 Jo'), row('G18SPARK1NC', 'SVC 18 1'))).toBe('AAA');
    // Nor do an age two names share and one they do not.
    expect(teams(row('G14ALPHA1NC', 'Alpha 13/14 Jo'), row('G14ALPHA1NC', 'Alpha 14 Sam'))).toBe('AA');
  });

  it('though its name has no code at an event where another row of the name is a second team', () => {
    const there = { event: 'league', days: ['2026-05-16'] };
    expect(teams(row('G17ALPHA1NC', 'Alpha 17', there), row(null, 'Alpha 17', there), row(null, 'Alpha 17'))).toBe('ABA');
  });
});

describe('two rows are two teams', () => {
  it('of one code, renamed, that played on one day', () => {
    const [black, white] = ['Bravo 15 Local Black', 'Bravo 15 National White'];
    expect(teams(row('G15BRAVO3NC', black, { days: ['2024-01-14'] }), row('G15BRAVO3NC', white, { days: ['2024-01-14'] }))).toBe('AB');
  });

  it('of one code whose names are alike, that played at one event on one day', () => {
    const there = { event: 'cup', days: ['2026-04-24'] };
    expect(teams(row('G14ALPHA1NC', 'Alpha Elite 13/14', there), row('G14ALPHA1NC', 'Alpha Elite 14s', there))).toBe('AB');
  });

  it('of one code whose names have no age in common: an event gave one the other’s code', () => {
    expect(teams(row('G18ALPHA1NC', 'Alpha 18 Jo'), row('G18ALPHA1NC', 'Alpha 15 Sam'))).toBe('AB');
  });

  it('with one name that two clubs print', () => {
    expect(teams(row('G16ALPHA2NC', 'SVC 16-1', { club: 'ALPHA-NC' }), row('G16SPARK1NC', 'SVC 16 1', { club: 'SPARK-NC' }))).toBe('AB');
    expect(teams(row('G16ALPHA2NC', 'SVC 16-1', { club: 'ALPHA-NC' }), row('G16SPARK1NC', 'SVC 16 1'))).toBe('AA');
  });

  it('with one name that has no age: a whole club’s, not a team’s', () => {
    expect(teams(row('G16COAST10NC', 'West Coast Volleyball Club'), row('G18COAST10NC', 'West Coast Volleyball Club'))).toBe('AB');
  });

  it('with no code and one name with no age, unless they are of one club’s one age group', () => {
    expect(teams(row(null, 'Coast'), row(null, 'Coast'))).toBe('AB');
    expect(teams(row(null, 'Coast', { place: 'coast 14' }), row(null, 'Coast', { place: 'coast 15' }), row(null, 'Coast', { place: 'coast 14' }))).toBe('ABA');
  });

  it('with one name and two codes at one event on one day', () => {
    const there = { event: 'cup', days: ['2026-01-10'] };
    expect(teams(row('G15ALPHA1NC', 'Alpha 15', there), row('G15ALPHA2NC', 'Alpha 15', there))).toBe('AB');
  });

  it('of other regions with two codes, whose names are not kept', () => {
    expect(teams(row('G15OTHER1SC', null), row('G15OTHER2SC', null), row('G15OTHER1SC', null))).toBe('ABA');
  });
});

it('a row with no code and no age in its name is the one coded team of that name, where there is one', () => {
  expect(teams(row('G16POWER2NC', 'Power Freedom'), row(null, 'Power Freedom'))).toBe('AA');
  expect(teams(row('G16POWER2NC', 'Power Freedom'), row('G18POWER1NC', 'Power Freedom'), row(null, 'Power Freedom'))).toBe('ABC');
});

it('does not turn on the order of the rows', () => {
  const rows = [row('G14ALPHA1NC', 'Alpha 14 Jo'), row('G14ALPHA1NC', 'Alpha 14 Sam'), row('G14ALPHA2NC', 'Alpha 14 Sam'), row('G14ALPHA2NC', 'Alpha 14 Kit')];
  // Sam's plays under both codes, so neither code's other name is Sam's.
  expect(teams(...rows)).toBe('ABBC');
  expect(teams(...rows.toReversed())).toBe('ABBC');
});
