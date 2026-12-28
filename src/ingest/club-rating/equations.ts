/**
 * A season's games as ridge least squares: one row a game, saying side A beat side B by its capped margin (a level game is 0,
 * a shoot-out a draw). The strength of a side is its club's program + the club's age-group effect + its named team's level
 * (§61) + what its label means at the club and its number or colour at any (§76.2) + the side's own deviation (§53.3). Each is
 * pulled toward what is expected of it before a game is played: the age-group effect toward last season's aged up (priorFrom),
 * a label, number or colour toward what it meant last season, a championship side's deviation toward what the club's depth
 * (lift), best named team (§76.3) and last championships (§76.4) expect, a held-back side's below its club's level (§70.3,
 * §81.8), and the rest toward 0.
 */

import type { GameAge, RatingAge } from '../../domain/club-rating/rated-event';
import type { Showing } from './depth';
import { lift } from './depth';
import type { RatedGame } from './games';
import type { Resolver } from './identity';
import type { RatingParams } from './params';
import type { SideKey } from './sides';
import { clubAgeKey, firstTeams, gameWeight, heldBack, levelsOf, playedKey, sideOf } from './sides';

/** Club priors for one age group: club slug → prior club effect. */
export type Priors = ReadonlyMap<string, number>;

export interface SeasonPriors extends Readonly<Record<RatingAge, Priors>> {
  /** What each label meant at its club last season, and each number or colour at every club (RatingParams.lambdaLabel, lambdaMark). */
  readonly labels?: Priors;
  readonly marks?: Priors;
  /** Club slug → how far its championship sides are expected above what its depth says, from last season's (RatingParams.surplusCarry). */
  readonly surplus?: Priors;
}

interface Row {
  /** Parameter indexes with their coefficients (+1 side A, −1 side B; an open team's shares, §68.2), merged and nonzero. */
  idx: Int32Array;
  coef: Float64Array;
  y: number;
  /** The game's own weight (indoor or not). */
  w: number;
}

export interface Design {
  programs: string[];
  /** `${club}|${age}` → how many teams the club fielded at each event that shows depth (SideKey.showsDepth). */
  showings: Map<string, Showing[]>;
  /** SideKey.team values, when lambdaTeam is set. */
  teams: string[];
  /** SideKey.label and SideKey.mark values, when lambdaLabel and lambdaMark are set. */
  labels: string[];
  marks: string[];
  /** `${club}|${age}`; the age `open` is only a team's that no club claims. */
  clubAges: Array<{ club: string; age: GameAge }>;
  sides: SideKey[];
  rows: Row[];
  teamsOf: Map<string, Set<string>>;
  gamesOf: Map<string, number>;
  /** playedKey → the indexes of the club's games of that age (`open` too) and kind, each once (two of its teams meeting is one game of the club's). */
  clubGames: Map<string, number[]>;
  /** What each side's deviation is pulled toward because it is held back (heldBack), or 0. */
  held: number[];
  /** `${club}|${age}` → events. */
  eventsOf: Map<string, Set<string>>;
}

