/**
 * Made-up rows for the player registry's tests, and the builds made of them. A row is field hockey, 26-27, team
 * "alpha", varsity unless a test says otherwise, so what a test spells out is what it is about.
 */

import { nameKey } from '../../src/domain/names/name-compare';
import { buildRegistry } from '../../src/ingest/player-registry/build/build-registry';
import { isShortName } from '../../src/ingest/player-registry/build/name-rules';
import type { BuildInput, Sighting } from '../../src/ingest/player-registry/build/sightings';
import type { Observation, Player, PlayerIdentity, PlayersFile } from '../../src/ingest/player-registry/registry-schema';

export const NO_IDENTITY: PlayerIdentity = { notes: [], sameAs: [], rowSplits: [], distinct: [], notSame: [], names: [] };

/** A MaxPreps roster row. */
export function row(over: Partial<Sighting> & { name: string; obs?: Partial<Observation> }): Sighting {
  const { name, obs, ...rest } = over;
  const [firstName, ...last] = name.split(' ');
  return {
    sport: 'field-hockey',
    season: '26-27',
    team: 'alpha',
    level: 'varsity',
    careerIds: [],
    nameKeys: [nameKey(name)],
    firstName,
    lastName: last.join(' ') || null,
    observations: [{ src: rest.level === 'jv' ? 'maxpreps-jv-roster' : 'maxpreps-roster', name, ...obs }],
    ...rest,
  };
}

/** A row of a school's own JV list: a name, and no id. */
export const jv = (name: string, obs: Partial<Observation> = {}, over: Partial<Sighting> = {}): Sighting =>
  row({ name, level: 'jv', observations: [{ src: 'school-jv-roster', name, ...obs }], ...over });

/** A line of a MaxPreps stat sheet, which is filed under varsity whatever squad the player is on. */
export const stat = (name: string, careerId: string, over: Partial<Sighting> = {}, obs: Partial<Observation> = {}): Sighting => ({
  ...row({ name, careerIds: [careerId], ...over }),
  softLevel: true,
  nameKeys: isShortName(name) ? [] : [nameKey(name)],
  observations: [{ src: 'maxpreps-stats', name, ...obs }],
});

/** The registry of these rows, every pair they are of built in full. */
export function build(sightings: Sighting[], over: Partial<BuildInput> = {}): PlayersFile {
  const pairs = new Map(sightings.map((s) => [`${s.sport} ${s.season}`, { sport: s.sport, season: s.season }]));
  return buildRegistry({ previous: null, identity: NO_IDENTITY, built: [...pairs.values()], sightings, builtBy: 'test', ...over });
}

/** The same rows built `times` more, each build on the one before. */
export function rebuilt(sightings: Sighting[], times = 3, over: Partial<BuildInput> = {}): PlayersFile[] {
  const out = [build(sightings, over)];
  for (let i = 0; i < times; i += 1) out.push(build(sightings, { ...over, previous: out[out.length - 1] }));
  return out;
}

export const named = (file: PlayersFile, name: string): Player[] => file.players.filter((p) => p.names.includes(name));

/** `items` in four orders. */
export const shuffles = <T,>(items: T[]): T[][] => [items, [...items].reverse(), [...items.slice(1), items[0]], [...items.slice(2), ...items.slice(0, 2)]];
