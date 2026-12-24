/**
 * Rules 2 and 3: what one name on one team joins.
 *
 *   2. Two careers on one team in one sport that share a name are one player when their class years do not contradict (the
 *      same year, a year apart, or one side giving none): MaxPreps keeps some players under two career records. They are
 *      joined, and listed for review. A pair whose class years are two or more apart, or that `distinct` names, stays two.
 *   3. A row with no id (a school's own JV list, an all-league list) is matched by its name, and only inside its own team
 *      and sport: to the one player of that team with that name, when the class years do not contradict. No match makes a
 *      player known by name alone; two possible matches make one too, and a review item. `sameAs` settles what a rule
 *      cannot.
 *
 * Nothing is ever joined on a nickname or a near spelling: those are only suggested (look-alikes.ts).
 */

import type { ReviewItem } from '../registry-schema';
import { classGap, classYearsOfRows } from './class-years';
import type { Clusters } from './clusters';
import type { AreDistinct } from './decisions';
import { byText, teamKey } from './keys';
import { spellingOf } from './name-rules';
import type { Row } from './rows';
import type { PendingReview } from './split-careers';

/** Class years further apart than this are two people's. */
const MAX_CLASS_GAP = 1;

export function linkNames(rows: readonly Row[], clusters: Clusters, areDistinct: AreDistinct): PendingReview[] {
  const reviews: PendingReview[] = [];
  for (const indices of rowsByTeamAndName(rows)) {
    const name = new NameOnTeam(rows, clusters, indices);
    joinCareers(name, areDistinct, reviews);
    joinRowsWithoutId(name, reviews);
    joinTheRest(name, reviews);
  }
  return reviews;
}

/** The rows of each name on each team, one list a name, in the order of team and name. */
function rowsByTeamAndName(rows: readonly Row[]): number[][] {
  const out = new Map<string, number[]>();
  rows.forEach((s, i) => {
    for (const k of s.nameKeys) {
      const key = `${teamKey(s)} ${k}`;
      const indices = out.get(key);
      if (indices) indices.push(i);
      else out.set(key, [i]);
    }
  });
  return [...out].sort(([a], [b]) => byText(a, b)).map(([, indices]) => indices);
}

/** The rows that carry one name on one team, and the players they belong to so far. Any row of a player stands for her. */
class NameOnTeam {
  constructor(
    readonly rows: readonly Row[],
    readonly clusters: Clusters,
    readonly indices: readonly number[],
  ) {}

  private playerRows(i: number): Row[] {
    return this.clusters.membersOf(i).map((j) => this.rows[j]);
  }

  hasCareer(i: number): boolean {
    return this.playerRows(i).some((s) => s.careerIds.length > 0);
  }

  careersOf(i: number): string[] {
    return [...new Set(this.playerRows(i).flatMap((s) => s.careerIds))].sort();
  }

  classYearsOf(i: number): Set<number> {
    return classYearsOfRows(this.playerRows(i));
  }

  /** The players of this name with a career id, each by its cluster's root. */
  playersWithCareer(): number[] {
    return [...new Set(this.indices.map((i) => this.clusters.find(i)))].filter((root) => this.hasCareer(root)).sort((a, b) => a - b);
  }

  spelling(i: number): string {
    return spellingOf(this.rows[i]);
  }

  review(kind: ReviewItem['kind'], about: { names: string[]; rows: number[] }, note: string): PendingReview {
    const { sport, team } = this.rows[this.indices[0]];
    return { kind, sport, team, ...about, note };
  }
}

/** Two careers under one name on one team: each joins the first earlier one it does not contradict. */
function joinCareers(name: NameOnTeam, areDistinct: AreDistinct, reviews: PendingReview[]): void {
  const { clusters } = name;
  const settled: number[] = [];
  for (const start of name.playersWithCareer()) {
    if (settled.some((r) => clusters.find(r) === clusters.find(start))) continue;
    const joined = settled.some((earlier) => {
      const [a, b] = [name.careersOf(earlier), name.careersOf(start)];
      if (a.some((x) => b.some((y) => areDistinct(x, y)))) return false;
      const gap = classGap(name.classYearsOf(earlier), name.classYearsOf(start));
      const merged = gap <= MAX_CLASS_GAP;
      reviews.push(
        name.review(
          'same-name-two-careers',
          { names: [...new Set([name.spelling(earlier), name.spelling(start)])], rows: [earlier, start] },
          merged
            ? `MaxPreps careers ${a.join(', ')} and ${b.join(', ')} are listed under one name on this team (one of the spellings may be the overlay's) and their class years do not contradict: treated as one player.`
            : `MaxPreps careers ${a.join(', ')} and ${b.join(', ')} are listed under one name on this team, but their class years are ${gap} apart: kept as two players.`,
        ),
      );
      if (merged) clusters.union(earlier, start);
      return merged;
    });
    if (!joined) settled.push(start);
  }
}

/** Each row with no id goes to the one player of this name it does not contradict, or says why it went to none. */
function joinRowsWithoutId(name: NameOnTeam, reviews: PendingReview[]): void {
  const { rows, clusters, indices } = name;
  for (const i of indices.filter((r) => !name.hasCareer(r))) {
    if (name.hasCareer(i)) continue;
    const own = name.classYearsOf(i);
    const players = name.playersWithCareer();
    // A row a person tied to this name is not held to the class years.
    const fits = rows[i].curated ? players : players.filter((r) => classGap(name.classYearsOf(r), own) <= MAX_CLASS_GAP);
    if (fits.length === 1) {
      clusters.union(fits[0], i);
      continue;
    }
    const row = `A ${rows[i].observations[0].src} row of ${rows[i].season} with this name`;
    if (players.length === 1) {
      reviews.push(
        name.review(
          'name-class-mismatch',
          { names: [name.spelling(i)], rows: [i, players[0]] },
          `${row} gives a class year two or more years from this team's player of the same name: kept apart.`,
        ),
      );
    } else if (players.length > 1) {
      reviews.push(
        name.review(
          'name-ambiguous',
          { names: [name.spelling(i)], rows: [i, ...players] },
          `${row} fits ${fits.length} of this team's ${players.length} players of that name: not joined to any.`,
        ),
      );
    }
  }
}

/** What is left under this name with no id is one player known by name. */
function joinTheRest(name: NameOnTeam, reviews: PendingReview[]): void {
  const [first, ...others] = name.indices.filter((i) => !name.hasCareer(i));
  if (others.length === 0) return;
  for (const i of others) name.clusters.union(first, i);
  const years = [...name.classYearsOf(first)];
  if (years.length === 0) return;
  const [low, high] = [Math.min(...years), Math.max(...years)];
  if (high - low <= MAX_CLASS_GAP) return;
  reviews.push(
    name.review(
      'name-class-mismatch',
      { names: [name.spelling(first)], rows: [first] },
      `Rows with this name and no id give class years ${low} to ${high}: filed as one player known by name, who may be two.`,
    ),
  );
}
