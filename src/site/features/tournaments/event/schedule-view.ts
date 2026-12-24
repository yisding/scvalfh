import { plural } from '../../../../core/words';
import { byDayAndSlot, finalsOf, gameRow, type DayModel, type GameRowModel } from './model/game-rows';
import { type EventModel } from './model/event-model';

/**
 * An event's schedule page (DESIGN §35 §6): every game of every division, by day and time slot. Each row carries the
 * slugs of its teams (`data-fest-game`), which the client "Only my teams" filter reads; without JS every game
 * shows.
 */
export interface ScheduleViewModel {
  days: DayModel<GameRowModel>[];
  games: number;
  finals: number;
  /** '295 games · 24 final'. */
  facts: string;
}

export function buildScheduleView(m: EventModel): ScheduleViewModel {
  const finals = finalsOf(m.file.games);
  return {
    days: byDayAndSlot(m.file.games, (g) => gameRow(m, g)),
    games: m.file.games.length,
    finals,
    facts: `${plural(m.file.games.length, 'game')} · ${finals} final`,
  };
}
