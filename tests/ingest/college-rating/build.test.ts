/**
 * From results to the ranked list and its test (src/ingest/college-rating/build.ts and forecast.ts, DESIGN §83), on made-up
 * seasons of eighteen schools, six a division.
 */
import { describe, expect, it } from 'vitest';

import { DIVISIONS, type Division } from '../../../src/domain/college-rating/divisions';
import { CollegeRankingsSchema } from '../../../src/domain/college-rating/rankings-schema';
import { seededRandom } from '../../../src/ingest/club-rating/rank-draws';
import { DEFAULT_BUILD, buildCollegeRankings, likelyStandings } from '../../../src/ingest/college-rating/build';
import { calibration, chance, checkRanges, forecastSeason, scoreForecasts, type Forecast } from '../../../src/ingest/college-rating/forecast';
import type { CollegeResults, ResultGame } from '../../../src/ingest/college-rating/results-schema';
import type { CollegeSchool } from '../../../src/ingest/college-rating/schools-schema';

const OPTIONS = { ...DEFAULT_BUILD, draws: 200 };
const LEVEL: Record<Division, number> = { d1: 5, d2: 1, d3: -1 };
/** d1-0 is its division's best, d1-5 its worst, a goal apart. */
const SLUGS = DIVISIONS.flatMap((d) => [0, 1, 2, 3, 4, 5].map((n) => [`${d}-${n}`, d, LEVEL[d] + 2.5 - n] as const));
const SCHOOLS: CollegeSchool[] = SLUGS.map(([slug, , s]) => ({ slug, name: `School ${slug}`, short: slug, place: 'Reading, Pa.', state: 'PA', lonlat: [-75.9, 40.3], unitid: Math.round(s * 10) }));

/** A season in which each meets its own division twice, and the next division's now and then, with luck in every score. */
function season(year: number, seed: number): CollegeResults {
  const random = seededRandom(seed);
  const games: ResultGame[] = [];
  const play = (home: (typeof SLUGS)[number], away: (typeof SLUGS)[number]) => {
    const margin = Math.round(home[2] - away[2] + 0.3 + (random() + random() + random() - 1.5) * 2);
    const date = new Date(Date.UTC(year, 7, 28 + Math.floor(random() * 80))).toISOString().slice(0, 10);
    games.push([date, home[0], away[0], Math.max(0, margin) + 1, Math.max(0, -margin) + 1, 0]);
  };
  for (const a of SLUGS) for (const b of SLUGS) if (a !== b && (a[1] === b[1] || random() < 0.06)) play(a, b);
  games.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { season: year, source: 'https://www.ncaa.com/scoreboard/fieldhockey', capturedOn: '2027-01-02', schools: SLUGS.map(([slug, d]) => [slug, slug, d, d === 'd1' ? 'acc' : null]), games };
}
const SEASONS = [season(2025, 11), season(2026, 12)];
const built = buildCollegeRankings(SEASONS, SCHOOLS, OPTIONS);
const byslug = new Map(built.teams.map((t) => [t.slug, t]));

