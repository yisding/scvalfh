/**
 * One stint (a player on one team in one season of one sport at one level) from the statements filed under it.
 *
 * The statements are ordered by source (OBSERVATION_SOURCES, the level's own MaxPreps page first), and each field is the
 * first one's that states it. Every other statement that says something else is a conflict. A statement the overlay
 * recorded as rejected never decides anything.
 */

import type { SportId } from '../../../catalog/sports/current';
import { OBSERVATION_SOURCES, type ObservationSource } from '../../../domain/names/observation-sources';
import type { Observation, PlayerLevel, Stint, StintConflict } from '../registry-schema';

export interface StintPlace {
  season: string;
  sport: SportId;
  team: string;
  level: PlayerLevel;
}

export function resolveStint(place: StintPlace, statements: readonly Observation[]): Stint {
  const observations = inPrecedence(withoutRepeats(statements), place.level);
  const deciding = observations.filter((o) => o.rejected !== true);
  const grade = deciding.find((o) => o.grade !== undefined)?.grade ?? null;
  const jersey = deciding.find((o) => o.jersey !== undefined)?.jersey ?? null;
  const positions = deciding.find((o) => o.positions !== undefined)?.positions ?? [];
  const height = deciding.find((o) => o.height !== undefined)?.height ?? null;
  return {
    ...place,
    name: nameOfStint(place, observations),
    grade,
    jersey,
    positions: [...positions],
    height,
    captain: observations.some((o) => o.captain === true),
    observations,
    conflicts: conflictsWith({ grade, jersey, positions, height }, observations),
  };
}

function withoutRepeats(observations: readonly Observation[]): Observation[] {
  const seen = new Set<string>();
  return observations.filter((o) => {
    const k = JSON.stringify(o, Object.keys(o).sort());
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const SOURCE_RANK = new Map<ObservationSource, number>(OBSERVATION_SOURCES.map((s, i) => [s, i]));

/** The statements in the order a stint's fields are read: the level's own MaxPreps page first. */
function inPrecedence(observations: readonly Observation[], level: PlayerLevel): Observation[] {
  const rank = (o: Observation) => {
    if ((level === 'jv' && o.src === 'maxpreps-jv-roster') || (level === 'freshman' && o.src === 'maxpreps-freshman-roster')) return -1;
    return SOURCE_RANK.get(o.src) ?? OBSERVATION_SOURCES.length;
  };
  return observations
    .map((o, i) => ({ o, i }))
    .sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i)
    .map((x) => x.o);
}

/** A stat sheet's name is rebuilt or abbreviated, so any other source's spelling is read first. */
function nameOfStint(place: StintPlace, observations: readonly Observation[]): string {
  const onSheet = (o: Observation) => o.src === 'maxpreps-stats';
  const name = [...observations.filter((o) => !onSheet(o)), ...observations.filter(onSheet)].find((o) => o.name !== undefined)?.name;
  if (name === undefined) {
    throw new Error(`registry: a stint of ${place.team} (${place.sport} ${place.season} ${place.level}) has no named observation`);
  }
  return name;
}

/** Every statement that differs from what the stint shows, each said once. */
function conflictsWith(shown: Pick<Stint, 'grade' | 'jersey' | 'positions' | 'height'>, observations: readonly Observation[]): StintConflict[] {
  const conflicts: StintConflict[] = [];
  const seen = new Set<string>();
  const add = (field: StintConflict['field'], kept: string | null, other: string, o: Observation) => {
    const c: StintConflict = { field, kept, other, src: o.src, ...(o.kind ? { kind: o.kind } : {}), ...(o.url ? { url: o.url } : {}) };
    const k = JSON.stringify(c);
    if (seen.has(k)) return;
    seen.add(k);
    conflicts.push(c);
  };
  const { grade, jersey, positions, height } = shown;
  for (const o of observations) {
    if (o.grade !== undefined && o.grade !== grade) add('grade', grade === null ? null : String(grade), String(o.grade), o);
    if (o.jersey !== undefined && o.jersey !== jersey) add('jersey', jersey, o.jersey, o);
    if (o.height !== undefined && o.height !== height) add('height', height, o.height, o);
    if (o.positions === undefined) continue;
    // A rejected statement is a conflict whenever it is not word for word what the stint shows.
    const differs = o.rejected === true ? o.positions.join(', ') !== positions.join(', ') : positionsDisagree(o.positions, positions);
    if (differs) add('positions', positions.length ? positions.join(', ') : null, o.positions.join(', '), o);
  }
  return conflicts;
}

/** What a position word means, by what it contains: the first match wins. */
const POSITION_RULES: ReadonlyArray<[RegExp, string]> = [
  [/keep|goal|^gk$|^g$|guard|^pg$|^sg$/, 'G'],
  [/mid|^m$|^mf$|^cm$|^dm$|^am$|^cam$|^cdm$/, 'M'],
  [/def|back|sweep|^d$|^cb$|^lb$|^rb$|^fb$/, 'D'],
  [/forw|attack|strik|wing|^f$|^st$|^cf$|^sf$|^pf$|^lw$|^rw$|^w$|^a$/, 'F'],
  [/^cent(er|re)$|^c$/, 'C'],
];

/** "Midfield/Defense" → {M, D}; "F, M" → {F, M}: what two sources' position words are compared as. */
export function positionCodes(positions: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const p of positions) {
    for (const part of p.split(/[/,&]|\bor\b|\band\b/i)) {
      const w = part.trim().toLowerCase();
      if (!w) continue;
      out.add(POSITION_RULES.find(([rule]) => rule.test(w))?.[1] ?? w.toUpperCase());
    }
  }
  return out;
}

/** Two lists disagree only when they share nothing once "Midfield" and "M" are read as the same thing. */
function positionsDisagree(a: readonly string[], b: readonly string[]): boolean {
  const x = positionCodes(a);
  const y = positionCodes(b);
  if (x.size === 0 || y.size === 0) return false;
  return ![...x].some((c) => y.has(c));
}
