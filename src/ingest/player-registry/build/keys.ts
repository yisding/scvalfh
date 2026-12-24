/**
 * The keys the registry build files things under and the orders it sorts them in. Every phase takes them from here, so
 * that two phases cannot disagree on what one stint, one statement or one team is.
 */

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
