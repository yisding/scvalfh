/** The volleyball rating's solver (src/ingest/volleyball-rating/fit.ts), against the same least squares solved densely. */

import { describe, expect, it } from 'vitest';

import { meanMargin, normals, SeasonFit, type Carried } from '../../../src/ingest/volleyball-rating/fit';
import type { RatedMatch, RatedTeam } from '../../../src/ingest/volleyball-rating/matches';
import { DEFAULT_PARAMS, type VolleyballParams } from '../../../src/ingest/volleyball-rating/params';

const team = (club: string, age: number, number: number): RatedTeam => ({
  key: `2025-26|G${age}${club}${number}NC`, season: '2025-26', code: `G${age}${club}${number}NC`, age, club: `${club}-NC`, number, home: true, name: `${club} ${age}-${number}`,
});
const match = (a: RatedTeam, b: RatedTeam, ...sets: [number, number][]): RatedMatch => ({ event: 'e', season: '2025-26', date: '2026-01-10', teams: [a, b], sets });

const [A1, A2, B1, C1, A16] = [team('ALPHA', 15, 1), team('ALPHA', 15, 2), team('BRAVO', 15, 1), team('CHARL', 15, 1), team('ALPHA', 16, 1)];
const MATCHES = [
  match(A1, B1, [25, 15], [25, 17]),
  match(A1, C1, [25, 20], [22, 25], [15, 9]),
  match(B1, C1, [25, 23], [25, 21]),
  match(A2, C1, [19, 25], [20, 25]),
  match(A16, A1, [25, 5], [25, 4]),
];
const BEFORE: Carried = {
  club: new Map([['ALPHA-NC', 3], ['BRAVO-NC', -1]]),
  clubAge: new Map([['ALPHA-NC|14', 1.5], ['CHARL-NC|14', 2]]),
  team: new Map([['BRAVO-NC|14|1', 0.8]]),
};

/** The same model written out: every team's parts with each part's pull and expectation, and the normal equations. */
function dense(p: VolleyballParams, before: Carried | null) {
  const parts: { key: string; pull: number; expected: number }[] = [];
  const part = (key: string, pull: number, expected: number) => {
    const i = parts.findIndex((x) => x.key === key);
    return i !== -1 ? i : parts.push({ key, pull, expected }) - 1;
  };
  const partsOf = (t: RatedTeam) => [
    part(`age ${t.age}`, p.sharedPull, 0),
    ...(t.number! > 1 ? [part(`number ${t.number}`, p.sharedPull, -p.nextTeam * (t.number! - 1))] : []),
    part(t.club!, p.pull.club, p.carry.club * (before?.club.get(t.club!) ?? 0)),
    part(`${t.club} ${t.age}`, p.pull.clubAge, p.carry.clubAge * (before?.clubAge.get(`${t.club}|${t.age! - 1}`) ?? 0)),
    part(t.key, p.pull.team, p.carry.team * (before?.team.get(`${t.club}|${t.age! - 1}|${t.number}`) ?? 0)),
  ];
  for (const m of MATCHES) m.teams.forEach(partsOf);
  const n = parts.length;
  const normal = parts.map((x, i) => parts.map((_, j) => (i === j ? x.pull : 0)));
  const right = parts.map((x) => x.pull * x.expected);
  for (const m of MATCHES) {
    const row = new Array<number>(n).fill(0);
    for (const i of partsOf(m.teams[0])) row[i]! += 1;
    for (const i of partsOf(m.teams[1])) row[i]! -= 1;
    const margin = Math.max(-p.cap, Math.min(p.cap, meanMargin(m.sets)));
    for (let i = 0; i < n; i++) {
      right[i]! += row[i]! * margin;
      for (let j = 0; j < n; j++) normal[i]![j]! += row[i]! * row[j]!;
    }
  }
  const inverse = invert(normal);
  const level = inverse.map((row) => row.reduce((sum, x, j) => sum + x * right[j]!, 0));
  return {
    strength: (t: RatedTeam) => partsOf(t).reduce((sum, i) => sum + level[i]!, 0),
    doubt: (a: RatedTeam, b: RatedTeam) => {
      const row = new Array<number>(n).fill(0);
      for (const i of partsOf(a)) row[i]! += 1;
      for (const i of partsOf(b)) row[i]! -= 1;
      return row.reduce((sum, x, i) => sum + x * inverse[i]!.reduce((s, y, j) => s + y * row[j]!, 0), 0);
    },
  };
}

