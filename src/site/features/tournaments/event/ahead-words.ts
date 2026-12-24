/**
 * What a team with no game of its own on the schedule has ahead: a game its place or a result will put it in, the
 * National Indoor Tournament it has qualified for, or nothing more here. Its card and its page say it alike.
 */
import { dateSpan } from '../../../../core/dates';
import { FESTIVAL_EVENTS, placementNouns } from '../../../../domain/tournaments/live-events';
import { NITQ_SEASON, type NitqAge } from '../../../../domain/tournaments/nitq-season';
import { tournamentDataDay } from '../../../../store/tournaments/data-day';
import type { TeamCardModel } from './model/team-card';

/** What a team whose games are all played, with none to come, has ahead: worth saying only while the event goes on. */
export const NOTHING_AHEAD = 'No more games on the schedule';

export function aheadWords(card: Pick<TeamCardModel, 'team' | 'placementAhead' | 'fedAhead' | 'qualify' | 'last'>, day: string = tournamentDataDay()): string {
  const { team } = card;
  const { one } = placementNouns(FESTIVAL_EVENTS[team.event]);
  if (card.placementAhead) return `A ${team.event === 'festival' ? 'Saturday ' : ''}${one}, set by its place in the pool`;
  if (card.fedAhead) return `A ${one}, set by its result in ${card.fedAhead}`;
  const nit = card.qualify?.state === 'qualified' ? NITQ_SEASON.nit[team.divisionShort.slice(0, 3) as NitqAge] : undefined;
  if (nit && nit.end >= day) return `National Indoor Tournament, ${dateSpan(nit.start, nit.end)}, ${nit.place}`;
  return card.last ? NOTHING_AHEAD : 'No games on the schedule';
}