describe('the ranked list', () => {
  it('keeps to its schema, best first, with the strongest and weakest where they belong', () => {
    expect(CollegeRankingsSchema.parse(built)).toEqual(built);
    expect(built.counts).toEqual({ overall: 18, d1: 6, d2: 6, d3: 6 });
    expect([built.teams[0]!.slug, built.teams.at(-1)!.slug]).toEqual(['d1-0', 'd3-5']);
    expect(byslug.get('d2-0')!.views).toMatchObject({ d2: { rank: 1 } });
  });

  it('puts Elo on the high schools’ scale, 1500 for the average, and goals against the team’s own division', () => {
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(built.teams.map((t) => t.elo))).toBeCloseTo(1500, 0);
    for (const d of DIVISIONS) expect(mean(built.teams.filter((t) => t.division === d).map((t) => t.goals))).toBeCloseTo(0, 1);
    const [a, b] = [byslug.get('d1-0')!, byslug.get('d1-1')!];
    expect((a.elo - b.elo) / built.eloPerGoal).toBeCloseTo(a.goals - b.goals, 1);
  });

  it('has the record, the conference’s name and last season’s places', () => {
    const best = byslug.get('d1-0')!;
    const own = SEASONS[1]!.games.filter((g) => g[1] === 'd1-0' || g[2] === 'd1-0').length;
    expect(best.record.reduce((a, b) => a + b, 0)).toBe(own);
    expect(best.conference).toBe('ACC');
    expect(best.find).toEqual([]);
    expect(byslug.get('d3-0')!.conference).toBeNull();
    const before = buildCollegeRankings(SEASONS.slice(0, 1), SCHOOLS, OPTIONS);
    for (const t of before.teams) expect(byslug.get(t.slug)!.last).toEqual({ overall: t.views.overall!.rank, division: t.division, rank: t.views[t.division]!.rank });
    expect(before.teams.every((t) => t.last === null)).toBe(true);
  });

  it('gives a team with too few games no place, and the others theirs without it', () => {
    const now = SEASONS[1]!;
    const few = { ...now, games: now.games.filter((g, i) => ![g[1], g[2]].includes('d2-3') || i === now.games.findIndex((x) => [x[1], x[2]].includes('d2-3'))) };
    const list = buildCollegeRankings([SEASONS[0]!, few], SCHOOLS, OPTIONS);
    expect(CollegeRankingsSchema.parse(list).counts).toMatchObject({ overall: 17, d2: 5 });
    expect(list.teams.at(-1)).toMatchObject({ slug: 'd2-3', views: {} });
    expect(list.teams.at(-1)!.last).not.toBeNull();
  });

  it('refuses a school or a conference it has no name for', () => {
    expect(() => buildCollegeRankings(SEASONS, SCHOOLS.slice(1), OPTIONS)).toThrow('college-schools.json has no d1-0');
    const odd = { ...SEASONS[1]!, schools: SEASONS[1]!.schools.map(([slug, name, d]) => [slug, name, d, 'nobody-knows'] as CollegeResults['schools'][number]) };
    expect(() => buildCollegeRankings([odd], SCHOOLS, OPTIONS)).toThrow('conferences.ts has no nobody-knows');
  });

  it('says a season is complete once each division has had its final', () => {
    expect(built.complete).toBe(false);
    const finals = DIVISIONS.flatMap((d): ResultGame[] => [
      ['2026-12-01', `${d}-0`, `${d}-3`, 1, 0, 1],
      ['2026-12-01', `${d}-1`, `${d}-2`, 1, 0, 1],
      ['2026-12-03', `${d}-0`, `${d}-1`, 1, 0, 1],
    ]);
    expect(buildCollegeRankings([{ ...SEASONS[1]!, games: [...SEASONS[1]!.games, ...finals] }], SCHOOLS, OPTIONS).complete).toBe(true);
  });

  it('has likely places about the rank, wider overall than in the division', () => {
    const standings = [...likelyStandings(SEASONS, OPTIONS).values()];
    for (const { overall, own } of standings) for (const s of [overall, own]) expect(s.rank >= s.range[0] && s.rank <= s.range[1]).toBe(true);
    const width = (k: 'overall' | 'own') => standings.reduce((n, s) => n + s[k].range[1] - s[k].range[0], 0);
    expect(width('overall')).toBeGreaterThan(width('own'));
  });
});

describe('its test', () => {
  const forecasts = forecastSeason(SEASONS, 2026, OPTIONS.params, 7);

  it('forecasts every game of a season from the games before it alone', () => {
    expect(forecasts).toHaveLength(SEASONS[1]!.games.length);
    const first = SEASONS[1]!.games[0]!;
    // A later game cannot change an earlier forecast.
    const shorter = { ...SEASONS[1]!, games: [first] };
    expect(forecastSeason([SEASONS[0]!, shorter], 2026, OPTIONS.params, 7)[0]).toEqual(forecasts[0]);
  });

  it('beats a coin, and the bands add up to every game with a winner', () => {
    const s = scoreForecasts(forecasts, OPTIONS.params);
    expect(s.winners).toBeGreaterThan(0.7);
    expect(s.logLoss).toBeLessThan(0.6);
    expect(calibration(forecasts, OPTIONS.params).reduce((n, b) => n + b.games, 0)).toBe(s.games);
  });

  it('reads a chance off the Elo scale', () => {
    expect(chance(0, { eloPerGoal: 175 })).toBe(0.5);
    expect(chance(400 / 175, { eloPerGoal: 175 })).toBeCloseTo(10 / 11, 9);
    const even: Forecast = { season: 2026, date: '2026-09-01', home: 'a', away: 'b', cross: false, expected: 0, margin: 1 };
    expect(scoreForecasts([even, { ...even, margin: 0 }], OPTIONS.params)).toMatchObject({ games: 1, logLoss: Math.log(2) });
  });

  it('checks the likely places of a day against the whole season', () => {
    const { overall, own } = checkRanges(SEASONS, 2026, '2026-10-15', OPTIONS);
    for (const r of [overall, own]) {
      expect(r.held).toBeGreaterThan(0.5);
      expect(r.held).toBeLessThanOrEqual(1);
    }
    expect(overall.width).toBeGreaterThan(own.width);
  });
});
