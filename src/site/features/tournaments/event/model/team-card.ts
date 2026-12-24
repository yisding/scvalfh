/**
 * A team's card: its record, its place, its last result and next game, and whether more games are ahead that the feed has
 * not put it in yet. The hub, the club pages and the clubs list print it.
 */
import { recordString } from '../../../../../domain/games/record-words';
import type { QualifyModel } from './qualify-model';
import type { EventModel, TeamRef } from './event-model';
import { teamRef } from './event-model';
import { fedBy } from './placement-path';
import type { PlaceModel } from './pools';
import { placeOf } from './pools';
import { sidesOf } from './sides';
import type { TeamGameModel } from './team-games';
import { teamGames } from './team-games';

export interface TeamCardModel {
  team: TeamRef;
  /** '2-1-0', once the team has played. */
  record: string | null;
  pts: number;
  place: PlaceModel | null;
  last: TeamGameModel | null;
  /** The first game without a final score (live or to come). */
  next: TeamGameModel | null;
  /** A curated note on the team (national-clubs.json, the event's teamNotes). */
  note: string | null;
  /** Its pool feeds a placement game TourneyMachine has not put the team in yet. */
  placementAhead: boolean;
  /**
   * The number of a placement game of the team's ('B1') whose winner or loser plays on in a game TourneyMachine has
   * not put the team in yet: its schedule is not over, whatever `next` says. Null otherwise.
   */
  fedAhead: string | null;
  /**
   * At a qualifier (the NITQ's), whether the team has gone on to the NIT (src/site/features/tournaments/event/qualify-view.ts
   * `cardOf` fills it); null at any other event.
   */
  qualify?: QualifyModel | null;
}

export function teamCard(m: EventModel, teamId: string): TeamCardModel {
  const team = m.teamById.get(teamId)!;
  const games = teamGames(m, teamId);
  // A placement game the team is in that feeds another, where no fed side names the team yet. Once it is decided
  // only the team's own outcome counts (a loser whose game feeds its winner alone is done); a level one keeps both.
  const feeding = (m.gamesOfTeam.get(teamId) ?? []).find((g) => {
    if (g.kind !== 'placement') return false;
    const fed = fedBy(m, g);
    if (fed.length === 0 || fed.some((f) => f.game.sides[f.side].teamId === teamId)) return false;
    const own = sidesOf(m, g).find((side) => side.team?.id === teamId);
    const outcome = own?.result === 'won' ? 'winner' : own?.result === 'lost' ? 'loser' : null;
    return fed.some((f) => f.game.sides[f.side].teamId === null && (outcome === null || f.game.sides[f.side].from!.outcome === outcome));
  });
  const r = team.record;
  const played = r.w + r.l + r.t > 0;
  const club = m.clubBySlug.get(m.clubOfTeam.get(teamId)!)!;
  return {
    team: teamRef(m, teamId),
    record: played ? recordString(r) : null,
    pts: r.pts,
    place: placeOf(m, teamId),
    last: games.filter((g) => g.status === 'final').at(-1) ?? null,
    next: games.find((g) => g.status !== 'final') ?? null,
    note: club.teamNotes[teamId] ?? null,
    placementAhead:
      !games.some((g) => g.kind === 'placement') &&
      (m.placementOfDivision.get(team.divisionKey) ?? []).some((g) => g.sides.some((s) => s.source?.poolId === team.poolId)),
    fedAhead: feeding?.number ?? null,
  };
}
