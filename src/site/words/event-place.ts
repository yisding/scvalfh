import type { FestivalTournament } from '../../domain/tournaments/event-file-schema';

/** 'Fla.' for the feed's 'FL': the site's AP state style, for the states tournaments are played in. */
const AP_STATE: Readonly<Record<string, string>> = {
  CA: 'Calif.',
  CT: 'Conn.',
  DE: 'Del.',
  FL: 'Fla.',
  IL: 'Ill.',
  MA: 'Mass.',
  MD: 'Md.',
  MI: 'Mich.',
  NC: 'N.C.',
  NH: 'N.H.',
  NJ: 'N.J.',
  NY: 'N.Y.',
  PA: 'Pa.',
  VA: 'Va.',
};

/** A state not listed prints as the feed gives it. */
const stateWord = (code: string) => AP_STATE[code] ?? code;

/** The club calendar's 'Kissimmee, FL' as the tournament pages write it: 'Kissimmee, Fla.'. */
export const placeWords = (place: string): string => place.replace(/, ([A-Z]{2})$/, (_, code: string) => `, ${stateWord(code)}`);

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