export function design(games: readonly RatedGame[], resolver: Resolver, p: RatingParams): Design {
  const programIndex = new Map<string, number>();
  const clubAgeIndex = new Map<string, number>();
  const sideIndex = new Map<string, number>();
  const clubAges: Design['clubAges'] = [];
  const sides: SideKey[] = [];
  const teamsOf = new Map<string, Set<string>>();
  const gamesOf = new Map<string, number>();
  const eventsOf = new Map<string, Set<string>>();
  const clubGames = new Map<string, number[]>();
  const keyed: Array<{ ab: [SideKey, SideKey]; y: number; w: number }> = [];
  const teamIndex = new Map<string, number>();
  const labelIndex = new Map<string, number>();
  const markIndex = new Map<string, number>();
  games.forEach((g, gi) => {
    const ab: [SideKey, SideKey] = [sideOf(g, g.teams[0], resolver), sideOf(g, g.teams[1], resolver)];
    ab.forEach((s, k) => {
      if (s.attached && !programIndex.has(s.club)) programIndex.set(s.club, programIndex.size);
      for (const { age } of levelsOf(s)) {
        const ca = clubAgeKey(s.club, age);
        if (!clubAgeIndex.has(ca)) {
          clubAgeIndex.set(ca, clubAgeIndex.size);
          clubAges.push({ club: s.club, age });
        }
        if (!eventsOf.has(ca)) eventsOf.set(ca, new Set());
        eventsOf.get(ca)!.add(g.event);
      }
      if (!sideIndex.has(s.side)) {
        sideIndex.set(s.side, sideIndex.size);
        sides.push(s);
        teamsOf.set(s.side, new Set());
      }
      if (p.lambdaTeam > 0 && s.team !== null && !teamIndex.has(s.team)) teamIndex.set(s.team, teamIndex.size);
      if (p.lambdaLabel > 0 && s.label !== null && !labelIndex.has(s.label)) labelIndex.set(s.label, labelIndex.size);
      if (p.lambdaMark > 0 && s.mark !== null && !markIndex.has(s.mark)) markIndex.set(s.mark, markIndex.size);
      teamsOf.get(s.side)!.add(g.teams[k]!.trim());
      gamesOf.set(s.side, (gamesOf.get(s.side) ?? 0) + 1);
      const played = playedKey(s.club, s.age, s.kind);
      if (!clubGames.has(played)) clubGames.set(played, []);
      const list = clubGames.get(played)!;
      if (list.at(-1) !== gi) list.push(gi);
    });
    const margin = g.score[0] - g.score[1];
    keyed.push({ ab, y: Math.max(-p.cap, Math.min(p.cap, margin)), w: gameWeight(g, p) });
  });
  const nP = programIndex.size;
  const nC = clubAgeIndex.size;
  const nS = sideIndex.size;
  const nT = teamIndex.size;
  const nL = labelIndex.size;
  const rows = keyed.map(({ ab, y, w }): Row => {
    const v = new Map<number, number>();
    ab.forEach((s, k) => {
      const sign = k === 0 ? 1 : -1;
      const add = (i: number, share = 1) => v.set(i, (v.get(i) ?? 0) + sign * share);
      if (s.attached) add(programIndex.get(s.club)!);
      for (const { age, share } of levelsOf(s)) add(nP + clubAgeIndex.get(clubAgeKey(s.club, age))!, share);
      add(nP + nC + sideIndex.get(s.side)!);
      if (p.lambdaTeam > 0 && s.team !== null) add(nP + nC + nS + teamIndex.get(s.team)!);
      if (p.lambdaLabel > 0 && s.label !== null) add(nP + nC + nS + nT + labelIndex.get(s.label)!);
      if (p.lambdaMark > 0 && s.mark !== null) add(nP + nC + nS + nT + nL + markIndex.get(s.mark)!);
    });
    const kept = [...v].filter(([, c]) => c !== 0);
    return { idx: Int32Array.from(kept.map(([i]) => i)), coef: Float64Array.from(kept.map(([, c]) => c)), y, w };
  });
  const showings = new Map<string, Showing[]>();
  for (const s of sides) {
    if (s.surface === null || !s.showsDepth) continue;
    const ca = clubAgeKey(s.club, s.age);
    if (!showings.has(ca)) showings.set(ca, []);
    const shown = showings.get(ca)!.find((x) => x.event === s.event);
    if (shown) shown.teams += 1;
    else showings.get(ca)!.push({ event: s.event!, surface: s.surface, teams: 1 });
  }
  const firsts = firstTeams(games, resolver);
  const held = sides.map((s) => heldBack(s, firsts, p));
  return { programs: [...programIndex.keys()], showings, teams: [...teamIndex.keys()], labels: [...labelIndex.keys()], marks: [...markIndex.keys()], clubAges, sides, rows, teamsOf, gamesOf, clubGames, held, eventsOf };
}

