/** The volleyball club rating made from matches (src/ingest/volleyball-rating/build.ts), on a small made-up region. */

import { describe, expect, it } from 'vitest';

import { buildVolleyballRating, checkRanges, DEFAULT_BUILD, forecastSeason, scoreForecasts, setMargin, winChance } from '../../../src/ingest/volleyball-rating/build';
import { rateableMatches, type RatedMatch } from '../../../src/ingest/volleyball-rating/matches';
import { VolleyballRatingSchema } from '../../../src/ingest/volleyball-rating/rating-schema';
import { VolleyballResultsSchema, type VolleyballResults } from '../../../src/ingest/volleyball-rating/results-schema';

/** Club codes of the made-up region, best first, and one of another region. */
const CLUBS = ['ALPHA', 'BRAVO', 'CHARL', 'DELTA'];
const teamsAt = (age: number): VolleyballResults['teams'] => [
  ...CLUBS.map((c): VolleyballResults['teams'][number] => [`G${age}${c}1NC`, `${c} ${age}-1`, `${c} VBC`]),
  [`G${age}DELTA2NC`, `DELTA ${age}-2`, 'DELTA VBC'],
  [`G${age}OTHER1SC`, null, 'Other VBC'],
];
/** Every team's strength, in points a set. */
const STRENGTH = [8, 4, 0, -6, 6, 2];

/** A round robin a week for four weeks, each set won by the difference of the two strengths. */
function season(start: number, age = 15): VolleyballResults[] {
  return [0, 1, 2, 3].map((week) => {
    const matches: VolleyballResults['matches'] = [];
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
      const by = STRENGTH[a]! - STRENGTH[b]!;
      const set = by >= 0 ? `25-${25 - by}` : `${25 + by}-25`;
      matches.push([`${start + 1}-01-${String(10 + 7 * week).padStart(2, '0')}`, 0, a, b, `${set} ${set}`]);
    }
    return VolleyballResultsSchema.parse({
      id: `event-${start}-${week}`, name: `Week ${week}`, source: 'aes', url: 'https://example.org/', season: `${start}-${(start + 1) % 100}`,
      capturedOn: '2026-12-24', partial: false, divisions: [`${age} Open`], teams: teamsAt(age), matches,
    });
  });
}
const FILES = [...season(2024, 14), ...season(2025)];
const OPTIONS = { ...DEFAULT_BUILD, season: '2025-26', topSize: 2, draws: 50 };

