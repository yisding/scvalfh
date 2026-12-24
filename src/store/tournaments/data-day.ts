/**
 * The newest day anything the tournament pages print was read (YYYY-MM-DD, Pacific): what a club's page calls past or
 * to come is judged by it, never by a clock, so a page says the same whenever it is built from the same files.
 */

import { localDateKey } from '../../core/dates';
import { getClubEventsFile } from '../clubs/club-events';
import { getFestival } from './live-event-files';
import { liveEditions } from './tournaments';

export function tournamentDataDay(): string {
  return [getClubEventsFile().capturedAt, ...liveEditions().map((e) => localDateKey(getFestival(e.festivalKey).fetchedAt))].sort().at(-1)!;
}
