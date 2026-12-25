/**
 * One season's fit (docs/design/volleyball-rating.md): every team's strength, in points a set, from the season's matches
 * and what last season expects.
 *
 * A strength is a sum of parts, and every part but the shared ones is pulled to its expectation:
 *
 *   strength(team) = its age group + its number in the club + its club + its club at that age + the team itself
 *
 * A match says the difference of two strengths is its mean margin a set, capped. The parts that fit every match best,
 * pulls included, are one least-squares solution. A team seen little stays near its club; a club seen little stays near
 * last season's; a club never seen starts at the average.
 *
 * It is solved by conjugate gradients, never by writing the normal equations out: a season is some 7,000 teams in 10,000
 * parts, and a dense solution would take minutes where this takes a second. The spread of the solution is
 * drawn the same way: each draw answers the matches and the pulls with noise of their own size, and the draws'
 * covariance is the solution's.
 */

import type { RatedMatch, RatedTeam } from './matches';
import type { VolleyballParams } from './params';

/** A list that grows without copying itself at each addition. */
class Growing<T extends Float64Array | Int32Array> {
  length = 0;
  constructor(public values: T) {}
  push(value: number): void {
    if (this.length === this.values.length) {
      const longer = new (this.values.constructor as new (n: number) => T)(this.length * 2);
      longer.set(this.values);
      this.values = longer;
    }
    this.values[this.length++] = value;
  }
}
const floats = () => new Growing(new Float64Array(1024));
const ints = () => new Growing(new Int32Array(1024));

/** What a season leaves the next: each part's level, by club, by club and age, and by club, age and team number. */
export interface Carried {
  club: Map<string, number>;
  clubAge: Map<string, number>;
  team: Map<string, number>;
}

const teamSlot = (club: string, age: number | null, number: number | null) => `${club}|${age}|${number}`;

/** The mean margin a set, in points, the first team's side. */
export function meanMargin(sets: readonly (readonly [number, number])[]): number {
  return sets.reduce((sum, [a, b]) => sum + a - b, 0) / sets.length;
}

export const capped = (margin: number, cap: number) => Math.max(-cap, Math.min(cap, margin));

/** A stream of normal draws from a seed, the same on every machine (Lehmer's generator and the polar pairing). */
export function normals(seed: number): () => number {
  let state = seed % 2147483647;
  const uniform = () => (state = (state * 48271) % 2147483647) / 2147483647;
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    for (;;) {
      const [u, v] = [2 * uniform() - 1, 2 * uniform() - 1];
      const s = u * u + v * v;
      if (s === 0 || s >= 1) continue;
      const scale = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * scale;
      return u * scale;
    }
  };
}

export class SeasonFit {
  private readonly parts = new Map<string, number>();
  private readonly pull = floats();
  private readonly expected = floats();
  /** Each part's distance from its expectation: what is solved for. */
  private readonly moved = floats();
  private readonly seats = new Map<string, number>();
  /** Seat s's parts are partOf[start[s]] to partOf[start[s + 1]] (exclusive). */
  private readonly start = ints();
  private readonly partOf = ints();
  private readonly first = ints();
  private readonly second = ints();
  private readonly margin = floats();
  readonly teams = new Map<string, RatedTeam>();
  /** How many matches the fit knows of each team, by key. */
  readonly played = new Map<string, number>();
  private draws: Float64Array[] = [];

  constructor(
    private readonly p: VolleyballParams,
    private readonly before: Carried | null = null,
  ) {
    this.start.push(0);
  }

  private part(key: string, pull: number, expected: number): number {
    const known = this.parts.get(key);
    if (known !== undefined) return known;
    const i = this.pull.length;
    this.parts.set(key, i);
    this.pull.push(pull);
    this.expected.push(expected);
    this.moved.push(0);
    return i;
  }

