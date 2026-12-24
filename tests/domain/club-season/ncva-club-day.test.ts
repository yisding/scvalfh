/**
 * A day of play as data (src/domain/club-season/club-day.ts; DESIGN §41.7), on files built in memory and validated
 * against the event file contract: the Pacific day of a match across a daylight-saving change, the order within a day
 * by the instant, the local teams' matches and the count of the others, a hidden round leaving a day with no page, the
 * grouping by age group, site and time, the teams of a day, and where a league stands against the day its file was
 * read.
 */
import { describe, expect, it } from 'vitest';

import { byInstant, dayIndex, dayTeams, groupDay, leagueState, standingsTop } from '../../../src/domain/club-season/club-day';
import { leagueOf } from '../../../src/domain/club-season/league-index';
import { buildDayFile } from '../../support/ncva-day-file';

/** The club check of the pages (`clubHasRecord`), for the two clubs the built file's local teams are in. */
const RECORDS = new Set(['mountain-view-volleyball-club', 'vision-volleyball-club']);
const withRecord = (clubSlug: string) => RECORDS.has(clubSlug);

describe('the days of a file', () => {
  it('days a match by its Pacific start, not UTC, and orders a day by the instant across the change to daylight time', () => {
    // Mar 14, 2027 is 23 hours long in Pacific time: it begins at 08:00Z (midnight PST) and ends at 07:00Z (midnight
    // PDT).
    const file = buildDayFile({
      matches: [
        { start: '2027-03-14T07:59:00Z', one: 11, two: 12 }, // Mar 13, 11:59 PM PST
        { start: '2027-03-14T08:00:00Z', one: 11, two: 13 }, // Mar 14, 12:00 AM PST
        { start: '2027-03-14T10:30:00Z', one: 12, two: 13 }, // Mar 14, 3:30 AM PDT: 90 minutes after the match below, 2 hours by the clock
        { start: '2027-03-14T09:30:00Z', one: 12, two: 14 }, // Mar 14, 1:30 AM PST
        { start: '2027-03-15T06:59:00Z', one: 11, two: 14 }, // Mar 14, 11:59 PM PDT
        { start: '2027-03-15T07:00:00Z', one: 13, two: 14 }, // Mar 15, 12:00 AM PDT
      ],
    });
    const days = dayIndex(leagueOf(file), withRecord);
    expect([...days.days.keys()]).toEqual(['2027-03-13', '2027-03-14', '2027-03-15']);
    expect(days.playDays).toEqual(['2027-03-13', '2027-03-14', '2027-03-15']);
    const mar14 = days.days.get('2027-03-14')!;
    expect(mar14.shown.map((m) => m.match.start)).toEqual(['2027-03-14T08:00:00Z', '2027-03-14T09:30:00Z', '2027-03-14T10:30:00Z', '2027-03-15T06:59:00Z']);
  });

  it('orders the fall-back hour as played: 1:30 AM twice, the PDT one first', () => {
    // Nov 7, 2027: 1:30 AM PDT is 08:30Z and 1:30 AM PST is 09:30Z; by the clock they tie, by the instant they are in
    // order.
    const file = buildDayFile({
      matches: [
        { start: '2027-11-07T09:30:00Z', one: 11, two: 12, court: 70 },
        { start: '2027-11-07T08:30:00Z', one: 12, two: 11, court: 71 },
      ],
    });
    const day = dayIndex(leagueOf(file), withRecord).days.get('2027-11-07')!;
    expect(day.shown.map((m) => m.match.start)).toEqual(['2027-11-07T08:30:00Z', '2027-11-07T09:30:00Z']);
  });

  it('breaks a tie of start by court, then by label in reading order (M2 before M10)', () => {
    const file = buildDayFile({
      matches: Array.from({ length: 11 }, (_, i) => ({ start: '2027-03-20T17:00:00Z', one: 11, two: 12, court: (i % 2 === 0 ? 70 : 71) as 70 | 71 })),
    });
    const sorted = [...file.matches].sort(byInstant);
    expect(sorted.map((m) => m.courtId)).toEqual([70, 70, 70, 70, 70, 70, 71, 71, 71, 71, 71]);
    const labels70 = sorted.filter((m) => m.courtId === 70).map((m) => m.label);
    expect(labels70).toEqual(['16R1G1P1M1', '16R1G1P1M3', '16R1G1P1M5', '16R1G1P1M7', '16R1G1P1M9', '16R1G1P1M11']);
  });

  it('lists a day’s local matches (a team with a club record in either seat) and counts the rest', () => {
    const file = buildDayFile({
      matches: [
        { start: '2027-03-20T17:00:00Z', one: 11, two: 13 }, // local v not
        { start: '2027-03-20T18:00:00Z', one: 13, two: 14 }, // neither
        { start: '2027-03-20T19:00:00Z', one: 14, two: 12 }, // not v local
        { start: '2027-03-20T20:00:00Z', one: 11, two: 12 }, // both
      ],
    });
    const day = dayIndex(leagueOf(file), withRecord).days.get('2027-03-20')!;
    expect(day.shown).toHaveLength(4);
    expect(day.local.map((m) => m.match.start)).toEqual(['2027-03-20T17:00:00Z', '2027-03-20T19:00:00Z', '2027-03-20T20:00:00Z']);
    expect(day.local.map((m) => m.locals.map((t) => t.slug))).toEqual([['g16aaa1nc'], ['g16bbb1nc'], ['g16aaa1nc', 'g16bbb1nc']]);
  });

  it('counts as local only a team that has a page: a club slug with no record in the clubs file is not one', () => {
    // The event file and the clubs file can drift: Gamma 16 names a club the clubs file has no record of, so it has no
    // team page and is not local (the first version counted any club slug, so this match was on the day page).
    const file = buildDayFile({ matches: [{ start: '2027-03-20T17:00:00Z', one: 13, two: 14 }, { start: '2027-03-20T18:00:00Z', one: 11, two: 13 }] });
    (file.teams.find((t) => t.slug === 'g16ccc1nc') as { clubSlug: string | null }).clubSlug = 'no-such-club';
    const day = dayIndex(leagueOf(file), withRecord).days.get('2027-03-20')!;
    expect(day.shown).toHaveLength(2);
    expect(day.local.map((m) => m.locals.map((t) => t.slug))).toEqual([['g16aaa1nc']]);
    // The same file under a check that has the club: the index is kept per check, so neither answer leaks into the
    // other.
    expect(dayIndex(leagueOf(file), () => true).days.get('2027-03-20')!.local).toHaveLength(2);
  });

  it('leaves a hidden round’s matches off the day, and a day with only hidden matches has no page', () => {
    const file = buildDayFile({
      hideRound2: true,
      matches: [
        { start: '2027-03-20T17:00:00Z', one: 11, two: 12, pool: 301, scored: true },
        { start: '2027-03-20T18:00:00Z', one: 11, two: 12, pool: 302 },
        { start: '2027-03-21T18:00:00Z', one: 11, two: 12, pool: 302 },
      ],
    });
    const index = dayIndex(leagueOf(file), withRecord);
    expect(index.days.get('2027-03-20')).toMatchObject({ hidden: 1 });
    expect(index.days.get('2027-03-20')!.shown).toHaveLength(1);
    expect(index.days.get('2027-03-21')).toMatchObject({ hidden: 1, shown: [], local: [] });
    expect(index.playDays).toEqual(['2027-03-20']);
  });

  it('gives no day a page while no result is public', () => {
    const file = buildDayFile({ resultsPublic: false, matches: [{ start: '2027-03-20T17:00:00Z', one: 11, two: 12 }] });
    expect(dayIndex(leagueOf(file), withRecord).playDays).toEqual([]);
  });
});

