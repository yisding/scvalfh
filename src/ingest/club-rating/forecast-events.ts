/**
 * The events still to play that the national club rating forecasts before they start (DESIGN §72.3). `pnpm club-forecasts`
 * reads their schedules and freezes a forecast of each game into data/field-hockey/club-rating/forecasts/<id>.json.
 *
 * An entry is the event as RATED_EVENTS will list it, under the same id, so its results find its forecasts. A schedule comes
 * from the event's TourneyMachine pages (`tournamentId`), or from a file the repository already refreshes.
 *
 * Once an event is over: capture it, list it among the rated events and take its entry out of here. Its forecasts stay.
 */

import { RATED_EVENTS } from '../../domain/club-rating/rated-events';
import { type RatedEvent } from '../../domain/club-rating/rated-event';

export interface UpcomingEvent {
  event: RatedEvent;
  /** The TourneyMachine tournament whose pages hold the schedule; absent when the event's own file does. */
  tournamentId?: string;
}

const indoor = (id: string, tournamentId: string, divisions: RatedEvent['divisions']): UpcomingEvent => ({
  event: { id, source: 'ranking', role: 'indoor', divisions },
  tournamentId,
});

const TEAM_DIVISIONS = { 'U14 Team Division': 'u14', 'U16 Team Division': 'u16', 'U19 Team Division': 'u19' } as const;
const PLAIN_DIVISIONS = { U14: 'u14', U16: 'u16', U19: 'u19' } as const;

export const UPCOMING_EVENTS: readonly UpcomingEvent[] = [
  // December 27: the qualifier at United Sports, Downingtown, Pa., and Howard County's second tournament.
  indoor('nitq-downingtown-2027', 'h202612191954499434c2b27ecd9c841', { 'U-16 Girls': 'u16', 'U-19 Girls': 'u19' }),
  indoor('hcrp-resolution-rumble-2026', 'h20261215130524581ae7123c9584b4d', PLAIN_DIVISIONS),
  // December 28-29, Manheim, Pa.
  indoor('shootingstar-noreaster-2026', 'h20261208202602877c5486f0e852a46', TEAM_DIVISIONS),
  // January 2-3, Hampton, N.H.: New England's clubs, which meet few others (§68.4).
  indoor('arctic-bash-2027', 'h20261222153341402e646898c429545', PLAIN_DIVISIONS),
  // January 15-17: its file refreshes itself (§54), and joins RATED_EVENTS only once it is over (§68.2).
  {
    event: {
      id: 'winter-escape-2027',
      source: 'live',
      role: 'showcase',
      live: { file: 'winterescape.json', tournamentId: 'h202612141629277157413823fd9174a' },
      divisions: { 'OPEN Division': 'open', 'U14 7v7 Division': 'u14' },
      kinds: { 'U14 7v7 Division': 'small' },
    },
  },
  // Under way to February 13: `pnpm fetch-jph-results --edition jpil-2027` first, for the schedule and the games played.
  { event: RATED_EVENTS.find((e) => e.id === 'jpil-2027')! },
];
