import { isoDateKey, shortDate, timeOfDayPT } from '../../core/dates';
import type { Game } from '../../model/game';

/** The value for a `<time datetime>` attribute. */
export function dateTimeAttr(game: Pick<Game, 'dateLocal' | 'dateUtc' | 'isTimeTba'>): string {
  return game.isTimeTba ? isoDateKey(game.dateLocal) : game.dateUtc;
}

/** 'Tue Sep 29, 4:00 PM PT', or just the date when the time is TBA. */
export function gameWhen(game: Pick<Game, 'dateLocal' | 'isTimeTba' | 'isDateTba'>): string {
  if (game.isDateTba) return 'Date TBA';
  if (game.isTimeTba) return `${shortDate(game.dateLocal)}, time TBA`;
  return `${shortDate(game.dateLocal)}, ${timeOfDayPT(game.dateLocal)}`;
}
