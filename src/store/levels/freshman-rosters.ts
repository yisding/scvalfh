/**
 * The read API for the freshman rosters: one list per school, in a build that covers the freshman level (girls soccer
 * and boys basketball; src/catalog/sports/shape.ts `freshmanSportSeasonId`).
 *
 * A school's freshman squad is one of data/<sport>/team-rosters.json's (src/store/players/rosters.ts), built by
 * `pnpm build-players` from two sources, read as the JV's are (src/store/levels/jv-rosters.ts):
 *
 *   - data/<sport>/freshman-rosters.json is each registry school's MaxPreps freshman roster page, rebuilt by
 *     `pnpm fetch-rosters --level freshman`;
 *   - data/<sport>/freshman-rosters-school-sites.json is the freshman lists the schools themselves publish,
 *     transcribed by hand. A school that fields two freshman teams has a list for each (Mitty's "Freshman A" and
 *     "Freshman B"), read as one list whose rows name their team (`squadName`).
 *
 * A player on the school's varsity or JV squad is not repeated on its freshman list, and the list counts them
 * (`onVarsity`): Oakwood's MaxPreps freshman page lists its whole JV squad (2026-12-15). Which list a team page shows
 * when both sources have one is the JV rule: the one that lists more freshman players, and the school's own on a tie.
 * A school with neither has no freshman roster here, and the team page leaves the section out.
 */

import { getFreshmanSquad } from '../players/rosters';
import { squadRoster, type JvRoster } from '../../domain/levels/level-roster';
import type { TeamSlug } from '../../model/ids';

/** A school's freshman roster: a JV roster's fields, at the freshman level. */
export type FreshmanRoster = JvRoster;

/** A school's freshman roster, less the players on its varsity and JV rosters; null when no source lists its freshman players. */
export function getFreshmanRoster(slug: TeamSlug): FreshmanRoster | null {
  return squadRoster(slug, getFreshmanSquad(slug), 'freshman');
}
