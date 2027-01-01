/**
 * An event's time slots: the distinct start times of its games. The pages group a day by them, and the refresh
 * schedule (event-crons.ts) follows each one's end. And whether the event is over.
 */

import type { FestivalFile, FestivalGame } from './event-file-schema';
import { FESTIVAL_EVENTS } from './live-events';

/**
 * The festival's game length: 55 minutes for both formats (11v11: two 25-minute halves and a 5-minute half time,
 * regs §E; 7v7: four 12-minute quarters). USA Field Hockey: "The format is 55-minute games". Each event's is
 * src/domain/tournaments/live-events.ts `statedGameMinutes` (printed) and `scheduleGameMinutes` (the refresh schedule).
 */
export const FESTIVAL_GAME_MINUTES = FESTIVAL_EVENTS.festival.scheduleGameMinutes;

/**
 * Whether an event has no game to come on `day`: every one is final, or its last day is past. Some games are never
 * scored (Fitchburg left four crossovers so in 2026), and would keep it going for good.
 */
export function isOver({ games, tournament }: Pick<FestivalFile, 'games' | 'tournament'>, day: string): boolean {
  return tournament.endDate < day || (games.length > 0 && games.every((g) => g.status === 'final'));
}

/** A time slot: every game that starts at one time, on any field. */
export interface FestivalSlot {
  /** Venue wall clock: '2026-11-26T08:00:00'. */
  start: string;
  startUtc: string;
  /** startUtc + the event's scheduleGameMinutes (FESTIVAL_GAME_MINUTES by default). */
  endUtc: string;
  games: number;
}

/** The distinct start times, in order, each with when its games end and how many there are. */
export function festivalSlots(
  festival: { games: readonly Pick<FestivalGame, 'start' | 'startUtc'>[] },
  gameMinutes: number = FESTIVAL_GAME_MINUTES,
): FestivalSlot[] {
  const slots = new Map<string, FestivalSlot>();
  for (const g of festival.games) {
    const slot = slots.get(g.startUtc);
    if (slot) slot.games += 1;
    else {
      const endUtc = new Date(Date.parse(g.startUtc) + gameMinutes * 60_000).toISOString().replace('.000Z', 'Z');
      slots.set(g.startUtc, { start: g.start, startUtc: g.startUtc, endUtc, games: 1 });
    }
  }
  return [...slots.values()].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
}
