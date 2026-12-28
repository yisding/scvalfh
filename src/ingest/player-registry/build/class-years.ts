/**
 * Graduation years: what a grade in a season implies, and which year a player's sources agree on.
 *
 * Class years are how the build tells two people of one name apart. A year apart is one player (rosters carry last year's
 * grades over); two or more apart is two.
 */

import type { Observation, Stint } from '../registry-schema';
import { latestFirst } from './keys';

/** The graduation year of a player in `grade` during `season`: in "26-27" a senior is class of 2027. */
export function classOfFor(season: string, grade: number): number {
  const m = /^(\d{2})-(\d{2})$/.exec(season);
  if (!m) throw new Error(`registry: cannot read season "${season}"`);
  return 2000 + Number(m[2]) + (12 - grade);
}

/** The class years a set of rows implies, rejected statements left out. */
export function classYearsOfRows(rows: ReadonlyArray<{ season: string; observations: readonly Observation[] }>): Set<number> {
  const out = new Set<number>();
  for (const row of rows) {
    for (const o of row.observations) {
      if (o.rejected === true) continue;
      if (o.grade !== undefined) out.add(classOfFor(row.season, o.grade));
      if (o.classOf !== undefined) out.add(o.classOf);
    }
  }
  return out;
}

/**
 * The widest gap between two sets of class years; 0 when either gives none. Widest, not narrowest: three careers a year
 * apart each are not one player spanning three classes.
 */
export function classGap(a: ReadonlySet<number>, b: ReadonlySet<number>): number {
  let gap = 0;
  for (const x of a) for (const y of b) gap = Math.max(gap, Math.abs(x - y));
  return gap;
}

/** Class years further apart than this are two people's. */
export const MAX_CLASS_GAP = 1;

/** One statement that implies a class year. */
export interface ClassClaim {
  classOf: number;
  rejected: boolean;
  stint: Stint;
  o: Observation;
}

/** Every class year a player's observations imply, latest season first, varsity before JV. */
export function classClaims(stints: readonly Stint[]): ClassClaim[] {
  const claims: ClassClaim[] = [];
  for (const stint of [...stints].sort(latestFirst)) {
    for (const o of stint.observations) {
      const rejected = o.rejected === true;
      if (o.grade !== undefined) claims.push({ classOf: classOfFor(stint.season, o.grade), rejected, stint, o });
      if (o.classOf !== undefined) claims.push({ classOf: o.classOf, rejected, stint, o });
    }
  }
  return claims;
}

/**
 * The graduation year most of a player's sources agree on. Each (season, sport, source) counts once, so a roster page and
 * its overlay are two voices and two rows of one page are one. A tie goes to the latest season's best source. One stale
 * roster (a coach who copied last year's grades into this year's rows) is thus outvoted by last year's stat sheet and
 * all-league list.
 */
export function resolveClassOf(claims: readonly ClassClaim[]): number | null {
  const accepted = claims.filter((c) => !c.rejected);
  const voices = new Map<number, Set<string>>();
  for (const c of accepted) {
    const who = `${c.stint.season} ${c.stint.sport} ${c.o.src} ${c.o.kind ?? ''}`;
    voices.set(c.classOf, (voices.get(c.classOf) ?? new Set()).add(who));
  }
  const support = (classOf: number) => (voices.get(classOf) as Set<string>).size;
  let best: number | null = null;
  for (const c of accepted) if (best === null || support(c.classOf) > support(best)) best = c.classOf;
  return best;
}
