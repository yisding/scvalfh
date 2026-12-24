import { sectionOf } from '../../../catalog/leagues/leagues';
import type { LeagueId } from '../../../model/ids';

/** What the league's section calls a shootout ('1 v 1s', the Northern Section's); 'a shootout' where it has no word. */
export function shootoutWords(league: LeagueId): string {
  return sectionOf(league).shootout?.words ?? 'a shootout';
}
