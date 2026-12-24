/**
 * How a team did at a live-family event, in the words an archived team's finish has (../archive/team-results.ts
 * teamFinish): its place in its pool, then each game after the pools, '1st in Pool A, lost 1st v 1st'. A club's page
 * lists the two side by side (DESIGN §71.1). No place is a title: no source names a champion at these events.
 */
import { ordinal } from '../../../../core/words';
import type { FestivalGame } from '../../../../domain/tournaments/event-file-schema';
import type { EventModel } from './model/event-model';
import { finalLabel } from './model/placement-bracket';
import { placeOf } from './model/pools';
import { sidePlays, sidesOf } from './model/sides';

/** '1st v 1st', 'the 2nd-place final', 'the 1st v 2nd final'. */
function gameName(m: EventModel, g: FestivalGame): string {
  const label = finalLabel(g, m.event.placementWord);
  if (label.startsWith('Final: ')) return `the ${label.slice('Final: '.length)} final`;
  return m.event.placementWord === 'finals' ? `the ${label}` : label.replace(/ crossover$/, '');
}

export function liveOutcome(m: EventModel, teamId: string): string | null {
  const place = placeOf(m, teamId);
  if (!place) return null;
  const pool = m.poolById.get(m.teamById.get(teamId)!.poolId)!.name;
  const after = (m.gamesOfTeam.get(teamId) ?? [])
    .filter((g) => g.kind === 'placement' && g.status === 'final' && g.score !== null)
    .map((g) => {
      const own = sidesOf(m, g).find((s) => sidePlays(s) && s.team!.id === teamId);
      return `${own?.result === 'won' ? 'won' : own?.result === 'lost' ? 'lost' : 'level in'} ${gameName(m, g)}`;
    });
  return [`${place.tied ? 'tied ' : ''}${ordinal(place.first)} in ${pool}`, ...after].join(', ');
}
