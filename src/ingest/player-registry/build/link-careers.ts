/**
 * Which rows are one player, by everything but a name: a career id they share, what a person has decided, and the player
 * they were in the previous registry. link-names.ts then joins the rows that have only a name.
 */

import { nameKey } from '../../../domain/names/name-compare';
import type { Player } from '../registry-schema';
import { Clusters } from './clusters';
import { sameTeam, type ReportDrift, type SameAs } from './decisions';
import type { Row } from './rows';

export function linkCareers(
  rows: readonly Row[],
  strangers: ReadonlyArray<readonly number[]>,
  sameAs: readonly SameAs[],
  previous: readonly Player[],
  drift: ReportDrift,
): Clusters {
  const clusters = new Clusters(rows.length);
  const firstWithCareer = joinCareers(rows, clusters);
  // The rows taken off an id (split-careers.ts) stay together, person by person.
  for (const person of strangers) for (const i of person.slice(1)) clusters.union(person[0], i);
  joinDecided(rows, sameAs, firstWithCareer, clusters, drift);
  joinNameOnlyPlayers(rows, previous, clusters);
  return clusters;
}

/** Joins every row of a career id; returns the first row of each. */
function joinCareers(rows: readonly Row[], clusters: Clusters): Map<string, number> {
  const firstWithCareer = new Map<string, number>();
  rows.forEach((s, i) => {
    for (const id of s.careerIds) {
      const first = firstWithCareer.get(id);
      if (first === undefined) firstWithCareer.set(id, i);
      else clusters.union(first, i);
    }
  });
  return firstWithCareer;
}

/**
 * What a person decided about a name whose rows have a career of their own (a player under a new id this year, whose
 * nickname was on last year's sheet): the two records are joined whole. A player who changed schools is the same: a name
 * on one school's lists tied to a career or a name at another.
 */
function joinDecided(rows: readonly Row[], sameAs: readonly SameAs[], firstWithCareer: ReadonlyMap<string, number>, clusters: Clusters, drift: ReportDrift): void {
  const listedAs = (name: string, sport: string, team: string) =>
    rows.flatMap((s, i) => (s.sport === sport && s.team === team && s.nameKeys.includes(nameKey(name)) ? [i] : []));
  for (const e of sameAs) {
    const to = e.careerId !== undefined ? firstWithCareer.get(e.careerId) : listedAs(e.isName as string, e.isSport ?? e.sport, e.isTeam ?? e.team)[0];
    if (to === undefined) {
      // A name on another school's lists that no source lists (a careerId no source lists was left out by rows.ts).
      if (e.isName !== undefined && !sameTeam(e)) {
        drift('sameAs', e, e.name, `sameAs ties this name to "${e.isName}" on ${e.isSport ?? e.sport} ${e.isTeam}'s lists, which no source lists`);
      }
      continue;
    }
    for (const i of listedAs(e.name, e.sport, e.team)) clusters.union(to, i);
  }
}

/** A previous player known by name alone stays one player, whatever teams her stints were on. */
function joinNameOnlyPlayers(rows: readonly Row[], previous: readonly Player[], clusters: Clusters): void {
  const nameOnly = new Set(previous.filter((p) => p.identifiers.every((i) => i.kind === 'name')).map((p) => p.id));
  const firstOfPrev = new Map<string, number>();
  rows.forEach((s, i) => {
    if (s.prev === undefined || !nameOnly.has(s.prev) || s.careerIds.length > 0) return;
    const first = firstOfPrev.get(s.prev);
    if (first === undefined) firstOfPrev.set(s.prev, i);
    else clusters.union(first, i);
  });
}
