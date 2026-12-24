/**
 * The leagues with no postseason of their own (the Sunset, the independents), grouped as /playoffs draws them: by section,
 * under the outside tournament their section's schools play (the Tournament of Champions) when it has one.
 * NoPostseasonLeagues.tsx draws them.
 */

import { NO_POSTSEASON_LEAGUE_IDS, regionOf, sectionOf } from '../../../catalog/leagues/leagues';
import type { Game } from '../../../model/game';
import type { RegionId } from '../../../model/ids';
import type { LeagueSummary } from '../../../store/season/leagues';
import { tournamentBracketView, type TournamentBracketView } from '../../shared/brackets/outside-tournament-bracket-view';
import { buildOutsideTournamentView, type OutsideTournamentView } from './outside-tournament-view';
import { shootoutWords } from './shootout-words';

/** The no-postseason leagues of one section, with the outside tournament they share when their section has one. */
export interface NoPostseasonGroup {
  leagues: LeagueSummary[];
  event: {
    id: string;
    name: string;
    view: OutsideTournamentView;
    bracket: { view: TournamentBracketView; basis: string } | null;
  } | null;
}

/**
 * The no-postseason leagues of one region, by section: a group is hidden with its region, so it is never drawn in the
 * other one's block (the basketball build's CCS independents are NorCal's).
 */
export function noPostseasonGroups(
  region: RegionId,
  summaries: readonly LeagueSummary[],
  games: readonly Game[],
  today: string,
): NoPostseasonGroup[] {
  const inRegion = summaries.filter((l) => NO_POSTSEASON_LEAGUE_IDS.includes(l.id) && regionOf(l.id) === region);
  return [...new Set(inRegion.map((l) => sectionOf(l.id).id))].map((sectionId) => {
    const leagues = inRegion.filter((l) => sectionOf(l.id).id === sectionId);
    const event = sectionOf(leagues[0].id).outsideTournament;
    if (!event) return { leagues, event: null };
    const own = games.filter((g) => g.postseason?.kind === 'outside-tournament');
    return {
      leagues,
      event: {
        id: event.id,
        name: event.name,
        view: buildOutsideTournamentView(event, games),
        bracket: event.bracket
          ? {
              view: tournamentBracketView(event.bracket.games, own, today, shootoutWords(leagues[0].id)),
              basis: event.bracket.basis,
            }
          : null,
      },
    };
  });
}
