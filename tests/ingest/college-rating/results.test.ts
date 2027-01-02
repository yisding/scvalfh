/** A season's file made of the NCAA's boards (src/ingest/college-rating/results.ts), on made-up schools. */
import { describe, expect, it } from 'vitest';

import type { Division } from '../../../src/domain/college-rating/divisions';
import type { CollegeCorrection } from '../../../src/ingest/college-rating/corrections-schema';
import { crossovers, hasHost, isComplete, marginOf, seasonDays, seasonResults } from '../../../src/ingest/college-rating/results';
import { CollegeResultsSchema, resultsText } from '../../../src/ingest/college-rating/results-schema';
import { SHOOTOUT, type NcaaContest } from '../../../src/ingest/sources/ncaa';

let id = 0;
function contest(home: string, away: string, score: [number | null, number | null], over: Partial<NcaaContest> & { conferences?: [string | null, string | null] } = {}): NcaaContest {
  const { conferences = [null, null], ...rest } = over;
  const side = (slug: string, i: 0 | 1) => ({ isHome: i === 0, seoname: slug, nameShort: slug.toUpperCase(), score: score[i], conferenceSeo: conferences[i] });
  return { contestId: ++id, gameState: 'F', currentPeriod: 'FINAL', startDate: '09/05/2026', isChampionship: false, roundDescription: null, teams: [side(home, 0), side(away, 1)], ...rest };
}
const season = (...boards: Array<readonly [Division, NcaaContest[]]>) => seasonResults(2026, boards, '2027-01-02');