export const EMPTY_PRIORS: SeasonPriors = { u14: new Map(), u16: new Map(), u19: new Map() };

/** Where each kind of parameter starts in the solution: programs, club age groups, sides, named teams, labels, marks. */
export const offsets = (d: Design) => {
  const clubAge = d.programs.length;
  const side = clubAge + d.clubAges.length;
  const team = side + d.sides.length;
  const label = team + d.teams.length;
  const mark = label + d.labels.length;
  return { clubAge, side, team, label, mark, n: mark + d.marks.length };
};

/** A season's normal equations: the matrix as a product, its diagonal, each parameter's pull and what it is pulled toward. */
export interface System {
  n: number;
  apply: (x: Float64Array, out: Float64Array) => void;
  diagonal: Float64Array;
  penalty: Float64Array;
  mean: Float64Array;
  /** The right-hand side for these margins (one per row) and prior means. */
  rhs: (margins: ArrayLike<number>, means: Float64Array) => Float64Array;
}

export function system(d: Design, priors: SeasonPriors, p: RatingParams): System {
  const at = offsets(d);
  const { n } = at;
  const penalty = new Float64Array(n);
  const mean = new Float64Array(n);
  penalty.fill(p.lambdaProgram, 0, at.clubAge);
  penalty.fill(p.lambdaClub, at.clubAge, at.side);
  penalty.fill(p.lambdaSide, at.side, at.team);
  penalty.fill(p.lambdaTeam, at.team, at.label);
  penalty.fill(p.lambdaLabel, at.label, at.mark);
  penalty.fill(p.lambdaMark, at.mark);
  d.labels.forEach((l, i) => (mean[at.label + i] = priors.labels?.get(l) ?? 0));
  d.marks.forEach((m, i) => (mean[at.mark + i] = priors.marks?.get(m) ?? 0));
  d.clubAges.forEach(({ club, age }, i) => {
    mean[at.clubAge + i] = age === 'open' ? 0 : (priors[age].get(club) ?? 0);
  });
  d.sides.forEach((s, k) => {
    if (s.attached && s.event === null) mean[at.side + k] = lift(d.showings.get(clubAgeKey(s.club, s.age)), p) + (priors.surplus?.get(s.club) ?? 0);
    else mean[at.side + k] = -d.held[k]!;
  });
  // The rows end to end, so a product reads three flat arrays.
  const from = new Int32Array(d.rows.length + 1);
  d.rows.forEach((row, r) => (from[r + 1] = from[r]! + row.idx.length));
  const idx = new Int32Array(from[d.rows.length]!);
  const coef = new Float64Array(idx.length);
  const w = Float64Array.from(d.rows, (row) => row.w);
  const diagonal = new Float64Array(penalty);
  d.rows.forEach((row, r) => {
    idx.set(row.idx, from[r]!);
    coef.set(row.coef, from[r]!);
    for (let k = 0; k < row.idx.length; k++) diagonal[row.idx[k]!] += row.w * row.coef[k]! * row.coef[k]!;
  });
  const rows = d.rows.length;
  return {
    n,
    diagonal,
    penalty,
    mean,
    apply(x, out) {
      for (let i = 0; i < n; i++) out[i] = penalty[i]! * x[i]!;
      for (let r = 0; r < rows; r++) {
        const end = from[r + 1]!;
        let s = 0;
        for (let k = from[r]!; k < end; k++) s += coef[k]! * x[idx[k]!]!;
        s *= w[r]!;
        for (let k = from[r]!; k < end; k++) out[idx[k]!] += s * coef[k]!;
      }
    },
    rhs(margins, means) {
      const b = new Float64Array(n);
      for (let i = 0; i < n; i++) b[i] = penalty[i]! * means[i]!;
      for (let r = 0; r < rows; r++) for (let k = from[r]!; k < from[r + 1]!; k++) b[idx[k]!] += w[r]! * coef[k]! * margins[r]!;
      return b;
    },
  };
}

export const marginsOf = (d: Design) => Float64Array.from(d.rows, (row) => row.y);
