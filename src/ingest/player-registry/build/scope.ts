/**
 * What this build rebuilds: the (sport, season) pairs whose source files were read.
 *
 * Every stint of a pair read in full comes from the sightings alone. A pair that is only topped up replaces the
 * statements of the sources named and keeps the rest. Every other stint is carried forward from the previous registry
 * untouched, which is how a season survives its files being overwritten by the next one: the registry is built before
 * the rollover, and keeps the season after it.
 */

import type { ObservationSource } from '../../../domain/names/observation-sources';
import { pairKey } from './keys';
import type { BuildInput, Sighting } from './sightings';

export interface BuildScope {
  /** Whether the pair is part of this build, in full or topped up. */
  includes(sport: string, season: string): boolean;
  /** Whether every source of the pair was read. */
  inFull(sport: string, season: string): boolean;
  /** The sources read afresh for a pair that is only topped up; undefined for any other pair. */
  toppedUpFrom(sport: string, season: string): ReadonlySet<ObservationSource> | undefined;
}

/** The scope of one build, checked: a pair is listed once, and no sighting says anything outside it. */
export function buildScope(built: BuildInput['built'], sightings: readonly Sighting[]): BuildScope {
  const pairs = new Set(built.map((b) => pairKey(b.sport, b.season)));
  if (pairs.size !== built.length) throw new Error('registry: a (sport, season) pair is listed twice under built');
  const toppedUp = new Map(built.flatMap((b) => (b.sources ? [[pairKey(b.sport, b.season), new Set(b.sources)] as const] : [])));

  for (const s of sightings) {
    const pair = pairKey(s.sport, s.season);
    if (!pairs.has(pair)) throw new Error(`registry: a sighting is for ${s.sport} ${s.season}, which is not one of the pairs being built`);
    const only = toppedUp.get(pair);
    const stray = only ? s.observations.find((o) => !only.has(o.src)) : undefined;
    if (stray) throw new Error(`registry: ${s.sport} ${s.season} is only topped up, but a sighting carries a ${stray.src} observation`);
  }

  return {
    includes: (sport, season) => pairs.has(pairKey(sport, season)),
    inFull: (sport, season) => pairs.has(pairKey(sport, season)) && !toppedUp.has(pairKey(sport, season)),
    toppedUpFrom: (sport, season) => toppedUp.get(pairKey(sport, season)),
  };
}
