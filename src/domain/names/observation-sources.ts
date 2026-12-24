/**
 * Where a statement about a player was read. Its own module because two files name these sources: the player
 * registry (data/players.json, internal: src/ingest/player-registry/registry-schema.ts) and the rosters built from it
 * that the pages read (data/<sport>/team-rosters.json, src/domain/players/team-rosters-schema.ts), and nothing a page
 * loads may reach the registry's modules (tests/architecture/registry-internal.test.ts).
 */

/** Where an observation was read. The order is the precedence a stint's fields are resolved by. */
export const OBSERVATION_SOURCES = [
  /** the school's MaxPreps varsity roster page (data/field-hockey/rosters.json) */
  'maxpreps-roster',
  /** the school's MaxPreps JV roster page (data/field-hockey/jv-rosters.json) */
  'maxpreps-jv-roster',
  /** the school's MaxPreps freshman roster page (data/<sport>/freshman-rosters.json) */
  'maxpreps-freshman-roster',
  /** another public source, recorded in data/field-hockey/rosters-enrichment.json; `kind` and `url` say which */
  'enrichment',
  /**
   * the school's own varsity list, for a team MaxPreps lists nobody for (data/<sport>/rosters-enrichment.json
   * otherRosters `listed`: Marina's and Newport Harbor's field hockey sites); `url` is the page
   */
  'school-roster',
  /** the school's own JV list (data/field-hockey/jv-rosters-school-sites.json) */
  'school-jv-roster',
  /** the school's own freshman list (data/<sport>/freshman-rosters-school-sites.json) */
  'school-freshman-roster',
  /**
   * a varsity list this site put together from several pages where neither the school nor MaxPreps lists the team
   * (data/<sport>/rosters-enrichment.json otherRosters `listed` with `assembledHere`: Sacred Heart Prep's and Aptos'
   * girls soccer, 2026-12-19, and nine more teams' of soccer and field hockey since); `url` is the page that places
   * the player, and it states the player's name and nothing else
   */
  'assembled-roster',
  /**
   * the team's MaxPreps season stat sheet (data/field-hockey/player-stats.json, data/field-hockey/prior-players.json)
   */
  'maxpreps-stats',
  /** a league's all-league list (data/history-<season>.json) */
  'all-league',
  /**
   * a club's league roster in the kept copy (data/volleyball/club-rosters.json): a name and a jersey number on one
   * club team, for a person on no school's list (src/ingest/player-registry/club-people.ts). It lists no school squad,
   * so it decides nothing on a school stint and is never one of the roster sources a school's lists are read from.
   */
  'club-roster',
  /** the player's own recruiting page: states a class year, nothing else */
  'profile',
] as const;
export type ObservationSource = (typeof OBSERVATION_SOURCES)[number];
