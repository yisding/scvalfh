import type { FestivalTournament } from '../../domain/tournaments/event-file-schema';

/**
 * 'Fla.' for the feed's 'FL': the site's AP state style. The states of the live events' venues are the only ones
 * needed.
 */
const AP_STATE: Readonly<Record<string, string>> = { FL: 'Fla.', CA: 'Calif.', VA: 'Va.' };

/** A state not listed prints as the feed gives it. */
const stateWord = (code: string) => AP_STATE[code] ?? code;

/**
 * Where a live event is played: 'Naples, Fla.'; with more than one complex their towns, one state named once
 * ('Glen Allen and Midlothian, Va.').
 */
export function eventPlace(tournament: Pick<FestivalTournament, 'venue' | 'venues'>): string {
  const venues = tournament.venues ?? [tournament.venue];
  const states = [...new Set(venues.map((v) => v.state))];
  const towns = [...new Set(venues.map((v) => v.city))];
  if (states.length === 1) return `${towns.join(' and ')}, ${stateWord(states[0]!)}`;
  return venues.map((v) => `${v.city}, ${stateWord(v.state)}`).join(' and ');
}