  /** The team's seat in the fit, given one with its parts when first met. A team need not have played. */
  seat(team: RatedTeam): number {
    const known = this.seats.get(team.key);
    if (known !== undefined) return known;
    const { p, before } = this;
    const { club, age, number } = team;
    const parts: number[] = [];
    if (age !== null) parts.push(this.part(`age ${age}`, p.sharedPull, 0));
    if (number !== null && number > 1) {
      const place = Math.min(number, 5);
      parts.push(this.part(`number ${place}`, p.sharedPull, -p.nextTeam * Math.min(place - 1, 3)));
    }
    if (club === null) parts.push(this.part('no club', p.sharedPull, -p.noClub));
    else {
      const younger = age === null ? null : age - 1;
      parts.push(this.part(`club ${club}`, p.pull.club, p.carry.club * (before?.club.get(club) ?? 0)));
      parts.push(this.part(`club ${club} at ${age}`, p.pull.clubAge, p.carry.clubAge * (before?.clubAge.get(`${club}|${younger}`) ?? 0)));
    }
    const last = club === null || number === null ? undefined : before?.team.get(teamSlot(club, age === null ? null : age - 1, number));
    parts.push(this.part(`team ${team.key}`, p.pull.team, p.carry.team * (last ?? 0)));
    for (const i of parts) this.partOf.push(i);
    const seat = this.start.length - 1;
    this.start.push(this.partOf.length);
    this.seats.set(team.key, seat);
    this.teams.set(team.key, team);
    return seat;
  }

  add(match: RatedMatch): void {
    const [a, b] = match.teams;
    this.first.push(this.seat(a));
    this.second.push(this.seat(b));
    this.margin.push(capped(meanMargin(match.sets), this.p.cap));
    for (const t of match.teams) this.played.set(t.key, (this.played.get(t.key) ?? 0) + 1);
  }

  /** One number a seat, kept between steps: a solution takes thousands of them, and allocating each cost as much as the sums. */
  private seatSums = new Float64Array(0);
  private clearedSeats(): Float64Array {
    const seats = this.start.length - 1;
    if (this.seatSums.length < seats) this.seatSums = new Float64Array(seats * 2);
    return this.seatSums.fill(0, 0, seats);
  }

  /** Every match's difference of strengths, for one level of every part, written into `out`. */
  private differences(level: Float64Array, out: Float64Array): Float64Array {
    const [start, partOf, first, second] = [this.start.values, this.partOf.values, this.first.values, this.second.values];
    const strength = this.clearedSeats();
    for (let s = 0; s < this.start.length - 1; s++) {
      let sum = 0;
      for (let e = start[s]!; e < start[s + 1]!; e++) sum += level[partOf[e]!]!;
      strength[s] = sum;
    }
    for (let m = 0; m < this.first.length; m++) out[m] = strength[first[m]!]! - strength[second[m]!]!;
    return out;
  }

  /** Adds each match's value to the first team's parts and takes it from the second's: the transpose of `differences`. */
  private collect(perMatch: Float64Array, into: Float64Array): void {
    const [start, partOf, first, second] = [this.start.values, this.partOf.values, this.first.values, this.second.values];
    const seat = this.clearedSeats();
    for (let m = 0; m < this.first.length; m++) {
      seat[first[m]!]! += perMatch[m]!;
      seat[second[m]!]! -= perMatch[m]!;
    }
    for (let s = 0; s < this.start.length - 1; s++) {
      if (seat[s] !== 0) for (let e = start[s]!; e < start[s + 1]!; e++) into[partOf[e]!]! += seat[s]!;
    }
  }

  /** Solves (matches + pulls) x = residual + (matches + pulls) x0 from `x`, which holds x0; `residual` is used up. */
  private descend(residual: Float64Array, x: Float64Array, steps: number, tolerance: number): void {
    const n = this.pull.length;
    const pull = this.pull.values;
    const weight = Float64Array.from(pull.subarray(0, n));
    const [start, partOf] = [this.start.values, this.partOf.values];
    const seen = new Float64Array(this.start.length - 1);
    for (let m = 0; m < this.first.length; m++) {
      seen[this.first.values[m]!]! += 1;
      seen[this.second.values[m]!]! += 1;
    }
    for (let s = 0; s < seen.length; s++) for (let e = start[s]!; e < start[s + 1]!; e++) weight[partOf[e]!]! += seen[s]!;

    const step = new Float64Array(n);
    let left = 0;
    for (let i = 0; i < n; i++) {
      step[i] = residual[i]! / weight[i]!;
      left += residual[i]! * step[i]!;
    }
    const enough = left * tolerance;
    const image = new Float64Array(n);
    const perMatch = new Float64Array(this.first.length);
    for (let k = 0; k < steps && left > enough && left > 1e-12; k++) {
      for (let i = 0; i < n; i++) image[i] = pull[i]! * step[i]!;
      this.collect(this.differences(step, perMatch), image);
      let along = 0;
      for (let i = 0; i < n; i++) along += step[i]! * image[i]!;
      const length = left / along;
      let next = 0;
      for (let i = 0; i < n; i++) {
        x[i]! += length * step[i]!;
        residual[i]! -= length * image[i]!;
        next += residual[i]! ** 2 / weight[i]!;
      }
      const turn = next / left;
      left = next;
      for (let i = 0; i < n; i++) step[i] = residual[i]! / weight[i]! + turn * step[i]!;
    }
  }