describe('a day grouped for its page', () => {
  const file = buildDayFile({
    matches: [
      { start: '2027-03-20T19:00:00Z', one: 11, two: 13, court: 71 },
      { start: '2027-03-20T17:00:00Z', one: 12, two: 14, court: 71 },
      { start: '2027-03-20T18:00:00Z', one: 11, two: 12, court: 70 },
      { start: '2027-03-20T16:00:00Z', one: 13, two: 14, court: 70 }, // no local team
    ],
  });
  const league = leagueOf(file);
  const day = dayIndex(league, withRecord).days.get('2027-03-20')!;

  it('groups by age group, then site by name, then by the order played, and leaves out no local match', () => {
    const groups = groupDay(league, day.local);
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(3);
    expect(groups[0].sites.map((s) => s.siteId)).toEqual([60, 61]); // Alpha Gym, Beta Hall
    expect(groups[0].sites[1].matches.map((m) => m.match.start)).toEqual(['2027-03-20T17:00:00Z', '2027-03-20T19:00:00Z']);
    expect(groups.flatMap((g) => g.sites.flatMap((s) => s.matches))).toHaveLength(day.local.length);
  });

  it('gives each local team once, with its matches in the order played', () => {
    const teams = dayTeams(league, day.local);
    expect(teams.map((t) => t.team.slug)).toEqual(['g16aaa1nc', 'g16bbb1nc']);
    expect(teams[0].matches.map((m) => m.match.start)).toEqual(['2027-03-20T18:00:00Z', '2027-03-20T19:00:00Z']);
    expect(teams[0].ageGroups.map((a) => a.name)).toEqual(['16']);
  });
});

