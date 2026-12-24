/**
 * One draft for each player the rows make: what she is known by, and her stints. The later phases give it an id
 * (assign-ids.ts), add what no row says any more (remember-gone.ts) and her own pages (recruiting-pages.ts), and
 * player-records.ts turns it into the record the file holds.
 */

import type { ObservationSource } from '../../../domain/names/observation-sources';
import { PLAYER_LEVELS, identifierKey, type Observation, type PlayerIdentifier, type PlayerLevel, type Stint } from '../registry-schema';
import type { Clusters } from './clusters';
import { byIdentifier, pairKey } from './keys';
import { fullNames, spellingOf } from './name-rules';
import type { Row } from './rows';
import { resolveStint, type StintPlace } from './stints';

export interface Draft {
  /** The root of her rows' cluster; null for a player no row speaks for any more. */
  root: number | null;
  identifiers: PlayerIdentifier[];
  /** The identifiers' keys: what the player is known by. */
  primary: string[];
  /** Every other key its rows answer or answered to: only for keeping an id. */
  secondary: string[];
  /** Every full spelling its rows carry. */
  spellings: string[];
  stints: Stint[];
}

/** Every player the rows make, in the order of their first identifiers. */
export function draftPlayers(rows: readonly Row[], clusters: Clusters): Draft[] {
  return clusters
    .all()
    .map(([root, indices]) => draftOf(root, indices.map((i) => rows[i])))
    .sort((a, b) => byIdentifier(a.identifiers[0], b.identifiers[0]));
}

function draftOf(root: number, rows: readonly Row[]): Draft {
  const { identifiers, everyName } = identifiersOf(rows);
  const primary = identifiers.map(identifierKey);
  return {
    root,
    identifiers,
    primary,
    secondary: [...new Set([...everyName, ...rows.flatMap((s) => s.formerKeys)])].filter((k) => !primary.includes(k)).sort(),
    spellings: [...new Set(rows.flatMap(fullNames))],
    stints: stintsOf(rows),
  };
}

/** What a player is known by: her career ids, or, with none, each name on each team; and the key of every name she has. */
function identifiersOf(rows: readonly Row[]): { identifiers: PlayerIdentifier[]; everyName: ReadonlySet<string> } {
  const careerIds = [...new Set(rows.flatMap((s) => s.careerIds))].sort();
  const profileOf = (id: string) => rows.flatMap((s) => s.careerProfileIds?.[id] || []).sort()[0] ?? null;
  const careers = careerIds.map((careerId): PlayerIdentifier => ({ kind: 'maxpreps-career', careerId, careerProfileId: profileOf(careerId) }));
  const names = new Map<string, PlayerIdentifier>();
  for (const { sport, team, nameKeys } of rows) {
    for (const name of nameKeys) {
      const id: PlayerIdentifier = { kind: 'name', sport, team, name };
      names.set(identifierKey(id), id);
    }
  }
  const identifiers = careers.length > 0 ? careers : [...names.values()].sort(byIdentifier);
  if (identifiers.length === 0) {
    throw new Error(`registry: ${spellingOf(rows[0])} (${rows[0].team}) has neither a career id nor a name to be known by`);
  }
  return { identifiers, everyName: new Set(names.keys()) };
}

const ROSTER_SOURCES: ReadonlySet<ObservationSource> = new Set([
  'maxpreps-roster',
  'maxpreps-jv-roster',
  'maxpreps-freshman-roster',
  'school-roster',
  'school-jv-roster',
  'school-freshman-roster',
  'assembled-roster',
]);

/** Her rows, filed by season, sport, team and level, one stint each. */
function stintsOf(rows: readonly Row[]): Stint[] {
  const levelOf = squadLevel(rows);
  const filed = new Map<string, { place: StintPlace; observations: Observation[]; gone: boolean }>();
  for (const s of rows) {
    const place = { season: s.season, sport: s.sport, team: s.team, level: levelOf(s) };
    const k = `${place.season} ${place.sport} ${place.team} ${PLAYER_LEVELS.indexOf(place.level)}`;
    const entry = filed.get(k) ?? { place, observations: [], gone: true };
    entry.observations.push(...s.observations);
    // A stint stays `gone` only while nothing but its own carried row speaks for it.
    entry.gone = entry.gone && s.gone === true;
    filed.set(k, entry);
  }
  return [...filed.keys()].sort().map((k): Stint => {
    const { place, observations, gone } = filed.get(k) as { place: StintPlace; observations: Observation[]; gone: boolean };
    return { ...resolveStint(place, observations), ...(gone ? { gone: true as const } : {}) };
  });
}

/**
 * The level a row counts at. A soft level (a stat sheet is filed under varsity) gives way to the squad a roster lists the
 * player on that team that season: the highest one, when her own level's roster does not.
 */
function squadLevel(rows: readonly Row[]): (s: Row) => PlayerLevel {
  const key = (s: Row, level: PlayerLevel) => `${pairKey(s.sport, s.season)} ${s.team} ${level}`;
  const listed = new Set(rows.filter((s) => !s.softLevel && s.observations.some((o) => ROSTER_SOURCES.has(o.src))).map((s) => key(s, s.level)));
  return (s) => {
    if (!s.softLevel || listed.has(key(s, s.level))) return s.level;
    return PLAYER_LEVELS.find((level) => listed.has(key(s, level))) ?? s.level;
  };
}
