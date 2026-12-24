/**
 * What the registry build is handed: one sighting for each row of each source (../registry-sources.ts turns the data files
 * into them), the people's recruiting pages, the curation file and the registry before.
 */

import type { ObservationSource } from '../../../domain/names/observation-sources';
import type { SportId } from '../../../catalog/sports/current';
import type { Observation, PlayerIdentity, PlayerLevel, PlayersFile } from '../registry-schema';

/** One row of one source: who it says it is, and what it says. */
export interface Sighting {
  sport: SportId;
  season: string;
  team: string;
  level: PlayerLevel;
  /** True when `level` is only where the source is filed (a stat sheet is a varsity sheet). */
  softLevel?: boolean;
  /** The MaxPreps career ids the row carries; empty for a row known by name alone. */
  careerIds: string[];
  /** careerId → MaxPreps' GUID for the same career, where the row gives it. */
  careerProfileIds?: Record<string, string>;
  /** `nameKey`s the row can be matched by. Empty when its only name is a short one. */
  nameKeys: string[];
  /** The roster's own name parts (kept for callers; the resolver reads the observations' names). */
  firstName?: string | null;
  lastName?: string | null;
  observations: Observation[];
}

/** A person's recruiting pages, as data/player-accounts.json files them: under an id of the previous registry. */
export interface AccountsInput {
  playerId: string;
  accounts: ReadonlyArray<{ platform: string; url: string; sports?: readonly string[]; classOf: number | null }>;
}

export interface BuildInput {
  previous: PlayersFile | null;
  identity: PlayerIdentity;
  /** Each person's recruiting pages, by the id the previous registry gave her, or a former one (recruiting-pages.ts). */
  accounts?: readonly AccountsInput[];
  /**
   * The (sport, season) pairs `sightings` covers: in full, or, with `sources`, only for those
   * sources (every other observation of the pair is carried forward from `previous`).
   */
  built: ReadonlyArray<{ sport: SportId; season: string; sources?: ObservationSource[] }>;
  sightings: readonly Sighting[];
  builtBy: string;
}