describe('a club rating', () => {
  const rating = buildVolleyballRating(rateableMatches(FILES), OPTIONS);

  it('stands for a club by its best team, whatever the team’s number', () => {
    // DELTA's second team is stronger than BRAVO's first, and its own first is the weakest of all.
    expect(rating.ages.u15.clubs.map((c) => [c.rank, c.club, c.teams.map((t) => t.name)])).toEqual([
      [1, 'ALPHA-NC', ['ALPHA 15-1']],
      [2, 'DELTA-NC', ['DELTA 15-2', 'DELTA 15-1']],
      [3, 'BRAVO-NC', ['BRAVO 15-1']],
      [4, 'CHARL-NC', ['CHARL 15-1']],
    ]);
    expect(rating.ages.u15.clubs[1]!.rating).toBe(rating.ages.u15.clubs[1]!.teams[0]!.rating);
  });

  it('ranks the region’s clubs alone, though another’s matches count', () => {
    expect(rating.ages.u15.clubs.some((c) => c.club.endsWith('SC'))).toBe(false);
    expect(rating.ages.u15.matches).toBe(60);
    expect(rating.ages.u15.clubs[0]!.teams[0]).toMatchObject({ code: 'G15ALPHA1NC', won: 20, lost: 0, matches: 20 });
  });

  it('is in points a set against the average ranked club, near what the scores say', () => {
    const at = Object.fromEntries(rating.ages.u15.clubs.map((c) => [c.club, c.rating]));
    expect(Object.values(at).reduce((s, x) => s + x, 0)).toBeCloseTo(0, 1);
    expect(at['ALPHA-NC']! - at['CHARL-NC']!).toBeGreaterThan(6.5);
    expect(at['ALPHA-NC']! - at['CHARL-NC']!).toBeLessThan(8.5);
  });

  it('gives a range that holds the rank, and a share of draws in the top that falls with it', () => {
    const { clubs } = rating.ages.u15;
    for (const c of clubs) expect(c.range[0] <= c.rank && c.rank <= c.range[1], c.club).toBe(true);
    expect(clubs[0]!.pTop).toBeGreaterThan(clubs[3]!.pTop);
  });

  it('says what it was made of, and is the same made again', () => {
    expect(rating).toMatchObject({ season: '2025-26', asOf: '2026-01-31', priorSeason: '2024-25', events: ['event-2025-0', 'event-2025-1', 'event-2025-2', 'event-2025-3'] });
    expect(buildVolleyballRating(rateableMatches(FILES), OPTIONS)).toEqual(rating);
    expect(buildVolleyballRating(rateableMatches(season(2025)), OPTIONS).priorSeason).toBeNull();
    expect(() => buildVolleyballRating(rateableMatches(FILES), { ...OPTIONS, season: '2023-24' })).toThrow('no matches in 2023-24');
  });

  it('leaves a club seen for fewer matches than it needs out of the ranking, and lists it', () => {
    const [week] = season(2025);
    const few = buildVolleyballRating(rateableMatches([week!]), { ...OPTIONS, params: { ...OPTIONS.params, minMatches: 6 } });
    expect(few.ages.u15.clubs).toEqual([]);
    expect(few.ages.u15.unranked.map((c) => [c.name, c.matches])).toEqual([['ALPHA VBC', 5], ['BRAVO VBC', 5], ['CHARL VBC', 5], ['DELTA VBC', 10]]);
  });

  it('is refused by its contract out of order', () => {
    const wrong = structuredClone(rating);
    wrong.ages.u15.clubs.reverse();
    expect(VolleyballRatingSchema.safeParse(wrong).success).toBe(false);
  });
});

describe('the forward-chain test', () => {
  const results = rateableMatches(FILES);

  it('forecasts every match of a season from the days before it alone', () => {
    const all = forecastSeason(results, '2025-26');
    expect(all).toHaveLength(60);
    expect(all.map((f) => f.known)).toEqual([...new Array<boolean>(15).fill(false), ...new Array<boolean>(45).fill(true)]);
    // Without the last week, the first three are forecast no differently.
    const less = forecastSeason(rateableMatches(FILES.slice(0, -1)), '2025-26');
    expect(less.map((f) => f.margin)).toEqual(all.slice(0, 45).map((f) => f.margin));
  });

  it('calls the season better than a coin, and better once the teams are known', () => {
    const check = scoreForecasts(forecastSeason(results, '2025-26'));
    expect(check.matches).toBe(60);
    expect(check.hit).toBeGreaterThan(0.85);
    expect(check.logLoss).toBeLessThan(0.5);
    expect(check.bands.reduce((s, b) => s + b.matches, 0)).toBe(60);
  });

  it('checks the rank ranges against the season whole', () => {
    const check = checkRanges(results, '2025-26', '2026-01-20', 40);
    expect(check.clubs).toBe(4);
    expect(check.held).toBeGreaterThan(0.6);
    expect(check.topWidth).toBeGreaterThanOrEqual(1);
  });
});

describe('a chance', () => {
  it('is even between equals, rises with the margin and falls back when the strengths are unsure', () => {
    expect(winChance(0, 0)).toBe(0.5);
    expect(winChance(3, 0)).toBeGreaterThan(winChance(3, 1));
    expect(winChance(3, 1)).toBeGreaterThan(0.5);
    expect(winChance(-3, 1)).toBeCloseTo(1 - winChance(3, 1), 12);
  });

  it('is scored on matches somebody won: one level in sets is left out', () => {
    const [match] = rateableMatches(season(2025)).matches as [RatedMatch, ...RatedMatch[]];
    const level: RatedMatch = { ...match, sets: [[25, 20], [20, 25]] };
    expect([setMargin(match), setMargin(level)]).toEqual([2, 0]);
    const said = { margin: 4, chance: 0.75, known: true };
    const check = scoreForecasts([{ match, ...said }, { match: level, ...said }]);
    expect(check.matches).toBe(1);
    expect(check.logLoss).toBeCloseTo(-Math.log(0.75), 12);
  });
});