  /**
   * The best fit of every match added so far. It starts from the last solution, so a day more of matches takes a few steps;
   * a season from nothing takes several hundred, and 200 left a team up to 0.012 points a set from where it belongs.
   */
  solve(steps = 2000, tolerance = 1e-14): this {
    const n = this.pull.length;
    const level = new Float64Array(n);
    const residual = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      level[i] = this.expected.values[i]! + this.moved.values[i]!;
      residual[i] = -this.pull.values[i]! * this.moved.values[i]!;
    }
    const off = this.differences(level, new Float64Array(this.first.length));
    for (let m = 0; m < off.length; m++) off[m] = this.margin.values[m]! - off[m]!;
    this.collect(off, residual);
    this.descend(residual, this.moved.values, steps, tolerance);
    return this;
  }

  /**
   * Draws how far every part may be from the solution: `count` draws, each solved from noise of the matches' and the pulls'
   * own size. A draw is stopped early: at this tolerance the spreads are 2% short of the exact ones, for a quarter of the work.
   */
  sample(count: number, normal: () => number, steps = 200, tolerance = 1e-5): this {
    const n = this.pull.length;
    const residual = new Float64Array(n);
    const noise = new Float64Array(this.first.length);
    this.draws = Array.from({ length: count }, () => {
      for (let i = 0; i < n; i++) residual[i] = Math.sqrt(this.pull.values[i]!) * normal();
      for (let m = 0; m < noise.length; m++) noise[m] = normal();
      this.collect(noise, residual);
      const x = new Float64Array(n);
      this.descend(residual, x, steps, tolerance);
      return x;
    });
    return this;
  }

  private sum(seat: number, level: (part: number) => number): number {
    let total = 0;
    for (let e = this.start.values[seat]!; e < this.start.values[seat + 1]!; e++) total += level(this.partOf.values[e]!);
    return total;
  }

  /** A team's strength, in points a set. */
  strength(team: RatedTeam): number {
    return this.sum(this.seat(team), (i) => this.expected.values[i]! + this.moved.values[i]!);
  }

  /** The team's strength in each draw, in points a set: the solution plus the draw's error, scaled to one match's own spread. */
  drawnStrengths(team: RatedTeam): Float64Array {
    const [seat, middle, scale] = [this.seat(team), this.strength(team), Math.sqrt(this.p.matchVar)];
    return Float64Array.from(this.draws, (x) => middle + scale * this.sum(seat, (i) => x[i] ?? 0));
  }

  /** How unsure the difference of two strengths is: its variance over the draws, in one match's own variance. */
  doubt(a: RatedTeam, b: RatedTeam): number {
    if (this.draws.length === 0) return 0;
    const [s, t] = [this.seat(a), this.seat(b)];
    let total = 0;
    for (const x of this.draws) total += (this.sum(s, (i) => x[i] ?? 0) - this.sum(t, (i) => x[i] ?? 0)) ** 2;
    return total / this.draws.length;
  }

  private levelOf(key: string): number {
    const i = this.parts.get(key);
    return i === undefined ? 0 : this.expected.values[i]! + this.moved.values[i]!;
  }

  /** What next season expects of this one. Of two teams with one number, the one that played more speaks for it. */
  carried(): Carried {
    const out: Carried = { club: new Map(), clubAge: new Map(), team: new Map() };
    const played = (t: RatedTeam) => this.played.get(t.key) ?? 0;
    for (const t of [...this.teams.values()].sort((x, y) => played(x) - played(y) || (x.key < y.key ? -1 : 1))) {
      if (t.club === null) continue;
      out.club.set(t.club, this.levelOf(`club ${t.club}`));
      out.clubAge.set(`${t.club}|${t.age}`, this.levelOf(`club ${t.club} at ${t.age}`));
      if (t.number !== null) out.team.set(teamSlot(t.club, t.age, t.number), this.levelOf(`team ${t.key}`));
    }
    return out;
  }
}
