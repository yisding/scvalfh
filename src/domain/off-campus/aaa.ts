/**
 * The Academic Athletic Association's games off their host's campus (./shape.ts). Its schedules, one Google Sheet a
 * sport, give each game its site beside its home team: often the visitor's gym, and for a school with no gym of its own
 * a hall in the city.
 */

import type { ContestId } from '../../model/ids';
import type { OffCampusSite, OffCampusTable } from './shape';

/** The entries of one site: the games the sheet has there, `words` what it calls the place. */
export function aaaGames(sheet: string, at: OffCampusSite, words: string, games: readonly ContestId[]): OffCampusTable['games'] {
  return Object.fromEntries(games.map((id) => [id, { at, source: `The AAA’s own schedule has this game at ${words}`, url: sheet }]));
}