function invert(matrix: readonly (readonly number[])[]): number[][] {
  const n = matrix.length;
  const work = matrix.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    const pivot = work.reduce((best, row, r) => (r >= c && Math.abs(row[c]!) > Math.abs(work[best]![c]!) ? r : best), c);
    [work[c], work[pivot]] = [work[pivot]!, work[c]!];
    const scale = work[c]![c]!;
    work[c] = work[c]!.map((x) => x / scale);
    for (let r = 0; r < n; r++) if (r !== c) work[r] = work[r]!.map((x, j) => x - work[r]![c]! * work[c]![j]!);
  }
  return work.map((row) => row.slice(n));
}

const fitted = (before: Carried | null = null, matches: readonly RatedMatch[] = MATCHES) => {
  const fit = new SeasonFit(DEFAULT_PARAMS, before);
  for (const m of matches) fit.add(m);
  return fit.solve();
};

describe('a season’s fit', () => {
  it.each([['with no season before it', null], ['with one', BEFORE]])('is the least-squares solution, %s', (_, before) => {
    const exact = dense(DEFAULT_PARAMS, before);
    const fit = fitted(before);
    for (const t of [A1, A2, B1, C1, A16]) expect(fit.strength(t), t.key).toBeCloseTo(exact.strength(t), 6);
  });

  it('is the same however the matches came: all at once, or a few at a time with a solution after each', () => {
    const [whole, grown] = [fitted(BEFORE), new SeasonFit(DEFAULT_PARAMS, BEFORE)];
    for (const m of MATCHES) {
      grown.add(m);
      grown.solve();
    }
    for (const t of [A1, A2, B1, C1, A16]) expect(grown.strength(t)).toBeCloseTo(whole.strength(t), 6);
  });

  it('is the other way round for the other side', () => {
    const turned = MATCHES.map((m) => match(m.teams[1], m.teams[0], ...m.sets.map(([a, b]): [number, number] => [b, a])));
    expect(fitted(BEFORE, turned).strength(A1)).toBeCloseTo(fitted(BEFORE).strength(A1), 6);
  });

  it('draws as unsure as the exact solution is', () => {
    const exact = dense(DEFAULT_PARAMS, BEFORE);
    const fit = fitted(BEFORE).sample(4000, normals(7), 500, 1e-10);
    for (const [a, b] of [[A1, B1], [A2, C1], [A1, A16]] as const) expect(fit.doubt(a, b) / exact.doubt(a, b)).toBeCloseTo(1, 1);
    const drawn = fit.drawnStrengths(A1);
    expect(drawn.reduce((s, x) => s + x, 0) / drawn.length - fit.strength(A1)).toBeLessThan(0.6);
  });

  it('leaves next season its clubs, their ages and their teams by number', () => {
    const { club, clubAge, team: teams } = fitted(BEFORE).carried();
    expect([...club.keys()].sort()).toEqual(['ALPHA-NC', 'BRAVO-NC', 'CHARL-NC']);
    expect([...clubAge.keys()].sort()).toEqual(['ALPHA-NC|15', 'ALPHA-NC|16', 'BRAVO-NC|15', 'CHARL-NC|15']);
    expect([...teams.keys()].sort()).toEqual(['ALPHA-NC|15|1', 'ALPHA-NC|15|2', 'ALPHA-NC|16|1', 'BRAVO-NC|15|1', 'CHARL-NC|15|1']);
    // The parts of a team add up to its strength against another's of the age group.
    const own = (c: string, n: number) => club.get(c)! + clubAge.get(`${c}|15`)! + teams.get(`${c}|15|${n}`)!;
    const fit = fitted(BEFORE);
    expect(own('ALPHA-NC', 1) - own('BRAVO-NC', 1)).toBeCloseTo(fit.strength(A1) - fit.strength(B1), 6);
  });

  it('gives a team that has not played what its club and number are worth', () => {
    const fit = fitted(BEFORE);
    expect(fit.strength(team('ALPHA', 15, 3))).toBeLessThan(fit.strength(A1));
    expect(fit.strength(team('ALPHA', 15, 3))).toBeGreaterThan(fit.strength(team('CHARL', 15, 3)));
  });
});

describe('the normal draws', () => {
  it('are the same for a seed, of mean 0 and variance 1', () => {
    const [one, two] = [normals(5), normals(5)];
    const list = Array.from({ length: 20_000 }, () => one());
    expect(list.slice(0, 5)).toEqual(Array.from({ length: 5 }, () => two()));
    const mean = list.reduce((s, x) => s + x, 0) / list.length;
    expect(mean).toBeCloseTo(0, 1);
    expect(list.reduce((s, x) => s + (x - mean) ** 2, 0) / list.length).toBeCloseTo(1, 1);
  });
});