describe('a season of college results', () => {
  it('has each finished game once, home side first, and keeps to its schema', () => {
    const { results, skipped } = season(['d1', [contest('ash', 'birch', [3, 1]), contest('birch', 'cedar', [0, 0], { startDate: '09/01/2026' })]]);
    expect(results.games).toEqual([
      ['2026-09-01', 'birch', 'cedar', 0, 0, 0],
      ['2026-09-05', 'ash', 'birch', 3, 1, 0],
    ]);
    expect(results.schools).toEqual([['ash', 'ASH', 'd1', null], ['birch', 'BIRCH', 'd1', null], ['cedar', 'CEDAR', 'd1', null]]);
    expect(skipped).toEqual([]);
    expect(CollegeResultsSchema.parse(JSON.parse(resultsText(results)))).toEqual(results);
  });

  it('leaves out a game that was not finished or has no score, and says so', () => {
    const { results, skipped } = season(['d1', [contest('ash', 'birch', [3, 1]), contest('ash', 'cedar', [null, null], { gameState: 'P' }), contest('birch', 'cedar', [2, null])]]);
    expect(results.games).toHaveLength(1);
    expect(skipped).toHaveLength(2);
    // Cedar played no game that counts, so the season has no such school.
    expect(results.schools.map(([slug]) => slug)).toEqual(['ash', 'birch']);
  });

  it('counts a game between two divisions once', () => {
    const between = contest('ash', 'oak', [4, 0]);
    const { results } = season(['d1', [between, contest('ash', 'birch', [3, 1])]], ['d3', [between, contest('oak', 'pine', [2, 1], { startDate: '09/06/2026' })]]);
    expect(results.games).toHaveLength(3);
    expect(Object.fromEntries(results.schools.map(([slug, , division]) => [slug, division]))).toEqual({ ash: 'd1', birch: 'd1', oak: 'd3', pine: 'd3' });
    expect(crossovers(results).map(([, home, away]) => [home, away])).toEqual([['ash', 'oak']]);
  });

  it('puts right what the boards have wrong, by hand: a score, the day, the sides', () => {
    const [unscored, swapped] = [contest('ash', 'birch', [null, null], { gameState: 'P' }), contest('birch', 'cedar', [0, 7])];
    const right = (c: NcaaContest, over: Partial<CollegeCorrection>): CollegeCorrection => ({ contestId: c.contestId, date: '2026-09-04', home: 'ash', away: 'birch', score: [3, 0], why: 'no score', source: 'https://example.org/schedule', ...over });
    const read = (...corrections: CollegeCorrection[]) => seasonResults(2026, [['d1', [unscored, swapped]]], '2027-01-02', corrections);
    const { results, skipped } = read(right(unscored, {}), right(swapped, { home: 'cedar', away: 'birch', score: [7, 0], why: 'sides', date: '2026-09-05' }));
    expect(results.games).toEqual([
      ['2026-09-04', 'ash', 'birch', 3, 0, 0],
      ['2026-09-05', 'cedar', 'birch', 7, 0, 0],
    ]);
    expect(skipped).toEqual([]);
    // Another season's are not this one's business; one of this season's that fits no game is a mistake.
    expect(read(right(unscored, { date: '2025-09-04', contestId: 1e6 })).results.games).toHaveLength(1);
    expect(() => read(right(unscored, { contestId: 1e6 }))).toThrow('no game 1000000 between ash and birch');
    expect(() => read(right(unscored, { away: 'cedar' }))).toThrow('between ash and cedar');
    // Boards read until an earlier day do not have it yet.
    expect(seasonResults(2026, [['d1', []]], '2026-09-03', [right(unscored, {})]).results.games).toEqual([]);
  });

  it('marks a game that a shootout settled, from the board or by hand, and has it level in play', () => {
    const unscored = contest('birch', 'cedar', [null, null], { gameState: 'P', currentPeriod: '' });
    const board = [contest('ash', 'birch', [2, 1], { currentPeriod: SHOOTOUT }), contest('ash', 'cedar', [1, 2], { currentPeriod: 'FINAL (OT)' }), unscored];
    const right: CollegeCorrection = { contestId: unscored.contestId, date: '2026-09-05', home: 'birch', away: 'cedar', score: [0, 1], shootout: true, why: 'no score', source: 'https://example.org/schedule' };
    const { results } = seasonResults(2026, [['d1', board]], '2027-01-02', [right]);
    expect(results.games).toEqual([
      ['2026-09-05', 'ash', 'birch', 2, 1, 0, 1],
      ['2026-09-05', 'ash', 'cedar', 1, 2, 0],
      ['2026-09-05', 'birch', 'cedar', 0, 1, 0, 1],
    ]);
    expect(results.games.map(marginOf)).toEqual([0, -1, 0]);
    expect(CollegeResultsSchema.parse(JSON.parse(resultsText(results)))).toEqual(results);
    const level = { ...results, games: [['2026-09-05', 'ash', 'birch', 1, 1, 0, 1]] };
    expect(CollegeResultsSchema.safeParse(level).error?.issues.map((i) => i.message)).toEqual(['a shootout has a winner']);
  });

  it('puts a school in the division of its board when that is read in its own season, whoever it has played so far', () => {
    const early = [contest('oak', 'ash', [0, 4]), contest('oak', 'birch', [0, 5], { startDate: '09/06/2026' })];
    const boards = [['d1', [...early, contest('ash', 'birch', [1, 0])]], ['d2', [...early, contest('oak', 'pine', [1, 0], { startDate: '09/07/2026' })]]] as const;
    const divisionOf = (readOn: string) => seasonResults(2026, boards, readOn).results.schools.find(([slug]) => slug === 'oak')![2];
    expect([divisionOf('2026-09-08'), divisionOf('2027-06-30'), divisionOf('2027-07-01')]).toEqual(['d2', 'd2', 'd1']);
  });

  it('puts a school that has moved since in the division it played in, whatever board its games are on', () => {
    // The ash has left Division II for Division I, and is on that board for a season it played in Division II.
    const [first, second, other] = [contest('ash', 'oak', [4, 0]), contest('pine', 'ash', [1, 2], { startDate: '09/06/2026' }), contest('ash', 'birch', [0, 3], { startDate: '09/07/2026' })];
    const among = contest('oak', 'pine', [2, 1], { startDate: '09/08/2026' });
    const { results } = seasonResults(2026, [['d1', [first, second, other, contest('birch', 'cedar', [1, 0])]], ['d2', [first, second, among]]], '2028-01-02');
    expect(Object.fromEntries(results.schools.map(([slug, , division]) => [slug, division]))).toEqual({ ash: 'd2', birch: 'd1', cedar: 'd1', oak: 'd2', pine: 'd2' });
  });

  it('keeps the championship’s own row of a playoff game listed twice, and knows which rounds have no host', () => {
    const day = { startDate: '11/20/2026' };
    const { results, skipped } = season([
      'd1',
      [
        contest('birch', 'ash', [0, 1], day),
        contest('ash', 'birch', [1, 0], { ...day, isChampionship: true, roundDescription: 'Semifinals' }),
        contest('ash', 'cedar', [1, 0], { startDate: '11/13/2026', isChampionship: true, roundDescription: 'First Round' }),
      ],
    ]);
    expect(results.games).toEqual([
      ['2026-11-13', 'ash', 'cedar', 1, 0, 0],
      ['2026-11-20', 'ash', 'birch', 1, 0, 1],
    ]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]).toContain('listed twice');
  });

  it('gives a school the conference it played in most, as an id without a space', () => {
    const { results } = season(['d3', [contest('oak', 'pine', [1, 0], { conferences: ['division-iii independents', 'sunyac'] })]]);
    expect(results.schools.map(([, , , conference]) => conference)).toEqual(['division-iii-independents', 'sunyac']);
  });

  it('is complete once each division has had both semifinals and the final, no one’s of them short', () => {
    const schools = (['d1', 'd2', 'd3'] as const).flatMap((d) => ['a', 'b'].map((n): [string, string, Division, null] => [`${d}-${n}`, n, d, null]));
    const rounds = schools.flatMap(([slug, , d], i) => (i % 2 ? [] : [1, 2, 3].map((n): [string, string, string, number, number, 1] => [`2026-11-2${n}`, slug, `${d}-b`, 1, 0, 1])));
    expect(isComplete({ schools, games: rounds })).toBe(true);
    for (let i = 0; i < rounds.length; i++) expect(isComplete({ schools, games: rounds.filter((_, j) => j !== i) }), String(i)).toBe(false);
  });

  it('takes no one to be at home in a national semifinal or final, nor in Division I’s tournaments in November', () => {
    const host = (date: string, neutral: 0 | 1, division: Division) => hasHost([date, 'ash', 'birch', 1, 0, neutral], division);
    expect([host('2026-10-31', 0, 'd1'), host('2026-11-01', 0, 'd1'), host('2026-11-01', 0, 'd2'), host('2026-11-20', 0, 'd3'), host('2026-11-20', 1, 'd3')]).toEqual([true, false, true, true, false]);
  });

  it('asks for every day from late August to the middle of December', () => {
    const days = seasonDays(2026);
    expect([days[0], days.at(-1), days.length]).toEqual(['2026-08-22', '2026-12-12', 113]);
  });
});
