/**
 * The keys the registry build files things under, the orders it sorts them in, how an id is made of a key, and which
 * sources list a squad. Every phase takes them from here, so that two phases cannot disagree on what one stint, one
 * statement or one team is.
 */

import { createHash } from 'node:crypto';

import type { ObservationSource } from '../../../domain/names/observation-sources';
import { PLAYER_LEVELS, identifierKey, type Observation, type PlayerIdentifier, type PlayerLevel, type Stint } from '../registry-schema';

/** One season of one sport: what a build reads in full, tops up, or leaves alone (scope.ts). */
export const pairKey = (sport: string, season: string) => `${sport} ${season}`;

export const teamKey = (s: { sport: string; team: string }) => `${s.sport} ${s.team}`;

export const stintKey = (s: { season: string; sport: string; team: string; level: string }) => `${s.season} ${s.sport} ${s.team} ${s.level}`;

/**
 * What an observation says, as one string: the same statement in two builds is the same string. A source's last name
 * (`lastName`) is left out: it only splits the name the observation already gives, and a registry built before it was
 * recorded does not have it. The keys are put in one order: a committed file's are sorted, a fresh row's are not.
 */
const said = (o: Observation) => JSON.stringify(o, Object.keys(o).filter((k) => k !== 'lastName').sort());

/** One statement in one stint. */
export const statementKey = (s: Stint, o: Observation) => `${stintKey(s)} ${said(o)}`;

/**
 * Whether a statement is a source's own row. The overlay's is about a row: it can be word for word what the overlay says of
 * a teammate, and it follows its person to another row (../overlay-join.ts), so it never says that a row is still there.
 */
export const isRow = (o: Observation) => o.src !== 'enrichment';

/**
 * The player id a key founds: `p` and ten hex digits of the key's SHA-256. `n` above 0 gives the next id to try, for a
 * key whose own is taken.
 */
export const hashId = (key: string, n: number): string =>
  `p${createHash('sha256').update(n === 0 ? key : `${key}#${n}`).digest('hex').slice(0, 10)}`;

/**
 * The sources that list a squad: MaxPreps' roster page and the school's own list, each at each level, and a list this
 * site put together.
 */
export const SQUAD_LIST_SOURCES: ReadonlySet<ObservationSource> = new Set([
  'maxpreps-roster',
  'maxpreps-jv-roster',
  'maxpreps-freshman-roster',
  'school-roster',
  'school-jv-roster',
  'school-freshman-roster',
  'assembled-roster',
]);

export const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Varsity before JV before the freshman team. */
export const byLevel = (a: PlayerLevel, b: PlayerLevel) => PLAYER_LEVELS.indexOf(a) - PLAYER_LEVELS.indexOf(b);

/** The order a player's stints are asked in: the latest season first, varsity before JV. */
export const latestFirst = (a: Stint, b: Stint) =>
  byText(b.season, a.season) || byLevel(a.level, b.level) || byText(a.sport, b.sport) || byText(a.team, b.team);

/** Career ids first, then names: the order a player's identifiers are listed in, and the first founds her id. */
export function byIdentifier(a: PlayerIdentifier, b: PlayerIdentifier): number {
  if (a.kind !== b.kind) return a.kind === 'maxpreps-career' ? -1 : 1;
  return byText(identifierKey(a), identifierKey(b));
}