describe('where a league stands', () => {
  const listed = ['2027-01-09', '2027-01-10', '2027-01-23', '2027-02-20'];
  const pages = ['2027-01-09', '2027-01-10', '2027-01-23'];
  const state = (readAt: string, over: Partial<Parameters<typeof leagueState>[0]> = {}) =>
    leagueState({ listed, pages, resultsPublic: true, fetchedAt: readAt, ...over });

  it('is "no results" while the NCVA has made none public, with the first listed day from the read on as the next', () => {
    const s = state('2027-01-05T10:00:00Z', { resultsPublic: false, pages: [] });
    expect(s).toMatchObject({ kind: 'no-results', next: { day: '2027-01-09', page: false }, latest: null });
    expect(s.upcoming).toEqual(listed);
    // With the flag on and no match posted it is the same state.
    expect(state('2027-01-05T10:00:00Z', { pages: [] }).kind).toBe('no-results');
    // Past the first days, the next is the first listed day not yet over and the earlier ones are "empty".
    const later = state('2027-01-12T10:00:00Z', { resultsPublic: false, pages: [] });
    expect(later.next).toEqual({ day: '2027-01-23', page: false });
    expect(later.empty).toEqual(['2027-01-09', '2027-01-10']);
  });

  it('is "before" when results are public and no day has been read, "day of play" on a day with a page', () => {
    expect(state('2027-01-04T10:00:00Z', { pages: ['2027-01-09'] })).toMatchObject({ kind: 'before', next: { day: '2027-01-09', page: true }, latest: null });
    expect(state('2027-01-09T14:00:00Z')).toMatchObject({ kind: 'day-of-play', latest: { day: '2027-01-09', page: true }, next: { day: '2027-01-10', page: true } });
  });

  it('is "between" days, with the day just past and the next listed day, whether or not it has a page', () => {
    expect(state('2027-01-15T10:00:00Z')).toMatchObject({ kind: 'between', latest: { day: '2027-01-10', page: true }, next: { day: '2027-01-23', page: true } });
    // The 20th is listed with no match posted yet: the next day exists, with no page.
    expect(state('2027-01-25T10:00:00Z')).toMatchObject({ kind: 'between', latest: { day: '2027-01-23', page: true }, next: { day: '2027-02-20', page: false } });
  });

  it('is "finished" once every day is past, whatever the build’s clock says', () => {
    const s = state('2027-02-21T10:00:00Z');
    expect(s).toMatchObject({ kind: 'finished', next: null, latest: { day: '2027-01-23', page: true } });
    expect(s.empty).toEqual(['2027-02-20']);
  });

  it('is "partial", never "finished", past its last shown day when a round is withheld', () => {
    const s = state('2027-02-21T10:00:00Z', { withheld: true });
    expect(s).toMatchObject({ kind: 'partial', next: null, latest: { day: '2027-01-23', page: true }, withheld: true });
    // A withheld round changes nothing before the last shown day, and says why there is no result only when there is
    // none.
    expect(state('2027-01-15T10:00:00Z', { withheld: true }).kind).toBe('between');
    expect(state('2027-01-05T10:00:00Z', { resultsPublic: false, pages: [] }).why).toBe('flag');
    expect(state('2027-01-05T10:00:00Z', { pages: [], withheld: true, allWithheld: true }).why).toBe('rounds');
    // Some rounds withheld, the public ones with nothing posted: not "no round's results were public", which is untrue.
    expect(state('2027-01-05T10:00:00Z', { pages: [], withheld: true }).why).toBe('some-rounds');
    expect(state('2027-01-05T10:00:00Z', { pages: [] }).why).toBe('no-match');
    expect(state('2027-02-21T10:00:00Z').why).toBeNull();
    // With the event's flag off the rounds' flags say nothing.
    expect(state('2027-01-05T10:00:00Z', { resultsPublic: false, pages: [], withheld: true }).withheld).toBe(false);
  });

  it('reads the Pacific day of the file’s read: 11:30 PM Pacific on a day is that day, though it is already the next in UTC', () => {
    expect(state('2027-01-10T07:30:00Z').readDay).toBe('2027-01-09');
    expect(state('2027-01-10T07:30:00Z').kind).toBe('day-of-play');
  });
});

describe('the top of the standings', () => {
  it('keeps the lines at or under the place, in the file’s order, ties included', () => {
    const lines = [{ place: 1 }, { place: 2 }, { place: 2 }, { place: 4 }, { place: null }];
    expect(standingsTop(lines, 3)).toEqual([{ place: 1 }, { place: 2 }, { place: 2 }]);
    expect(standingsTop([{ place: null }], 3)).toEqual([]);
  });
});
